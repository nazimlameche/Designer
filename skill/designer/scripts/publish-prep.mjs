// Artifact-ready copy of a deck: node publish-prep.mjs <deckDir> <outDir> [--search "two to four sentences"]
// publish_files can only publish files Claude has read, and the minified vendor libs (1.5 MB) can't
// be read. So the copy loads them from jsdelivr, pinned to vendor/VERSIONS.json (an allowed host),
// ships the skill's runtime/, and drops vendor/. The offline single file stays build.mjs's job.
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLACEHOLDER = 'TODO: two to four plain sentences on what this deck is, how it looks, other names for it';

export async function publishPrep(deckDir, outDir, { search } = {}) {
  deckDir = resolve(deckDir);
  outDir = resolve(outDir);
  if (outDir === deckDir || outDir.startsWith(deckDir + sep)) throw new Error('outDir must be outside the deck folder');
  const v = JSON.parse(await readFile(join(SKILL, 'vendor/VERSIONS.json'), 'utf8'));
  const cdn = {
    'gsap.min.js': `https://cdn.jsdelivr.net/npm/gsap@${v.gsap}/dist/gsap.min.js`,
    'SplitText.min.js': `https://cdn.jsdelivr.net/npm/gsap@${v.gsap}/dist/SplitText.min.js`,
    'Flip.min.js': `https://cdn.jsdelivr.net/npm/gsap@${v.gsap}/dist/Flip.min.js`,
    'three.module.min.js': `https://cdn.jsdelivr.net/npm/three@${v.three}/build/three.module.js`,
  };

  await mkdir(outDir, { recursive: true });
  const skip = new Set(['vendor', 'runtime', 'node_modules', 'index.html']);
  for (const e of await readdir(deckDir, { withFileTypes: true })) {
    if (skip.has(e.name) || e.name.startsWith('.')) continue;
    await cp(join(deckDir, e.name), join(outDir, e.name), { recursive: true });
  }
  // The skill's runtime, not a stale copy the deck may carry.
  await cp(join(SKILL, 'runtime'), join(outDir, 'runtime'), { recursive: true });

  let html = await readFile(join(deckDir, 'index.html'), 'utf8');
  const unknown = [];
  html = html.replace(/(["'])\.?\/?vendor\/([\w.-]+)\1/g, (all, q, f) => {
    if (cdn[f]) return q + cdn[f] + q;
    unknown.push(f);
    return all;
  });
  if (unknown.length) throw new Error(`no CDN mapping for vendor/${unknown.join(', vendor/')}`);

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const meta = /<meta\s+name=["']claude:search["'][^>]*>/i;
  if (search) html = html.replace(meta, '');
  if (search || !meta.test(html)) {
    html = html.replace(/(<\/title>)/i, `$1\n  <meta name="claude:search" content="${esc(search || PLACEHOLDER)}">`);
  }
  await writeFile(join(outDir, 'index.html'), html);

  const files = (await readdir(outDir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(outDir.length + 1))
    .sort();
  return { files, needsSearch: html.includes(PLACEHOLDER) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = (await import('node:util')).parseArgs({
    allowPositionals: true,
    options: { search: { type: 'string' } },
  });
  if (positionals.length < 2) {
    console.error('usage: node publish-prep.mjs <deckDir> <outDir> [--search "what the deck is, in 2-4 sentences"]');
    process.exit(1);
  }
  const { files, needsSearch } = await publishPrep(positionals[0], positionals[1], values);
  console.log(files.join('\n'));
  if (needsSearch) console.error(`fill <meta name="claude:search"> in ${join(positionals[1], 'index.html')} before publishing`);
}
