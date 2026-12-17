import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { capture } from '../skill/designer/scripts/capture.mjs';
import { exportDeck } from '../skill/designer/scripts/export.mjs';

const MINI = 'tests/fixtures/mini';
let tmp;
before(async () => { tmp = await mkdtemp(join(tmpdir(), 'designer-export-')); });
after(() => rm(tmp, { recursive: true, force: true }));

// Minimal zip reader (central directory + raw deflate): enough to inspect a .pptx without a dependency.
function unzip(buf) {
  const files = {};
  let p = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = buf.readUInt16LE(p + 10);
  p = buf.readUInt32LE(p + 16);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + size);
    files[name] = method === 8 ? inflateRawSync(data) : data;
    p += 46 + nameLen + extra + comment;
  }
  return files;
}

// Text of slide n's notes page, minus the slide-number field.
function notesText(zip, n) {
  const rels = zip[`ppt/slides/_rels/slide${n}.xml.rels`].toString();
  const xml = zip['ppt/notesSlides/' + rels.match(/notesSlides\/(notesSlide\d+\.xml)/)[1]].toString();
  return [...xml.replace(/<a:fld[\s\S]*?<\/a:fld>/g, '').matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join('');
}

test('PDF: 3 pages of 1920x1080 pt', async () => {
  const out = join(tmp, 'a/b/mini.pdf'); // parent dirs are created
  await exportDeck(MINI, { pdf: out });
  const pdf = await PDFDocument.load(await readFile(out));
  assert.equal(pdf.getPageCount(), 3);
  for (const page of pdf.getPages()) assert.deepEqual(page.getSize(), { width: 1920, height: 1080 });
});

test('PPTX: 3 slides, slide 2 notes = aside text', async () => {
  const out = join(tmp, 'mini.pptx');
  await exportDeck(MINI, { pptx: out });
  const zip = unzip(await readFile(out));
  const slides = Object.keys(zip).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  assert.equal(slides.length, 3);
  const text = notesText(zip, 2);
  assert.equal(text, 'Two reveals.');
});

test('PPTX: a slide without aside.notes gets empty notes', async () => {
  const deck = join(tmp, 'nonotes');
  await cp(MINI, deck, { recursive: true });
  const html = (await readFile(join(deck, 'index.html'), 'utf8')).replace('<aside class="notes">Cover notes.</aside>', '');
  await writeFile(join(deck, 'index.html'), html);
  const out = join(tmp, 'nonotes.pptx');
  await exportDeck(deck, { pptx: out });
  const zip = unzip(await readFile(out));
  assert.equal(notesText(zip, 1), ''); // pptxgenjs still emits a (blank) notes slide
  assert.equal(notesText(zip, 2), 'Two reveals.');
});

test('capture: final PNGs 1920x1080, no frames by default', async () => {
  const shots = await capture(MINI, join(tmp, 'plain'), { intermediate: 0 });
  assert.deepEqual(shots.map((s) => s.slide), [1, 2, 3]);
  for (const s of shots) {
    assert.deepEqual(s.frames, []);
    const png = await readFile(s.final);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1080]);
  }
});

test('capture: intermediate 3 gives 3 distinct frames per animation (slide 2: 2 steps)', async () => {
  const shots = await capture(MINI, join(tmp, 'frames'), { intermediate: 3 });
  const s2 = shots[1];
  assert.equal(s2.frames.length, 6); // the empty enter timeline is skipped
  for (const group of [s2.frames.slice(0, 3), s2.frames.slice(3)]) {
    const bufs = await Promise.all(group.map((f) => readFile(f)));
    assert.equal(new Set(bufs.map((b) => b.toString('base64'))).size, 3);
  }
  assert.equal(shots[0].frames.length, 3); // cover: enter animation
});
