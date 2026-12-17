// PNG captures of a deck: node capture.mjs <deckDir> <outDir> [intermediate]
//  - final state of every slide (reduced motion: all steps played, 3D slides show still())
//  - optionally `intermediate` frames per animation (enter + each step), for the LLM judge
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDeck } from './lib/serve-deck.mjs';

const pad = (n) => String(n).padStart(2, '0');

// Final state of every slide, 1 PNG each.
async function finals(deckDir, outDir) {
  const { page, close } = await openDeck(deckDir, { reducedMotion: 'reduce' });
  try {
    const count = await page.evaluate(() => __deck.count());
    const files = [];
    for (let n = 1; n <= count; n++) {
      await page.evaluate((n) => __deck.goTo(n), n);
      await page.evaluate(() => __deck.finish());
      files.push(join(outDir, `s${pad(n)}.png`));
      await page.screenshot({ path: files.at(-1) });
    }
    return files;
  } finally {
    await close();
  }
}

// k frames strictly inside each animation, by seeking paused GSAP timelines (no sleeping).
// Zero-duration animations (e.g. no enter) have nothing to show and are skipped.
async function frames(deckDir, outDir, k, count) {
  const { page, close } = await openDeck(deckDir);
  const out = [];
  const seek = (animation, p) => page.evaluate(([a, p]) => {
    const tl = __deck.timelines()[a];
    tl.progress(p);
    return Promise.all(document.querySelector('.slide.is-active').getAnimations().map((x) => x.finish()))
      .then(() => new Promise(requestAnimationFrame));
  }, [animation, p]);
  try {
    for (let n = 1; n <= count; n++) {
      const files = [];
      await page.evaluate((n) => __deck.goTo(n), n);
      await page.evaluate(() => { gsap.globalTimeline.pause(); }); // from here, only our seeks move time
      const steps = (await page.evaluate(() => __deck.info())).steps;
      for (let a = 0; a <= steps; a++) {
        if (a > 0) await page.keyboard.press('ArrowRight'); // plays step a: completes the previous one first
        if (!(await page.evaluate((a) => __deck.timelines()[a].duration(), a))) continue;
        for (let i = 1; i <= k; i++) {
          await seek(a, i / (k + 1));
          files.push(join(outDir, `s${pad(n)}-a${a}-f${i}.png`));
          await page.screenshot({ path: files.at(-1) });
        }
        await seek(a, 1);
      }
      out.push(files);
    }
    return out;
  } finally {
    await close();
  }
}

export async function capture(deckDir, outDir, { intermediate = 3 } = {}) {
  await mkdir(outDir, { recursive: true });
  const finalFiles = await finals(deckDir, outDir);
  const frameFiles = intermediate > 0 ? await frames(deckDir, outDir, intermediate, finalFiles.length) : [];
  return finalFiles.map((final, i) => ({ slide: i + 1, final, frames: frameFiles[i] || [] }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, out, k] = process.argv.slice(2);
  if (!dir || !out) {
    console.error('usage: node capture.mjs <deckDir> <outDir> [intermediate=3]');
    process.exit(1);
  }
  const shots = await capture(dir, out, k === undefined ? {} : { intermediate: +k });
  console.log(`${shots.length} slides, ${shots.reduce((n, s) => n + s.frames.length, 0)} frames in ${out}`);
}
