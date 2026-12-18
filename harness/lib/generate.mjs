import { spawn as nodeSpawn } from 'node:child_process';
import { cp, copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { makeIsolatedHome, oauthToken, ROOT } from './isolate.mjs';

const PROMPT = 'Lis BRIEF.md et suis-le : produis le deck dans ./deck/ (dossier courant).';
const TOOLS = 'Read,Write,Edit,Glob,Grep,Bash(node *)';
const MAX_OUT = 64 << 20;

// Isolation (see task-7-report.md): CLAUDE_CONFIG_DIR + HOME -> a per-call home (settings.json only),
// --strict-mcp-config, --setting-sources project, and a work dir under os.tmpdir() so Claude Code's
// upward walk never reaches /home/<user>/.claude/CLAUDE.md. Last resort if a leak remains:
// `--disable-slash-commands` (kills ALL skills, reserved for the RED baseline run).
// Env is an ALLOWLIST: the parent (desktop host, shell) exports CLAUDE_*/ANTHROPIC_* and much else.
// PLAYWRIGHT_BROWSERS_PATH is pinned to the real browsers dir because HOME is not the real one.
// RESIDUAL RISK: CLAUDE_CODE_OAUTH_TOKEN is in the child's env, so the generated session could read it
// (`node -e "process.env..."`). Mitigation only: nothing but deck/ and a sanitized result.json is copied
// back, and the copied files are scanned for the token (leak => ok:false, files deleted). A model that
// transmits it elsewhere (network) is not covered.
const ENV_ALLOW = /^(PATH|LANG|LC_.*|TMPDIR|TERM|(http|https|no|HTTP|HTTPS|NO)_(proxy|PROXY))$/;
const childEnv = (home, token) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => ENV_ALLOW.test(k))),
  HOME: home,
  PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), '.cache', 'ms-playwright'),
  CLAUDE_CONFIG_DIR: home,
  CLAUDE_CODE_OAUTH_TOKEN: token,
});

// Runs claude in its own process group; on timeout the whole group (Playwright/Chromium too) is SIGKILLed.
function run(spawn, kill, args, opts, timeoutMs) {
  return new Promise((done) => {
    const outB = [], errB = [];
    const text = () => ({ out: Buffer.concat(outB).toString(), err: Buffer.concat(errB).toString() }); // concat before decoding: a chunk may split a UTF-8 char
    let size = 0;
    const keep = (arr, d) => { if (size < MAX_OUT) { const b = Buffer.from(d); size += b.length; arr.push(b); } };
    const child = spawn('claude', args, { ...opts, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout?.on('data', (d) => keep(outB, d));
    child.stderr?.on('data', (d) => keep(errB, d));
    const t = setTimeout(() => {
      try { kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch {} }
      done({ ...text(), code: null, timedOut: true });
    }, timeoutMs);
    child.on('error', (e) => { clearTimeout(t); done({ out: '', err: e.message, code: null, spawnError: true }); });
    child.on('close', (code) => { clearTimeout(t); done({ ...text(), code }); });
  });
}

// A deck has no reason to contain a symlink (it could point at ~/.ssh...): delete them before anything reads the tree.
async function dropSymlinks(dir) {
  for (const e of await readdir(dir, { recursive: true, withFileTypes: true })) if (e.isSymbolicLink()) await rm(join(e.parentPath, e.name), { force: true });
}

async function leaksToken(dir, token) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  for (const e of entries) if (e.isFile() && (await readFile(join(e.parentPath, e.name))).includes(token)) return true;
  return false;
}

/**
 * Runs one isolated headless Claude Code session on a brief. NEVER REJECTS: every expected failure
 * (missing token, fs error, timeout, bad output, token leak) resolves to { ok:false, error, ... }.
 * Resolves { ok, deckDir (= outDir/deck), costUsd|null, durationMs, numTurns?, error? }, and writes
 * outDir/deck/ plus outDir/result.json ({ ok, costUsd, durationMs, numTurns, error }, no transcript).
 * `spawn` / `kill` are injectable for tests.
 */
export async function generate({ skillDir, briefPath, outDir, timeoutMs = 20 * 60_000, spawn = nodeSpawn, kill = process.kill, extraArgs = [], tokenFile }) {
  const t0 = Date.now();
  let deckDir = null;
  const fail = (error) => ({ ok: false, deckDir, costUsd: null, durationMs: Date.now() - t0, error: String(error).slice(0, 500) });
  let tmp;
  try {
    deckDir = resolve(outDir, 'deck');
    const token = await oauthToken({ file: tokenFile }); // fail fast, before touching the disk
    tmp = await mkdtemp(join(tmpdir(), 'designer-gen-'));
    const work = join(tmp, 'work');
    await mkdir(join(work, 'deck'), { recursive: true });
    if (skillDir) {
      const dst = join(work, '.claude', 'skills', 'designer');
      await cp(skillDir, dst, { recursive: true, filter: (s) => basename(s) !== 'node_modules' });
      // skill scripts resolve playwright/pdf-lib relative to themselves: no npm install, no network
      await symlink(join(ROOT, 'node_modules'), join(dst, 'node_modules'));
    }
    await copyFile(briefPath, join(work, 'BRIEF.md'));
    const home = await makeIsolatedHome({ dest: join(tmp, 'home') });

    const args = ['-p', PROMPT, '--output-format', 'json', '--strict-mcp-config', '--setting-sources', 'project',
      '--permission-mode', 'acceptEdits', '--allowedTools', TOOLS, ...extraArgs];
    const { out, err, code, timedOut, spawnError } = await run(spawn, kill, args, { cwd: work, env: childEnv(home, token) }, timeoutMs);
    const durationMs = Date.now() - t0;
    let j = null;
    try { j = JSON.parse(out); } catch {}
    const isResult = j?.type === 'result';
    const error = timedOut ? `timeout ${timeoutMs}ms`
      : spawnError ? err
      : !isResult ? `non-JSON output: ${(out || err).slice(0, 200)}`
      : j.is_error ? String(j.result).slice(0, 500)
      : j.subtype !== 'success' ? `unexpected result subtype: ${j.subtype}`
      : code === null ? 'killed by a signal'
      : code ? `exit code ${code}` : undefined;
    const res = { ok: !error, costUsd: j?.total_cost_usd ?? null, durationMs, numTurns: j?.num_turns ?? null, ...(error && { error }) };

    const resultJson = JSON.stringify(res, null, 2);
    await rm(deckDir, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });
    await cp(join(work, 'deck'), deckDir, { recursive: true });
    await dropSymlinks(deckDir);
    if (resultJson.includes(token) || (await leaksToken(deckDir, token))) {
      await rm(deckDir, { recursive: true, force: true });
      await rm(join(outDir, 'result.json'), { force: true });
      return { ...fail('token leaked into output'), durationMs };
    }
    await writeFile(join(outDir, 'result.json'), resultJson);
    return { ...res, deckDir };
  } catch (e) {
    return fail(e.message ?? e);
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}
