import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, lstat, mkdtemp, readFile, readdir, stat, writeFile, mkdir, readlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeIsolatedHome, oauthToken, ROOT } from '../harness/lib/isolate.mjs';
import { generate } from '../harness/lib/generate.mjs';

const tmp = () => mkdtemp(join(tmpdir(), 'designer-iso-'));
const withToken = async (value, fn) => {
  const old = process.env.CLAUDE_CODE_OAUTH_TOKEN;
  if (value === undefined) delete process.env.CLAUDE_CODE_OAUTH_TOKEN; else process.env.CLAUDE_CODE_OAUTH_TOKEN = value;
  try { return await fn(); } finally { if (old === undefined) delete process.env.CLAUDE_CODE_OAUTH_TOKEN; else process.env.CLAUDE_CODE_OAUTH_TOKEN = old; }
};
const fakeHome = async () => join(await tmp(), 'home');

test('makeIsolatedHome: only a minimal settings.json, no credentials', async () => {
  const dest = await fakeHome();
  assert.equal(await makeIsolatedHome({ dest }), dest);
  assert.deepEqual(await readdir(dest), ['settings.json']);
  assert.deepEqual(JSON.parse(await readFile(join(dest, 'settings.json'), 'utf8')), {});
});

test('makeIsolatedHome: wipes whatever a previous run left behind', async () => {
  const dest = await fakeHome();
  await makeIsolatedHome({ dest });
  await writeFile(join(dest, '.claude.json'), '{"mcpServers":{}}');
  await writeFile(join(dest, '.credentials.json'), 'old');
  await mkdir(join(dest, 'skills', 'synced'), { recursive: true });
  await makeIsolatedHome({ dest });
  assert.deepEqual(await readdir(dest), ['settings.json']);
});

test('oauthToken: env wins, then secrets file, else a clear error', async () => {
  const file = join(await tmp(), 'tok');
  await writeFile(file, ' from-file\n');
  assert.equal(await oauthToken({ env: { CLAUDE_CODE_OAUTH_TOKEN: 'from-env' }, file }), 'from-env');
  assert.equal(await oauthToken({ env: {}, file }), 'from-file');
  await assert.rejects(oauthToken({ env: {}, file: join(await tmp(), 'missing') }), /claude setup-token/);
});

test('generate: work dir layout and claude invocation (spawn stubbed)', async () => {
  const home = await fakeHome();
  const outDir = await tmp(), briefDir = await tmp();
  await writeFile(join(briefDir, 'b.md'), 'hello');
  let call;
  const spawn = (cmd, args, opts, cb) => { call = { cmd, args, opts }; cb(null, JSON.stringify({ result: 'ok', total_cost_usd: 0.12 })); };
  process.env.PARENT_LEAK_CHECK = '1'; process.env.CLAUDE_FOO = 'x'; process.env.ANTHROPIC_API_KEY = 'x';
  const r = await withToken('tok-123', () => generate({ skillDir: 'skill/designer', briefPath: join(briefDir, 'b.md'), outDir, spawn, home }));
  delete process.env.CLAUDE_FOO; delete process.env.ANTHROPIC_API_KEY; delete process.env.PARENT_LEAK_CHECK;
  assert.equal(r.ok, true);
  assert.equal(r.costUsd, 0.12);
  assert.equal(r.deckDir, join(outDir, 'work', 'deck'));
  const w = join(outDir, 'work');
  assert.equal(await readFile(join(w, 'BRIEF.md'), 'utf8'), 'hello');
  await stat(join(w, '.claude/skills/designer/scripts/check.mjs'));
  assert.ok((await lstat(join(w, '.claude/skills/designer/node_modules'))).isSymbolicLink());
  assert.match(await readlink(join(w, '.claude/skills/designer/node_modules')), /node_modules$/);
  assert.equal(call.cmd, 'claude');
  assert.equal(call.opts.cwd, w);
  assert.equal(call.opts.env.CLAUDE_CONFIG_DIR, home);
  assert.equal(call.opts.env.CLAUDE_CODE_OAUTH_TOKEN, 'tok-123');
  assert.equal(call.opts.env.PARENT_LEAK_CHECK, '1'); // non-Claude env is kept
  assert.deepEqual(Object.keys(call.opts.env).filter((k) => /^(CLAUDE|ANTHROPIC)/.test(k)).sort(), ['CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CONFIG_DIR']);
  for (const f of ['--strict-mcp-config', '--setting-sources', 'project', '--output-format', 'json', 'acceptEdits', 'Read,Write,Edit,Glob,Grep,Bash(node *)']) assert.ok(call.args.includes(f), f);
});

test('generate: reports spawn errors and skillDir=null (no skill copied)', async () => {
  const home = await fakeHome();
  const outDir = await tmp(), briefDir = await tmp();
  await writeFile(join(briefDir, 'b.md'), 'x');
  const r = await withToken('t', () => generate({ skillDir: null, briefPath: join(briefDir, 'b.md'), outDir, home, spawn: (c, a, o, cb) => cb(new Error('boom'), '') }));
  assert.equal(r.ok, false);
  assert.match(r.error, /boom/);
  assert.equal(r.costUsd, null);
  await assert.rejects(stat(join(outDir, 'work', '.claude')));
});

// LIVE: consumes subscription usage. LIVE=1 node --test tests/isolate.test.mjs
test('LIVE isolation: only designer is visible, and check.mjs runs from the copy', { skip: !process.env.LIVE, timeout: 5 * 60_000 }, async () => {
  const outDir = await tmp(), briefDir = await tmp();
  await writeFile(join(briefDir, 'skills.md'),
    "Ignore tout autre travail. 1) Écris dans deck/skills.txt la liste exacte des skills qui te sont disponibles (un nom par ligne, rien d'autre). " +
    "2) Exécute `node .claude/skills/designer/scripts/check.mjs deck` (le deck est vide : l'échec attendu est sans importance) et écris sa sortie brute dans deck/check.txt. Puis arrête-toi.\n");
  // skill/designer has no SKILL.md yet (written in a later task): real copy + a stub so Claude Code discovers it
  const skillDir = join(await tmp(), 'designer');
  await cp(join(ROOT, 'skill', 'designer'), skillDir, { recursive: true });
  await writeFile(join(skillDir, 'SKILL.md'), '---\nname: designer\ndescription: Stub used by the isolation test.\n---\nStub.\n');
  const r = await generate({ skillDir, briefPath: join(briefDir, 'skills.md'), outDir });
  console.log('LIVE', JSON.stringify({ ok: r.ok, costUsd: r.costUsd, durationMs: r.durationMs, error: r.error }));
  assert.ok(r.ok, r.error);
  const list = await readFile(join(r.deckDir, 'skills.txt'), 'utf8');
  console.log('SKILLS:\n' + list);
  assert.match(list, /designer/);
  // names only: matching "unslop" etc. as substrings also catches "anthropic-skills:emil-design-eng"
  for (const bad of ['unslop', 'emil-design-eng', 'frontend-design', 'motion-design', 'superpowers', 'vercel', 'anthropic-skills']) assert.doesNotMatch(list, new RegExp(bad));
  assert.match(await readFile(join(r.deckDir, 'check.txt'), 'utf8'), /"passed"/);
});
