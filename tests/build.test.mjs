import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { build } from '../skill/designer/scripts/build.mjs';

let browser, tmp;
before(async () => {
  browser = await chromium.launch();
  tmp = await mkdtemp(join(tmpdir(), 'designer-build-'));
});
after(async () => {
  await browser?.close();
  await rm(tmp, { recursive: true, force: true });
});

test('single file is self-contained', async () => {
  const out = join(tmp, 'mini.html');
  const { bytes } = await build('tests/fixtures/mini', out);
  assert.ok(bytes > 700_000, 'three + gsap are inlined');

  const html = await readFile(out, 'utf8');
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/i);
  assert.doesNotMatch(html, /<link[^>]*\shref=/i);

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await page.goto(pathToFileURL(out).href);
  await page.waitForFunction(() => window.__deck, null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => __deck.count()), 3);

  // slide 3 calls import('three'): proves the data: importmap entry resolves
  await page.keyboard.press('End');
  await page.waitForTimeout(800);
  assert.equal((await page.evaluate(() => __deck.info())).slide, 3);
  // initThree swallows import failures (falls back to still()), so check the importmap directly
  assert.equal(await page.evaluate(() => import('three').then((m) => !!m.WebGLRenderer)), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test('inlined script survives </script> and <!-- sequences', async () => {
  const dir = join(tmp, 'tricky');
  await mkdir(dir);
  await writeFile(join(dir, 'index.html'), '<!DOCTYPE html><html><body><script src="x.js"></script></body></html>');
  await writeFile(join(dir, 'x.js'), 'window.__s = "</script><!--";');
  const out = join(tmp, 'tricky.html');
  await build(dir, out);
  const page = await browser.newPage();
  await page.goto(pathToFileURL(out).href);
  assert.equal(await page.evaluate(() => window.__s), '</script><!--');
  await page.close();
});
