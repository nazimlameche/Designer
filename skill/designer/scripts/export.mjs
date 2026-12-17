// PDF / PPTX export: node export.mjs <deckDir> [--pdf out.pdf] [--pptx out.pptx]
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import PptxGenJS from 'pptxgenjs';
import { capture } from './capture.mjs';
import { openDeck } from './lib/serve-deck.mjs';

const notesOf = async (deckDir) => {
  const { page, close } = await openDeck(deckDir);
  try {
    return await page.$$eval('.slide', (els) => els.map((e) => e.querySelector('aside.notes')?.textContent.trim() ?? ''));
  } finally {
    await close();
  }
};

export async function exportDeck(deckDir, { pdf, pptx } = {}) {
  if (!pdf && !pptx) return;
  const tmp = await mkdtemp(join(tmpdir(), 'designer-export-'));
  try {
    const shots = await capture(deckDir, tmp, { intermediate: 0 });
    for (const out of [pdf, pptx]) if (out) await mkdir(dirname(out), { recursive: true });

    if (pdf) {
      const doc = await PDFDocument.create();
      for (const { final } of shots) {
        const img = await doc.embedPng(await readFile(final));
        doc.addPage([1920, 1080]).drawImage(img, { x: 0, y: 0, width: 1920, height: 1080 });
      }
      await writeFile(pdf, await doc.save());
    }

    if (pptx) {
      const deck = new PptxGenJS();
      deck.layout = 'LAYOUT_16x9';
      const notes = await notesOf(deckDir);
      shots.forEach(({ final }, i) => {
        const slide = deck.addSlide();
        slide.addImage({ path: final, x: 0, y: 0, w: '100%', h: '100%', altText: `Slide ${i + 1}` });
        if (notes[i]) slide.addNotes(notes[i]);
      });
      await deck.writeFile({ fileName: pptx });
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = (await import('node:util')).parseArgs({
    allowPositionals: true,
    options: { pdf: { type: 'string' }, pptx: { type: 'string' } },
  });
  if (!positionals[0] || !(values.pdf || values.pptx)) {
    console.error('usage: node export.mjs <deckDir> [--pdf out.pdf] [--pptx out.pptx]');
    process.exit(1);
  }
  await exportDeck(positionals[0], values);
  console.log([values.pdf, values.pptx].filter(Boolean).join(', '));
}
