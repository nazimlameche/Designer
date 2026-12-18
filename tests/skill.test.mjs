// The skill's content (Task 9a): size caps, every reference and path it cites exists, its code
// examples come from decks that really run, the showcase passes check, publish-prep strips vendor/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check } from '../skill/designer/scripts/check.mjs';

const SKILL = 'skill/designer';
const REFS = ['motion', 'ux', 'art-direction', '3d', 'dataviz', 'export', 'diagrams', 'techniques', 'narrative'];
const read = (f) => readFileSync(join(SKILL, f), 'utf8');
const lines = (s) => s.split('\n').length;
const skillMd = () => read('SKILL.md');
const docs = () => ['SKILL.md', ...REFS.map((r) => `references/${r}.md`)].map((f) => [f, read(f)]);

test('SKILL.md <= 400 lines, LEARNINGS.md <= 150 lines with a header', () => {
  assert.ok(lines(skillMd()) <= 400, `SKILL.md: ${lines(skillMd())} lines`);
  const l = read('LEARNINGS.md');
  assert.ok(lines(l) <= 150);
  assert.match(l, /^# /m);
});

test('frontmatter: name and description keywords', () => {
  const fm = /^---\n([\s\S]*?)\n---/.exec(skillMd())?.[1] ?? '';
  assert.match(fm, /^name: designer$/m);
  const desc = /^description: (.*)$/m.exec(fm)?.[1] ?? '';
  for (const k of ['deck', 'présentation', 'pitch', 'slides animées', 'motion', '3D']) assert.ok(desc.includes(k), k);
});

test('workflow has the 8 steps of SPEC §7', () => {
  const s = skillMd();
  for (let i = 1; i <= 8; i++) assert.match(s, new RegExp(`^### ${i}\\. `, 'm'), `step ${i}`);
});

test('every reference exists and is cited in SKILL.md', () => {
  const s = skillMd();
  for (const r of REFS) {
    assert.ok(existsSync(join(SKILL, `references/${r}.md`)), r);
    assert.ok(s.includes(`references/${r}.md`), `${r} not cited`);
  }
  const extra = readdirSync(join(SKILL, 'references')).filter((f) => !REFS.includes(f.replace(/\.md$/, '')));
  assert.deepEqual(extra, [], 'uncited reference files');
});

test('every cited skill path exists', () => {
  const re = /\b((?:scripts|runtime|templates|examples|vendor)\/[\w./-]*[\w])/g;
  for (const [f, s] of docs()) {
    for (const [, p] of s.matchAll(re)) {
      if (p.startsWith('vendor/') && !p.includes('.')) continue; // "vendor/" as a folder name
      assert.ok(existsSync(join(SKILL, p)), `${f} cites ${p}`);
    }
  }
});

test('every cited command runs from the skill dir (usage line, exit 1 without args)', () => {
  for (const s of ['check', 'build', 'export', 'capture', 'publish-prep', 'still', 'facts']) {
    assert.ok(skillMd().includes(`scripts/${s}.mjs`), `${s} not documented`);
    let out = '';
    try { execFileSync('node', [join(SKILL, 'scripts', `${s}.mjs`)], { stdio: 'pipe' }); } catch (e) { out = String(e.stderr); }
    assert.match(out, /usage: node/, s);
  }
});

test('code examples in references name their source file and match it', () => {
  for (const r of REFS) {
    const s = read(`references/${r}.md`);
    for (const m of s.matchAll(/((?:.*\n){0,2})```(js|css|html|glsl)\n([\s\S]*?)```/g)) {
      const [, before, , code] = m;
      const src = /\b(examples\/(?:demo|showcase)\/[\w./-]+\.(?:js|css|html))/.exec(before)?.[1];
      assert.ok(src, `${r}.md: a code block has no source line above it:\n${code.slice(0, 120)}`);
      const file = new Set(read(src).split('\n').map((l) => l.trim()));
      const lines = code.split('\n').map((l) => l.trim()).filter(Boolean);
      const found = lines.filter((l) => file.has(l)).length;
      // A block is the real code (>= 60 % of its lines verbatim in the file), or says it is an excerpt
      // and still shares a line with the file.
      if (/excerpt/i.test(before)) assert.ok(found > 0, `${r}.md: excerpt from ${src} shares no line with it:\n${code.slice(0, 120)}`);
      else assert.ok(found / lines.length >= 0.6, `${r}.md: block from ${src} only ${found}/${lines.length} lines verbatim (label it "Excerpt"):\n${code.slice(0, 160)}`);
    }
  }
});

test('skill package.json pins the root versions of its script deps', () => {
  const root = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies;
  const own = JSON.parse(read('package.json'));
  for (const d of ['playwright', 'pdf-lib', 'pptxgenjs', 'esbuild']) assert.equal(own.dependencies?.[d], root[d], d);
});

test('the demo ships inside the skill', () => {
  for (const f of ['index.html', 'deck.css', 'slides.js', 'assets/cover-houle.jpg']) {
    assert.ok(existsSync(join(SKILL, 'examples/demo', f)), f);
  }
});

test('publish-prep: no vendor/, pinned CDN urls, runtime copied, search meta', async () => {
  const out = await mkdtemp(join(tmpdir(), 'designer-pub-'));
  try {
    execFileSync('node', [join(SKILL, 'scripts/publish-prep.mjs'), join(SKILL, 'examples/showcase'), out], { stdio: 'pipe' });
    const all = readdirSync(out, { recursive: true });
    assert.ok(!all.some((f) => f.split(/[\\/]/)[0] === 'vendor'), 'vendor/ published');
    for (const f of ['index.html', 'runtime/deck.js', 'runtime/deck.css', 'runtime/diagram.js', 'slides.js', 'deck.css']) {
      assert.ok(all.includes(f), f);
    }
    const html = await readFile(join(out, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /["']\.?\/?vendor\//);
    assert.match(html, /https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@3\.15\.1\/dist\/gsap\.min\.js/);
    assert.match(html, /https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@3\.15\.1\/dist\/Flip\.min\.js/);
    assert.match(html, /"three":\s*"https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.187\.0\/build\/three\.module\.js"/);
    assert.match(html, /<title>[^<]*<\/title>\s*<meta name="claude:search" content="[^"]+">/);
    const deck = join(SKILL, 'examples/showcase');
    for (const bad of [deck, join(deck, 'publish')]) {
      assert.throws(() => execFileSync('node', [join(SKILL, 'scripts/publish-prep.mjs'), deck, bad], { stdio: 'pipe' }), bad);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test('showcase passes every check', async (t) => {
  const r = await check(join(SKILL, 'examples/showcase'));
  t.diagnostic(`gpu: ${r.gpu}, frameMs: ${r.frameMs.toFixed(1)}, fontsOffline: ${r.fontsOffline}`);
  assert.deepEqual(r.failures, []);
});
