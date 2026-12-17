import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './helpers/serve.mjs';
import { check } from '../skill/designer/scripts/check.mjs';
import { build } from '../skill/designer/scripts/build.mjs';

const FIXTURE = 'tests/fixtures/diagram';
const MOUNTS = { '/runtime/': 'skill/designer/runtime', '/vendor/': 'skill/designer/vendor' };
const EDGES = { 1: 6, 2: 5, 3: 4 }; // edges declared per slide in the fixture
let server, browser;

before(async () => {
  server = await serve(FIXTURE, MOUNTS);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

// 1920x1080: stage scale 1, so client px = stage px = svg user units.
async function open(opts = {}) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, ...opts });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(server.url);
  await page.waitForFunction(() => window.__deck, null, { timeout: 5000 });
  return { page, errors };
}

// Every edge path of the active slide: its ends and the boxes of its two nodes, in slide coords.
const edges = (page) => page.evaluate(() => {
  const slide = document.querySelector('.slide.is-active');
  const s = slide.getBoundingClientRect();
  const box = (id) => {
    const r = slide.querySelector(`[data-node="${id}"]`).getBoundingClientRect();
    return { l: r.left - s.left, t: r.top - s.top, r: r.right - s.left, b: r.bottom - s.top };
  };
  return [...slide.querySelectorAll('svg.dg-edges path[data-edge]')].map((p) => {
    const a = p.getPointAtLength(0), z = p.getPointAtLength(p.getTotalLength());
    return {
      id: p.dataset.edge, route: p.dataset.route, d: p.getAttribute('d'),
      start: { x: a.x, y: a.y }, end: { x: z.x, y: z.y },
      from: box(p.dataset.from), to: box(p.dataset.to),
    };
  });
});

// Distance from a point to the border of a box (inside or outside).
function toBorder({ x, y }, { l, t, r, b }) {
  const inside = x >= l && x <= r && y >= t && y <= b;
  if (inside) return Math.min(x - l, r - x, y - t, b - y);
  return Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b));
}

test('create draws one path per edge, ends on the node borders', async () => {
  const { page, errors } = await open();
  for (const n of [1, 2, 3]) {
    await page.evaluate((n) => __deck.goTo(n), n);
    await page.evaluate(() => __deck.finish());
    const es = await edges(page);
    assert.equal(es.length, EDGES[n], `slide ${n}: one path per edge`);
    assert.equal(await page.locator('.slide.is-active svg.dg-edges').count(), 1);
    for (const e of es) {
      assert.ok(toBorder(e.start, e.from) < 2, `slide ${n} ${e.id}: start ${JSON.stringify(e.start)} off ${JSON.stringify(e.from)}`);
      assert.ok(toBorder(e.end, e.to) < 2, `slide ${n} ${e.id}: end ${JSON.stringify(e.end)} off ${JSON.stringify(e.to)}`);
    }
  }
  // revisiting a slide does not stack a second layer
  await page.evaluate(() => __deck.goTo(1));
  assert.equal(await page.locator('.slide.is-active svg.dg-edges').count(), 1);
  assert.deepEqual(errors, []);
  await page.close();
});

test('orthogonal routes are horizontal and vertical segments only', async () => {
  const { page } = await open();
  let seen = 0;
  for (const n of [1, 2]) {
    await page.evaluate((n) => __deck.goTo(n), n);
    for (const e of (await edges(page)).filter((e) => e.route === 'orthogonal')) {
      seen++;
      // M x y, then L x y segments, with Q corner rounds (small, between two straight legs)
      const cmds = [...e.d.matchAll(/([MLQ])([^MLQ]*)/g)].map(([, c, args]) => [c, args.trim().split(/[\s,]+/).map(Number)]);
      let [x, y] = cmds[0][1];
      for (const [c, a] of cmds.slice(1)) {
        const [nx, ny] = a.slice(-2);
        if (c === 'L') assert.ok(Math.abs(nx - x) < 0.01 || Math.abs(ny - y) < 0.01, `${e.id}: diagonal segment in ${e.d}`);
        else assert.ok(c === 'Q' && Math.abs(nx - x) <= 24 && Math.abs(ny - y) <= 24, `${e.id}: unexpected ${c} in ${e.d}`);
        [x, y] = [nx, ny];
      }
    }
  }
  assert.ok(seen >= 6, 'fixture has orthogonal edges');
  await page.close();
});

const offsets = (page) => page.$$eval('.slide.is-active svg.dg-edges path[data-edge], .slide.is-active svg.dg-edges mask path',
  (ps) => ps.map((p) => parseFloat(getComputedStyle(p).strokeDashoffset)));

test('finish() leaves every edge drawn', async () => {
  const { page } = await open();
  for (const n of [1, 2, 3]) {
    await page.evaluate((n) => __deck.goTo(n), n);
    await page.evaluate(() => __deck.finish());
    const o = await offsets(page);
    assert.ok(o.length >= EDGES[n]);
    assert.ok(o.every((v) => v === 0), `slide ${n}: ${o}`);
    const hidden = await page.$$eval('.slide.is-active [data-node]', (ns) => ns.filter((e) => getComputedStyle(e).opacity !== '1').length);
    assert.equal(hidden, 0, `slide ${n}: every node fully visible`);
  }
  await page.close();
});

test('reduced motion: edges drawn on arrival', async () => {
  const { page, errors } = await open({ reducedMotion: 'reduce' });
  for (const n of [1, 2, 3]) {
    await page.evaluate((n) => __deck.goTo(n), n);
    assert.ok((await offsets(page)).every((v) => v === 0), `slide ${n}`);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

test('an edge drawn in a step is hidden before it and after stepping back', async () => {
  const { page } = await open();
  const e5 = () => page.$eval('.slide.is-active mask path', (p) => parseFloat(getComputedStyle(p).strokeDashoffset));
  await page.evaluate(() => __deck.goTo(2));
  await page.evaluate(() => __deck.finish());
  assert.equal(await page.evaluate(() => __deck.info().step), 2);
  assert.equal(await e5(), 0);
  // capture.mjs pauses the global timeline: hidden states must not depend on it running
  await page.evaluate(() => { gsap.globalTimeline.pause(); return __deck.goTo(2, 1); });
  assert.ok((await e5()) > 0.9, 'not drawn before its step');
  const o = (sel) => page.$eval(`.slide.is-active ${sel}`, (e) => +getComputedStyle(e).opacity);
  assert.equal(await o('[data-edge-group="e5"] .dg-arrow'), 0, 'arrowhead hidden');
  assert.equal(await o('[data-label-for="e5"] > span'), 0, 'label hidden');
  await page.close();
});

test('focus dims the rest and steps back cleanly', async () => {
  const { page } = await open();
  const op = (sel) => page.$eval(`.slide.is-active ${sel}`, (e) => +getComputedStyle(e).opacity);
  await page.evaluate(() => __deck.goTo(2));
  await page.evaluate(() => __deck.timelines()[0].progress(1));
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() => __deck.timelines().forEach((t) => t.progress(1)));
  assert.ok((await op('[data-node="src"]')) < 0.5, 'src dimmed');
  assert.equal(await op('[data-node="lake"]'), 1);
  assert.ok((await op('[data-edge-group="e1"]')) < 0.5, 'e1 dimmed');
  assert.equal(await op('[data-edge-group="e3"]'), 1);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await op('[data-node="src"]'), 1);
  assert.equal(await op('[data-edge-group="e1"]'), 1);
  await page.close();
});

test('flow registered with ctx.loop stops when the slide is left', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(2));
  await page.evaluate(() => __deck.finish());
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => __flow.isActive()), true);
  const dots = () => page.$$eval('.slide#pipeline circle', (cs) => cs.map((c) => c.getAttribute('cx') + ',' + c.getAttribute('cy') + ',' + c.style.opacity));
  assert.ok((await dots()).length >= 3);
  await page.evaluate(() => __deck.goTo(1));
  assert.equal(await page.evaluate(() => !__flow.parent || __flow.paused()), true, 'killed or paused');
  const a = await dots();
  await page.waitForTimeout(200);
  assert.deepEqual(await dots(), a, 'particles no longer move');
  await page.close();
});

test('check passes on the diagram fixture, labels included', async () => {
  const res = await check(FIXTURE);
  assert.deepEqual(res.failures, []);
  assert.equal(res.passed, true);
});

test('single-file build works offline', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'designer-diagram-'));
  try {
    const out = join(tmp, 'diagram.html');
    await build(FIXTURE, out);
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await page.goto(pathToFileURL(out).href);
    await page.waitForFunction(() => window.__deck, null, { timeout: 5000 });
    for (const n of [1, 2, 3]) {
      await page.evaluate((n) => __deck.goTo(n), n);
      await page.evaluate(() => __deck.finish());
      assert.equal(await page.locator('.slide.is-active svg.dg-edges path[data-edge]').count(), EDGES[n]);
    }
    assert.deepEqual(errors, []);
    await page.close();
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
