import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './helpers/serve.mjs';

const MOUNTS = { '/runtime/': 'skill/designer/runtime', '/vendor/': 'skill/designer/vendor' };
let server, browser;

before(async () => {
  server = await serve('tests/fixtures/mini', MOUNTS);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

// Opens the mini deck and records console errors / uncaught exceptions.
async function open(opts = {}, { hash = '', b = browser } = {}) {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, ...opts });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(server.url + hash);
  await page.waitForFunction(() => window.__deck, null, { timeout: 5000 });
  return { page, errors };
}
const info = (page) => page.evaluate(() => __deck.info());

test('next advances steps then slides', async () => {
  const { page, errors } = await open();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  assert.deepEqual(await info(page), { slide: 2, step: 2, steps: 2, id: 'points' });
  assert.deepEqual(errors, []);
  await page.close();
});

test('bounds are inert', async () => {
  const { page, errors } = await open();
  await page.keyboard.press('ArrowLeft');
  assert.deepEqual(await info(page), { slide: 1, step: 0, steps: 0, id: 'cover' });
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowRight');
  assert.equal((await info(page)).slide, 3);
  assert.deepEqual(errors, []);
  await page.close();
});

test('back shows previous slide at its last step', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(3));
  await page.keyboard.press('ArrowLeft');
  assert.deepEqual(await info(page), { slide: 2, step: 2, steps: 2, id: 'points' });
  assert.equal(await page.$eval('#p2', (e) => getComputedStyle(e).opacity), '1');
  await page.keyboard.press('ArrowLeft');
  assert.equal((await info(page)).step, 1);
  assert.equal(await page.$eval('#p2', (e) => getComputedStyle(e).opacity), '0');
  await page.close();
});

test('hash sync', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(3));
  assert.equal(await page.evaluate(() => location.hash), '#slide-3');
  await page.close();
  const again = await open({}, { hash: '#slide-2' });
  assert.equal((await info(again.page)).slide, 2);
  await again.page.close();
});

test('letterbox', async () => {
  for (const [width, height] of [[1000, 1400], [2560, 800]]) {
    const { page } = await open({ viewport: { width, height } });
    const r = await page.$eval('.stage', (e) => e.getBoundingClientRect().toJSON());
    assert.ok(Math.abs(r.width / r.height - 16 / 9) < 0.01, `ratio ${r.width}x${r.height}`);
    assert.ok(r.left >= -0.5 && r.top >= -0.5 && r.right <= width + 0.5 && r.bottom <= height + 0.5);
    assert.ok(Math.abs(r.width - width) < 1 || Math.abs(r.height - height) < 1, 'fills one axis');
    await page.close();
  }
});

test('reduced motion shows final state', async () => {
  const { page, errors } = await open({ reducedMotion: 'reduce' });
  await page.evaluate(() => __deck.goTo(2));
  assert.equal(await page.$eval('#p2', (e) => getComputedStyle(e).opacity), '1');
  assert.equal((await info(page)).step, 2);
  assert.equal(await page.$eval('#points', (e) => e.getAnimations().length), 0, 'no fade');
  assert.deepEqual(errors, []);
  await page.close();
});

test('three scene is created on enter and disposed on leave', async () => {
  const { page, errors } = await open();
  await page.evaluate(() => __deck.goTo(3));
  assert.equal(await page.locator('#scene canvas.deck-three').count(), 1);
  await page.evaluate(() => __deck.goTo(1));
  assert.equal(await page.locator('canvas.deck-three').count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test('no webgl falls back to still', async () => {
  const noGL = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2'] });
  try {
    const { page, errors } = await open({}, { b: noGL });
    await page.evaluate(() => __deck.goTo(3));
    assert.equal(await page.locator('#scene .still').isVisible(), true);
    assert.equal(await page.locator('canvas.deck-three').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await noGL.close();
  }
});

test('finish() plays all steps to their end state', async () => {
  const { page } = await open();
  await page.evaluate(() => __deck.goTo(2));
  await page.evaluate(() => __deck.finish());
  assert.deepEqual(await info(page), { slide: 2, step: 2, steps: 2, id: 'points' });
  assert.equal(await page.$eval('#p1', (e) => getComputedStyle(e).opacity), '1');
  assert.equal(await page.$eval('#p2', (e) => getComputedStyle(e).opacity), '1');
  assert.equal(await page.evaluate(() => __deck.count()), 3);
  await page.close();
});

test('lost webgl context falls back to still', async () => {
  const { page, errors } = await open();
  await page.evaluate(() => __deck.goTo(3));
  await page.evaluate(() => document.querySelector('canvas.deck-three')
    .getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForFunction(() => !document.querySelector('canvas.deck-three'), null, { timeout: 2000 });
  assert.equal(await page.locator('#scene .still').isVisible(), true);
  await page.evaluate(() => __deck.goTo(1));
  assert.deepEqual(errors, []);
  await page.close();
});
