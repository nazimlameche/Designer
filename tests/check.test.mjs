import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { check, deckBytes, fpsVerdict, parseSketches } from '../skill/designer/scripts/check.mjs';
import { contrastRatio, minRatio, textContrast } from '../skill/designer/scripts/lib/contrast.mjs';

const F = 'tests/fixtures';
// fixture -> [check it must fail, slide], and nothing else
const BAD = {
  'bad-console': ['console', 2],
  'bad-network': ['network', null],
  'bad-overflow': ['overflow', 2],
  'bad-small-text': ['text-size', 1],
  'bad-contrast': ['contrast', 1],
  'bad-contrast-svg': ['contrast', 1],
  'bad-nav': ['navigation', 2],
  'bad-reduced-motion': ['reduced-motion', 1],
  'bad-heavy': ['weight', null],
  'bad-diagram-dim': ['contrast', 1], // an author's opacity on a node still counts
  'bad-undrawn-edge': ['edges', 1],
  'bad-unfinished-label': ['labels', 1],
  'bad-scene-labels': ['scene-labels', 3], // its names sit in the text column, none on the scene
  'bad-scene-cover': ['scene-labels', 1], // one label on the mesh, two labels on each other
  'bad-text-grid': ['text-grid', 1], // 12 sentences in a grid, nothing drawn
  'bad-text-grid-strip': ['text-grid', 1], // a thin strip of boxes above a grid that fills the body
  'bad-void': ['void', 1], // dense content placed at the top, the body's lower half empty
  'bad-ground': ['ground', null], // declares a ground: flat slate with a thin 1 px grid
};

let tmp, results;
before(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'designer-check-'));
  // bad-heavy is built here: committing 3 MB to the repo would be the real defect.
  const heavy = join(tmp, 'bad-heavy');
  await cp(join(F, 'mini'), heavy, { recursive: true });
  await writeFile(join(heavy, 'clip.bin'), Buffer.alloc(3 * 1024 * 1024 + 1));
  const dirs = { mini: join(F, 'mini'), 'good-realistic': join(F, 'good-realistic'), 'bad-heavy': heavy };
  for (const name of [...Object.keys(BAD), 'bad-sketch', 'good-text-grid', 'good-ground']) dirs[name] ??= join(F, name);
  const names = Object.keys(dirs);
  const out = await Promise.all(names.map((n) => check(dirs[n])));
  results = Object.fromEntries(names.map((n, i) => [n, out[i]]));
});
after(() => rm(tmp, { recursive: true, force: true }));

test('mini passes every check', (t) => {
  const r = results.mini;
  t.diagnostic(`gpu: ${r.gpu}, frameMs: ${r.frameMs.toFixed(1)}`);
  assert.deepEqual(r.failures, []);
  assert.equal(r.passed, true);
  assert.ok(['hardware', 'software'].includes(r.gpu));
  assert.ok(r.frameMs > 0);
});

// A visually clean 7-slide deck: SplitText line masks, clipped cards with a glow blob, SVG chart
// labels near the top edge, rotated side label, reveal mask, Google Fonts. Must pass as-is.
test('good-realistic passes every check, SVG labels included in contrast', () => {
  const r = results['good-realistic'];
  assert.deepEqual(r.failures, []);
  assert.equal(r.skipped.contrast, 0);
});

for (const [name, [id, slide]] of Object.entries(BAD)) {
  test(`${name} fails only ${id}${slide ? ` on slide ${slide}` : ''}`, () => {
    const r = results[name];
    assert.equal(r.passed, false);
    assert.ok(r.failures.length > 0);
    assert.deepEqual([...new Set(r.failures.map((f) => `${f.check}@${f.slide}`))], [`${id}@${slide}`], JSON.stringify(r.failures));
  });
}

test('an undrawn diagram edge is named', () => {
  assert.deepEqual(results['bad-undrawn-edge'].failures.map((f) => f.detail), ['edge ba never drawn']);
});

test('labels: a trailing dash and an empty <text> fail, "Source : INSEE" does not', () => {
  assert.deepEqual(results['bad-unfinished-label'].failures.map((f) => f.detail),
    ['empty <text>', '"STOCKAGE —" ends with "—": unfinished label']);
});

test('sketch: a block missing fields and an unsketched 8-shape <svg> fail; a small icon does not', () => {
  assert.deepEqual(results['bad-sketch'].failures, [
    { check: 'sketch', slide: 2, detail: 'SKETCH s2 lacks rich: labels:' },
    { check: 'sketch', slide: 3, detail: '<svg> with 8 shapes and no SKETCH dots block in slides.js' },
  ]);
});

test('scene-labels: two anchored labels pass (mini), names inside the text column do not', () => {
  assert.equal(results.mini.failures.length, 0);
  assert.match(results['bad-scene-labels'].failures[0].detail, /^0 label/);
});

test('scene-labels: a label over a mesh and two overlapping labels are named', () => {
  assert.deepEqual(results['bad-scene-cover'].failures.map((f) => f.detail),
    ['labels "North" and "Axis" overlap', 'label "Core" covers a mesh']);
});

test('text-grid: a table kept with data-table-is-claim + SKETCH, or under a larger drawing, passes', () => {
  assert.deepEqual(results['good-text-grid'].failures, []);
  const [, grid, drawn] = results['good-text-grid'].measured.textGrid[2];
  assert.ok(drawn > grid, `drawing ${drawn} should outweigh the table ${grid}`);
  assert.match(results['bad-text-grid'].failures[0].detail, /^12 text cells of >= 6 words/);
});

test('text-grid: a decorative strip does not excuse a grid that fills the body', () => {
  assert.match(results['bad-text-grid-strip'].failures[0].detail, /^12 text cells span \d+ % of the body > 40 %, the drawing \d+ %/);
});

test('void: the largest empty rectangle and its share of the body are reported', () => {
  assert.match(results['bad-void'].failures[0].detail, /^empty 1728x\d+ px at 96,\d+ = \d+ % of the body > 20 %/);
  assert.ok(results.mini.measured.void[1] === null, 'h1 slides are not judged');
});

test('parseSketches: slide id or 1-based index, several per block, line comments ignored', () => {
  const ids = ['cover', 'map', 'flow'];
  const js = `// SKETCH: doc line
/* SKETCH cover/s3 · x
   glance: a  simple: b  rich: c  labels: d */
/* ==== shared ====
SKETCH s02 · y
   glance: a */
/* SKETCH s9 · out of range
   glance: simple: rich: labels: */`;
  assert.deepEqual(parseSketches(js, ids), [
    { target: 'cover/s3', slides: [1, 3], missing: [], unnamed: null },
    { target: 's02', slides: [2], missing: ['simple', 'rich', 'labels'], unnamed: null },
    { target: 's9', slides: [], missing: [], unnamed: null },
  ]);
});

test('parseSketches: an opt-out phrase in labels: is caught, other fields and plain labels are not', () => {
  const k = (labels, rest = '') => parseSketches(`/* SKETCH cover · x
   glance: a  simple: b  rich: the unnamed part of the brief
   labels: ${labels}
   [ layout ] not named
   build: c ${rest} */`, ['cover'])[0].unnamed;
  assert.equal(k('the hub on the hub; the three layers are\n           not named here (slide 4)'), 'not named');
  assert.equal(k('le socle ; les couches ne sont pas nommées ici'), 'pas nommées');
  assert.equal(k('rings unlabeled'), 'unlabeled');
  assert.equal(k('anneaux sans libellé'), 'sans libellé');
  assert.equal(k('every ring named on its rim, the nominal value on the axis'), null);
});

test('overflow catches both the long word and the clipped accent', () => {
  const details = results['bad-overflow'].failures.map((f) => f.detail).join('\n');
  assert.match(details, /anticonstitutionnellement/);
  assert.match(details, /É/);
});

test('fpsVerdict: hardware needs 50 fps, software only compares with the baseline', () => {
  assert.equal(fpsVerdict({ gpu: 'hardware', frameMs: 16.7 }), null);
  assert.match(fpsVerdict({ gpu: 'hardware', frameMs: 25 }), /40 fps/);
  assert.equal(fpsVerdict({ gpu: 'software', frameMs: 80 }), null);
  assert.equal(fpsVerdict({ gpu: 'software', frameMs: 24, baselineFrameMs: 20 }), null);
  assert.match(fpsVerdict({ gpu: 'software', frameMs: 24.1, baselineFrameMs: 20 }), /1\.2/);
});

test('contrast: WCAG ratios, large-text threshold, alpha compositing', () => {
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]).toFixed(1), '21.0');
  assert.equal(contrastRatio([0x44, 0x44, 0x44], [0x11, 0x11, 0x11]) < 3, true);
  assert.equal(minRatio(24, 400), 4.5);
  assert.equal(minRatio(24, 700), 3);
  assert.equal(minRatio(32, 400), 3);
  // half-transparent white text on black = mid grey
  const r = textContrast([255, 255, 255, 0.5], [[0, 0, 0, 1]]);
  assert.ok(r > 5 && r < 6, String(r));
  // a translucent layer over white: composited before comparing
  assert.equal(textContrast([0, 0, 0, 1], [[0, 0, 0, 0.5]]).toFixed(1), textContrast([0, 0, 0, 1], [[127.5, 127.5, 127.5, 1]]).toFixed(1));
});

test('deckBytes ignores fonts', async () => {
  const dir = join(tmp, 'fonts');
  await cp(join(F, 'mini'), dir, { recursive: true });
  const base = await deckBytes(dir);
  await writeFile(join(dir, 'big.woff2'), Buffer.alloc(4 * 1024 * 1024));
  assert.equal(await deckBytes(dir), base);
});

test('CLI prints JSON and exits 1 on failure (software fps against a 1 ms baseline)', async () => {
  const run = promisify(execFile);
  const { code, stdout } = await run('node', ['skill/designer/scripts/check.mjs', join(F, 'mini'), '--baseline-frame-ms', '1'])
    .then((r) => ({ code: 0, stdout: r.stdout }), (e) => e);
  const out = JSON.parse(stdout);
  if (out.gpu === 'hardware') return; // the baseline only applies to software rendering
  assert.equal(code, 1);
  assert.deepEqual(out.failures.map((f) => f.check), ['fps']);
});

test('ground: a declared ground needs presence; a tonal field passes, a thin grid fails', () => {
  assert.deepEqual(results['good-ground'].failures, []);
  assert.ok(results['good-ground'].measured.ground[1] >= 8, JSON.stringify(results['good-ground'].measured.ground));
  assert.match(results['bad-ground'].failures[0].detail, /^bare ground L\* spread < 8 on slide\(s\) 1/);
  assert.deepEqual(results.mini.measured.ground, {}); // no `Ground:` header, not judged
});
