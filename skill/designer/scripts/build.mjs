// Single-file build: node build.mjs <deckDir> <out.html>
// Inlines local CSS/JS, importmap targets and assets/ as data: URIs; http(s) links stay.
import { readFile, writeFile, access } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const isLocal = (ref) => ref && !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref);
const exists = (f) => access(f).then(() => true, () => false);

// Resolve ref against baseDir; runtime/ and vendor/ fall back to the skill's own copies.
async function locate(ref, baseDir) {
  const clean = ref.split(/[?#]/)[0];
  const file = resolve(baseDir, clean);
  if (await exists(file)) return file;
  const m = clean.replace(/^\.\//, '').match(/^(runtime|vendor)\/.*/);
  const fallback = m && join(SKILL, m[0]);
  if (fallback && (await exists(fallback))) return fallback;
  return null;
}

const dataUri = async (file) =>
  `data:${MIME[extname(file).toLowerCase()] || 'application/octet-stream'};base64,${(await readFile(file)).toString('base64')}`;

// String.replace with an async replacer.
async function replaceAsync(str, re, fn) {
  const jobs = [];
  str.replace(re, (...a) => (jobs.push(fn(...a)), ''));
  const out = await Promise.all(jobs);
  return str.replace(re, () => out.shift());
}

// url(...) in CSS or style attributes: local files become data: URIs.
const inlineUrls = (css, baseDir) =>
  replaceAsync(css, /url\(\s*(['"]?)([^'")]+)\1\s*\)/g, async (all, q, ref) => {
    const file = isLocal(ref) && (await locate(ref, baseDir));
    return file ? `url("${await dataUri(file)}")` : all;
  });

export async function build(deckDir, outFile) {
  deckDir = resolve(deckDir);
  let html = await readFile(join(deckDir, 'index.html'), 'utf8');

  // assets referenced from HTML attributes (done first: scripts are not inlined yet)
  html = await replaceAsync(html, /(\s(?:src|poster|href)=)(["'])(\.?\/?assets\/[^"']+)\2/g, async (all, pre, q, ref) => {
    const file = await locate(ref, deckDir);
    return file ? `${pre}${q}${await dataUri(file)}${q}` : all;
  });
  html = await inlineUrls(html, deckDir);

  html = await replaceAsync(html, /<link\b[^>]*>/gi, async (tag) => {
    const ref = tag.match(/\brel=["']?stylesheet/i) && tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
    const file = isLocal(ref) && (await locate(ref, deckDir));
    if (!file) return tag;
    const css = await inlineUrls(await readFile(file, 'utf8'), dirname(file));
    return `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;
  });

  html = await replaceAsync(html, /<script\b([^>]*)>([\s\S]*?)<\/script>/gi, async (all, attrs, body) => {
    if (/type=["']importmap["']/i.test(attrs)) {
      const map = JSON.parse(body);
      for (const [scope, entries] of Object.entries(map)) {
        if (scope !== 'imports') continue; // ponytail: only top-level imports, scopes unsupported
        for (const [name, ref] of Object.entries(entries)) {
          const file = isLocal(ref) && (await locate(ref, deckDir));
          if (file) entries[name] = await dataUri(file);
        }
      }
      return `<script${attrs}>${JSON.stringify(map)}</script>`;
    }
    const ref = attrs.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    const file = isLocal(ref) && (await locate(ref, deckDir));
    if (!file) return all;
    const rest = attrs.replace(/\s*\bsrc=["'][^"']+["']/i, '');
    return `<script${rest}>\n${(await readFile(file, 'utf8')).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}\n</script>`;
  });

  await writeFile(outFile, html);
  return { bytes: Buffer.byteLength(html) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) {
    console.error('usage: node build.mjs <deckDir> <out.html>');
    process.exit(1);
  }
  const { bytes } = await build(dir, out);
  console.log(`${out}: ${bytes} bytes`);
}
