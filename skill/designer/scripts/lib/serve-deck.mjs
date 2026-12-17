// Serves a deck folder and opens it in headless Chromium. runtime/ and vendor/ fall back to the
// skill's own copies when the deck has none (same rule as build.mjs).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

async function find(roots, path) {
  for (const root of roots) {
    const file = join(root, path);
    if (!file.startsWith(root + sep)) continue;
    try { return [file, await readFile(file)]; } catch { /* try the next root */ }
  }
}

// Opens the deck in a 1920x1080 page (stage scale = 1) and waits for window.__deck.
// Returns { page, close }. onPage(page) runs before navigation, to attach listeners/routes.
export async function openDeck(deckDir, pageOpts = {}, { onPage, launchOptions } = {}) {
  const root = resolve(deckDir);
  const server = createServer(async (req, res) => {
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return res.writeHead(400).end(); }
    if (path.endsWith('/')) path += 'index.html';
    const hit = await find(/^\/(runtime|vendor)\//.test(path) ? [root, SKILL] : [root], path);
    if (!hit) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(hit[0])] || 'application/octet-stream' }).end(hit[1]);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  let browser;
  const close = async () => { await browser?.close(); await new Promise((ok) => server.close(ok)); };
  try {
    browser = await chromium.launch(launchOptions);
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, ...pageOpts });
    await onPage?.(page);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__deck, null, { timeout: 10000 });
    return { page, close };
  } catch (e) {
    await close();
    throw e;
  }
}
