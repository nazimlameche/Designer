// Still image of a 3D slide, for its still(): node still.mjs <deckDir> <slide> <out.jpg> [--step N]
// Renders slide <slide> (1-based) live, plays N steps (default: all) to the end, hides everything
// but the WebGL canvas, waits for the scene to settle, and saves a 1920x1080 JPEG (quality 82).
// Reference the file from the slide's HTML (<img class="still" src="assets/…" hidden>).
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDeck } from './lib/serve-deck.mjs';

export async function still(deckDir, slide, out, { step = Infinity, settleMs = 2500 } = {}) {
  const { page, close } = await openDeck(deckDir, {}, { launchOptions: { args: ['--ignore-gpu-blocklist', '--enable-gpu'] } });
  try {
    await page.evaluate(([n, s]) => __deck.goTo(n, s), [slide, step === Infinity ? 1e9 : step]);
    await page.evaluate(() => __deck.finish());
    if (!(await page.$('.slide.is-active > canvas.deck-three'))) throw new Error(`slide ${slide} has no live WebGL canvas`);
    await page.waitForTimeout(settleMs); // ambient loops and one-shot uniform tweens land
    await page.addStyleTag({ content: '.slide.is-active > :not(canvas.deck-three) { visibility: hidden !important; }' });
    await mkdir(dirname(out), { recursive: true });
    await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
  } finally {
    await close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = (await import('node:util')).parseArgs({
    allowPositionals: true,
    options: { step: { type: 'string' } },
  });
  if (positionals.length < 3) {
    console.error('usage: node still.mjs <deckDir> <n> <out.jpg> [--step N]   (n: slide number, 1-based)');
    process.exit(1);
  }
  const [dir, n, out] = positionals;
  await still(dir, +n, out, values.step === undefined ? {} : { step: +values.step });
  console.log(out);
}
