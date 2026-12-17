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

// Every edge path of the active slide: its ends and the boxes of its two nodes, in stage px.
// Path ends go through getScreenCTM and boxes through getBoundingClientRect, both in client px,
// then divided by the stage scale: this is right at any viewport, not only 1920x1080.
const edges = (page) => page.evaluate(() => {
  const slide = document.querySelector('.slide.is-active');
  const s = slide.getBoundingClientRect(), k = s.width / 1920;
  const box = (id) => {
    const r = slide.querySelector(`[data-node="${id}"]`).getBoundingClientRect();
    return { l: (r.left - s.left) / k, t: (r.top - s.top) / k, r: (r.right - s.left) / k, b: (r.bottom - s.top) / k };
  };
  return [...slide.querySelectorAll('svg.dg-edges path[data-edge]')].map((p) => {
    const m = p.getScreenCTM();
    const at = (l) => {
      const q = new DOMPoint(p.getPointAtLength(l).x, p.getPointAtLength(l).y).matrixTransform(m);
      return { x: (q.x - s.left) / k, y: (q.y - s.top) / k };
    };
    return {
      id: p.dataset.edge, route: p.dataset.route, d: p.getAttribute('d'),
      start: at(0), end: at(p.getTotalLength()),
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

for (const viewport of [{ width: 1920, height: 1080 }, { width: 1100, height: 900 }]) test(`create draws one path per edge, ends on the node borders (${viewport.width}x${viewport.height})`, async () => {
  const { page, errors } = await open({ viewport });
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

test('a node moved without resizing (late reflow) is followed when the draw starts', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(1));
  // before the country edges start drawing: the title grows, the countries move down 120px
  await page.evaluate(() => { document.querySelector('#archi .title').style.paddingTop = '120px'; });
  await page.evaluate(() => __deck.finish());
  for (const e of await edges(page)) {
    assert.ok(toBorder(e.start, e.from) < 2 && toBorder(e.end, e.to) < 2, `${e.id} follows the moved node`);
  }
  await page.close();
});

test('misuse is loud: transformed nodes warn, hidden nodes throw, same-side routes go around', async () => {
  const { page } = await open();
  const warnings = [];
  page.on('console', (m) => m.type() === 'warning' && warnings.push(m.text()));
  await page.evaluate(() => __deck.goTo(2));
  const res = await page.evaluate(() => {
    const slide = document.querySelector('#pipeline');
    const src = slide.querySelector('[data-node="src"]'), ing = slide.querySelector('[data-node="ing"]');
    src.style.rotate = '2deg';
    Diagram.create(slide, { edges: [] });
    src.style.rotate = '';
    ing.style.display = 'none';
    let err = '';
    try { Diagram.create(slide, { edges: [{ id: 'x', from: 'src', to: 'ing' }] }); } catch (e) { err = e.message; }
    ing.style.display = '';
    Diagram.create(slide, { edges: [{ id: 'up', from: 'src', to: 'ing', fromSide: 'top', toSide: 'top', route: 'orthogonal' }] });
    const p = slide.querySelector('path[data-edge="up"]'), top = Math.min(src.offsetTop, ing.offsetTop);
    const ys = Array.from({ length: 50 }, (_, i) => p.getPointAtLength((p.getTotalLength() * i) / 49).y);
    return { err, above: ys.every((y) => y <= top + 0.5), rise: top - Math.min(...ys) };
  });
  assert.ok(warnings.some((w) => /"src".*transform/.test(w)), warnings.join('\n'));
  assert.match(res.err, /node "ing" not laid out/);
  assert.ok(res.above && res.rise >= 23, `same-side route stays above both boxes (${JSON.stringify(res)})`);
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
  const o = (sel) => page.$eval(`.slide.is-active ${sel}`, (e) => +getComputedStyle(e).opacity);
  const hidden = async (why) => {
    assert.ok((await e5()) > 0.9, `${why}: stroke undrawn`);
    assert.equal(await o('[data-edge-group="e5"] .dg-arrow'), 0, `${why}: arrowhead hidden`);
    assert.equal(await o('[data-label-for="e5"] > span'), 0, `${why}: label hidden`);
  };
  await page.evaluate(() => __deck.goTo(2));
  await page.evaluate(() => __deck.finish());
  assert.equal(await page.evaluate(() => __deck.info().step), 3);
  assert.equal(await e5(), 0);
  assert.equal(await o('[data-edge-group="e5"] .dg-arrow'), 1);
  assert.equal(await o('[data-label-for="e5"] > span'), 1);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(() => __deck.info().step), 2);
  await hidden('after ArrowLeft');
  assert.equal(await o('[data-node="ml"]'), 0, 'dg-later node hidden again');
  // capture.mjs pauses the global timeline: hidden states must not depend on it running
  await page.evaluate(() => { gsap.globalTimeline.pause(); return __deck.goTo(2, 1); });
  await hidden('global timeline paused');
  await page.close();
});

test('un-dimming does not show a node or an edge before its step', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(2, 2)); // step 2 = focus(null); "ml" and e4 come at step 3
  const o = (sel) => page.$eval(`.slide.is-active ${sel}`, (e) => +getComputedStyle(e).opacity);
  assert.equal(await o('[data-node="ml"]'), 0);
  assert.equal(await o('[data-node="src"]'), 1);
  assert.equal(await page.$eval('.slide.is-active [data-node="src"]', (e) => e.getAttribute('data-dg-dim')), '0');
  await page.close();
});

test('focus decides at its start: reveal and draw earlier in the same timeline count', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(1));
  await page.evaluate(() => __deck.finish());
  const r = await page.evaluate(() => {
    const slide = document.querySelector('#archi');
    const q = (id) => slide.querySelector(`[data-node="${id}"]`);
    const d = Diagram.create(slide, { edges: [{ id: 'x', from: 'be', to: 'use' }] });
    const op = (el) => +getComputedStyle(el).opacity, dimAttr = (el) => el.getAttribute('data-dg-dim');
    q('fr').style.opacity = q('be').style.opacity = '0'; // not revealed yet
    const tl = gsap.timeline({ paused: true });
    d.reveal(tl, ['fr', 'be']);
    d.draw(tl, ['x']);
    d.focus(tl, ['fr', 'use']);
    const mid = tl.duration() - 0.25; // halfway through the focus tween
    tl.seek(mid);
    const midMark = dimAttr(q('be'));
    tl.progress(1);
    const one = { fr: op(q('fr')), be: op(q('be')), x: op(slide.querySelector('[data-edge-group="x"]')), mark: dimAttr(q('be')), midMark };
    // dim: 0 hides the context completely; un-dimming must still bring it back
    const t2 = gsap.timeline(); d.focus(t2, ['fr'], { dim: 0 }); t2.progress(1);
    const zero = op(q('be'));
    const t3 = gsap.timeline(); d.focus(t3, null); t3.progress(1);
    const back = { be: op(q('be')), mark: dimAttr(q('be')) };
    t3.revert();
    return { one, zero, back, reverted: op(q('be')) };
  });
  assert.deepEqual(r.one, { fr: 1, be: 0.25, x: 0.25, mark: '1', midMark: '1' });
  assert.equal(r.zero, 0);
  assert.deepEqual(r.back, { be: 1, mark: '0' });
  assert.equal(r.reverted, 0, 'revert restores the dim: 0 state');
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
