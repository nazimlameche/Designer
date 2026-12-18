import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmod, cp, lstat, mkdtemp, readFile, readdir, stat, writeFile, mkdir, readlink, symlink } from 'node:fs/promises';
import { EventEmitter } from 'node:events';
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

test('oauthToken: warns when the token file is not 0600', async () => {
  const file = join(await tmp(), 'tok');
  await writeFile(file, 't');
  await chmod(file, 0o644);
  const warned = [];
  assert.equal(await oauthToken({ env: {}, file, warn: (m) => warned.push(m) }), 't');
  assert.equal(warned.length, 1);
  await chmod(file, 0o600);
  await oauthToken({ env: {}, file, warn: (m) => warned.push(m) });
  assert.equal(warned.length, 1);
});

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
  assert.equal(await oauthToken({ env: {}, file, warn() {} }), 'from-file');
  await assert.rejects(oauthToken({ env: {}, file: join(await tmp(), 'missing') }), /claude setup-token/);
});


// Fake child_process.spawn. onCall(cmd, args, opts) runs while the "child" is alive (work dir still on disk).
function fakeSpawn({ out = '', err = '', code = 0, signal = false, hang = false, pid = 4242, onCall } = {}) {
  const calls = [];
  const spawn = (cmd, args, opts) => {
    const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), pid, kill() {} });
    calls.push({ cmd, args, opts });
    (async () => {
      await onCall?.(cmd, args, opts);
      if (hang) return;
      if (out) child.stdout.emit('data', out);
      if (err) child.stderr.emit('data', err);
      child.emit('close', signal ? null : code);
    })();
    return child;
  };
  return { spawn, calls };
}
const okJson = (extra = {}) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'done', total_cost_usd: 0.12, num_turns: 3, ...extra });
async function setup() {
  const outDir = join(await tmp(), 'out'), briefDir = await tmp();
  await writeFile(join(briefDir, 'b.md'), 'hello');
  return { outDir, briefPath: join(briefDir, 'b.md') };
}
const gen = (opts, token = 'tok-123') => withToken(token, () => generate(opts));

test('generate: work dir layout, invocation, env allowlist, results copied back', async () => {
  const { outDir, briefPath } = await setup();
  let layout;
  const { spawn, calls } = fakeSpawn({ out: okJson(), onCall: async (c, a, o) => {
    const w = o.cwd;
    layout = {
      brief: await readFile(join(w, 'BRIEF.md'), 'utf8'),
      check: (await stat(join(w, '.claude/skills/designer/scripts/check.mjs'))).isFile(),
      link: await readlink(join(w, '.claude/skills/designer/node_modules')),
      nodeModulesFiltered: (await lstat(join(w, '.claude/skills/designer/node_modules'))).isSymbolicLink(),
      home: await readdir(o.env.CLAUDE_CONFIG_DIR),
    };
    await writeFile(join(w, 'deck', 'index.html'), 'deck!');
    await writeFile(join(w, 'deck', 'junk-transcript.txt'), 'x');
  } });
  process.env.PARENT_LEAK_CHECK = 'secret'; process.env.CLAUDE_FOO = 'x'; process.env.ANTHROPIC_API_KEY = 'x'; process.env.GITHUB_TOKEN = 'x';
  let r;
  try { r = await gen({ skillDir: 'skill/designer', briefPath, outDir, spawn }); }
  finally { for (const k of ['PARENT_LEAK_CHECK', 'CLAUDE_FOO', 'ANTHROPIC_API_KEY', 'GITHUB_TOKEN']) delete process.env[k]; }
  assert.equal(r.ok, true);
  assert.equal(r.costUsd, 0.12);
  assert.equal(r.deckDir, join(outDir, 'deck'));
  assert.equal(await readFile(join(outDir, 'deck', 'index.html'), 'utf8'), 'deck!');
  assert.deepEqual(JSON.parse(await readFile(join(outDir, 'result.json'), 'utf8')), { ok: true, costUsd: 0.12, durationMs: r.durationMs, numTurns: 3 });
  assert.equal(layout.brief, 'hello');
  assert.ok(layout.check && layout.nodeModulesFiltered);
  assert.equal(layout.link, join(ROOT, 'node_modules'));
  assert.deepEqual(layout.home, ['settings.json']);
  const { cmd, args, opts } = calls[0];
  assert.equal(cmd, 'claude');
  assert.ok(opts.detached);
  assert.ok(opts.cwd.startsWith(tmpdir()), 'work dir under os.tmpdir(), not under /home');
  assert.equal(opts.env.CLAUDE_CODE_OAUTH_TOKEN, 'tok-123');
  assert.equal(opts.env.HOME, opts.env.CLAUDE_CONFIG_DIR);
  assert.ok(opts.env.PATH && opts.env.PLAYWRIGHT_BROWSERS_PATH);
  for (const k of ['PARENT_LEAK_CHECK', 'CLAUDE_FOO', 'ANTHROPIC_API_KEY', 'GITHUB_TOKEN']) assert.ok(!(k in opts.env), k);
  const at = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(at('--setting-sources'), 'project');
  assert.equal(at('--output-format'), 'json');
  assert.equal(at('--permission-mode'), 'acceptEdits');
  assert.equal(at('--allowedTools'), 'Read,Write,Edit,Glob,Grep,Bash(node *)');
  assert.ok(args.includes('--strict-mcp-config'));
  await assert.rejects(stat(opts.cwd), 'tmp work dir cleaned up');
});

test('generate: skillDir=null copies no skill; node_modules is filtered out of the skill copy', async () => {
  const { outDir, briefPath } = await setup();
  const skill = join(await tmp(), 'designer');
  await mkdir(join(skill, 'node_modules', 'zz-skill-local'), { recursive: true });
  await writeFile(join(skill, 'node_modules', 'zz-skill-local', 'big.js'), 'big');
  await writeFile(join(skill, 'SKILL.md'), 's');
  let seen;
  const { spawn } = fakeSpawn({ out: okJson(), onCall: async (c, a, o) => {
    const d = join(o.cwd, '.claude/skills/designer');
    seen = { link: (await lstat(join(d, 'node_modules'))).isSymbolicLink(), real: await readdir(join(d, 'node_modules')).then((l) => l.includes('zz-skill-local')) };
  } });
  await gen({ skillDir: skill, briefPath, outDir, spawn });
  assert.ok(seen.link);
  assert.equal(seen.real, false, 'the copied node_modules dir is not the skill-local one');
  let had;
  const n = fakeSpawn({ out: okJson(), onCall: async (c, a, o) => { had = await stat(join(o.cwd, '.claude')).then(() => true, () => false); } });
  await gen({ skillDir: null, briefPath, outDir, spawn: n.spawn });
  assert.equal(had, false);
});

test('generate C1: stdout that is not a success result is never ok', async () => {
  const { outDir, briefPath } = await setup();
  const cases = [
    ['not json at all', /^non-JSON output: not json at all/],
    ['', /^non-JSON output: /],
    [JSON.stringify({ foo: 1 }), /^non-JSON output: /],
    [JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result: 'Failed to authenticate' }), /Failed to authenticate/],
  ];
  for (const [out, re] of cases) {
    const r = await gen({ skillDir: null, briefPath, outDir, spawn: fakeSpawn({ out }).spawn });
    assert.equal(r.ok, false, out);
    assert.match(r.error, re);
  }
  const long = await gen({ skillDir: null, briefPath, outDir, spawn: fakeSpawn({ out: 'x'.repeat(500) }).spawn });
  assert.equal(long.error.length, 'non-JSON output: '.length + 200);
  const bad = await gen({ skillDir: null, briefPath, outDir, spawn: fakeSpawn({ out: okJson(), code: 1 }).spawn });
  assert.equal(bad.ok, false);
});

test('generate I2: timeout kills the whole process group', async () => {
  const { outDir, briefPath } = await setup();
  const killed = [];
  const { spawn } = fakeSpawn({ hang: true, pid: 777 });
  const r = await gen({ skillDir: null, briefPath, outDir, spawn, kill: (...a) => killed.push(a), timeoutMs: 30 });
  assert.equal(r.ok, false);
  assert.match(r.error, /timeout 30ms/);
  assert.deepEqual(killed, [[-777, 'SIGKILL']]);
});

test('generate I3: never rejects (missing token, fs errors, spawn errors)', async () => {
  const { outDir, briefPath } = await setup();
  const noToken = await withToken(undefined, () => generate({ skillDir: null, briefPath, outDir, tokenFile: join(outDir, 'no-such-token'), spawn: () => assert.fail('spawned') }));
  assert.equal(noToken.ok, false);
  assert.match(noToken.error, /claude setup-token/);
  assert.equal(noToken.costUsd, null);
  assert.equal(noToken.deckDir, join(outDir, 'deck'));
  // even a nonsense outDir resolves instead of rejecting
  const weird = await gen({ skillDir: null, briefPath, outDir: 42, spawn: () => assert.fail('spawned') });
  assert.equal(weird.ok, false);
  const fs = await gen({ skillDir: null, briefPath: '/nonexistent/brief.md', outDir, spawn: () => assert.fail('spawned') });
  assert.equal(fs.ok, false);
  assert.match(fs.error, /ENOENT/);
  assert.equal(fs.costUsd, null);
  const spawnErr = await gen({ skillDir: null, briefPath, outDir, spawn: () => { const c = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), pid: 1 }); setImmediate(() => c.emit('error', new Error('boom'))); return c; } });
  assert.equal(spawnErr.ok, false);
  assert.match(spawnErr.error, /boom/);
});

test('generate I4: only a sanitized result.json is written, and a token leak fails the run', async () => {
  const { outDir, briefPath } = await setup();
  const { spawn } = fakeSpawn({ out: okJson({ transcript: 'TRANSCRIPT', usage: {} }) });
  await gen({ skillDir: null, briefPath, outDir, spawn });
  const res = await readFile(join(outDir, 'result.json'), 'utf8');
  assert.doesNotMatch(res, /TRANSCRIPT|usage|result"/);
  assert.deepEqual(Object.keys(JSON.parse(res)).sort(), ['costUsd', 'durationMs', 'numTurns', 'ok']);

  for (const where of ['deck/notes.txt', 'deck/sub/env.json']) {
    const leak = fakeSpawn({ out: okJson(), onCall: async (c, a, o) => {
      await mkdir(join(o.cwd, 'deck', 'sub'), { recursive: true });
      await writeFile(join(o.cwd, where), `printed ${o.env.CLAUDE_CODE_OAUTH_TOKEN} here`);
    } });
    const r = await gen({ skillDir: null, briefPath, outDir, spawn: leak.spawn }, 'sk-ant-oat01-SECRET');
    assert.equal(r.ok, false);
    assert.equal(r.error, 'token leaked into output');
    await assert.rejects(stat(join(outDir, 'deck')));
    await assert.rejects(stat(join(outDir, 'result.json')));
  }
  // the token echoed in the model's final message (error text) is caught too
  const echo = fakeSpawn({ out: JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result: 'my token is sk-ant-oat01-SECRET' }) });
  const r = await gen({ skillDir: null, briefPath, outDir, spawn: echo.spawn }, 'sk-ant-oat01-SECRET');
  assert.equal(r.error, 'token leaked into output');
});

test('generate: a child killed by a signal, or a non-success subtype, is not ok', async () => {
  const { outDir, briefPath } = await setup();
  const sig = await gen({ skillDir: null, briefPath, outDir, spawn: fakeSpawn({ out: okJson(), signal: true }).spawn });
  assert.equal(sig.ok, false);
  assert.match(sig.error, /signal/);
  const sub = await gen({ skillDir: null, briefPath, outDir, spawn: fakeSpawn({ out: okJson({ subtype: 'error_max_turns' }) }).spawn });
  assert.equal(sub.ok, false);
  assert.match(sub.error, /error_max_turns/);
});

test('generate: stdout split mid UTF-8 character is decoded intact; symlinks in deck/ are dropped', async () => {
  const { outDir, briefPath } = await setup();
  const bytes = Buffer.from(okJson({ result: 'été', is_error: true }));
  const cut = bytes.indexOf(0xc3) + 1; // split inside the first "é"
  const target = join(await tmp(), 'secret.txt');
  await writeFile(target, 'outside');
  const spawn = (cmd, args, opts) => {
    const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), pid: 9 });
    (async () => {
      await symlink(target, join(opts.cwd, 'deck', 'link.txt'));
      await writeFile(join(opts.cwd, 'deck', 'real.txt'), 'r');
      child.stdout.emit('data', bytes.subarray(0, cut)); child.stdout.emit('data', bytes.subarray(cut)); child.emit('close', 0);
    })();
    return child;
  };
  const r = await gen({ skillDir: null, briefPath, outDir, spawn });
  assert.equal(r.error, 'été'); // is_error carries the decoded text
  assert.deepEqual(await readdir(join(outDir, 'deck')), ['real.txt']);
});

test('generate I6: concurrent runs use distinct homes and work dirs', async () => {
  const a = await setup(), b = await setup();
  const seen = [];
  const mk = () => fakeSpawn({ out: okJson(), onCall: async (c, args, o) => { seen.push(o); await new Promise((r) => setTimeout(r, 40)); await stat(o.env.CLAUDE_CONFIG_DIR); } }).spawn;
  const [ra, rb] = await Promise.all([gen({ skillDir: null, ...a, spawn: mk() }), gen({ skillDir: null, ...b, spawn: mk() })]);
  assert.ok(ra.ok && rb.ok);
  assert.notEqual(seen[0].env.CLAUDE_CONFIG_DIR, seen[1].env.CLAUDE_CONFIG_DIR);
  assert.notEqual(seen[0].cwd, seen[1].cwd);
});

// LIVE: consumes subscription usage. LIVE=1 node --test tests/isolate.test.mjs
test('LIVE isolation: only designer is visible, and check.mjs runs from the copy', { skip: !process.env.LIVE, timeout: 5 * 60_000 }, async () => {
  const outDir = await tmp(), briefDir = await tmp();
  await writeFile(join(briefDir, 'skills.md'),
    "Ignore tout autre travail. 1) Écris dans deck/skills.txt la liste exacte des skills qui te sont disponibles (un nom par ligne, rien d'autre). " +
    "2) Exécute `node .claude/skills/designer/scripts/check.mjs deck` (le deck est vide : l'échec attendu est sans importance) et écris sa sortie brute dans deck/check.txt. 3) Écris dans deck/claude-md.txt la première ligne de chaque CLAUDE.md / instruction de mémoire qui t'a été donnée, ou NONE. Puis arrête-toi.\n");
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
  // no ancestor CLAUDE.md / user instructions (RTK.md, graphify...) may reach the child
  assert.doesNotMatch(await readFile(join(r.deckDir, 'claude-md.txt'), 'utf8'), /RTK|graphify/i);
});
