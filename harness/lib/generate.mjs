import { execFile } from 'node:child_process';
import { copyFile, cp, mkdir, rm, symlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { makeIsolatedHome, oauthToken, ROOT } from './isolate.mjs';

const PROMPT = 'Lis BRIEF.md et suis-le : produis le deck dans ./deck/ (dossier courant).';
// A parent Claude Code / desktop host exports CLAUDE_* and ANTHROPIC_* vars (host skill dirs,
// session ids, base url...) that would leak into the child: start from a scrubbed env.
// The only variable let through is CLAUDE_CODE_OAUTH_TOKEN, added back explicitly in generate().
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/.test(k)));
const TOOLS = 'Read,Write,Edit,Glob,Grep,Bash(node *)';

// Isolation (see task-7-report.md): CLAUDE_CONFIG_DIR -> makeIsolatedHome() + --strict-mcp-config
// + --setting-sources project. Last resort if a leak remains: `--disable-slash-commands`
// (kills ALL skills, reserved for the RED baseline run).
export async function generate({ skillDir, briefPath, outDir, timeoutMs = 20 * 60_000, spawn = execFile, extraArgs = [], home }) {
  const token = await oauthToken(); // fail fast, before touching the disk
  const work = resolve(outDir, 'work');
  const deckDir = join(work, 'deck');
  await rm(work, { recursive: true, force: true });
  await mkdir(deckDir, { recursive: true });
  if (skillDir) {
    const dst = join(work, '.claude', 'skills', 'designer');
    await cp(skillDir, dst, { recursive: true });
    // skill scripts resolve playwright/pdf-lib relative to themselves: no npm install, no network
    await symlink(join(ROOT, 'node_modules'), join(dst, 'node_modules'));
  }
  await copyFile(briefPath, join(work, 'BRIEF.md'));
  home ??= await makeIsolatedHome();

  const args = ['-p', PROMPT, '--output-format', 'json', '--strict-mcp-config', '--setting-sources', 'project',
    '--permission-mode', 'acceptEdits', '--allowedTools', TOOLS, ...extraArgs];
  const t0 = Date.now();
  return new Promise((done) => {
    const child = spawn('claude', args, { cwd: work, env: { ...cleanEnv(), CLAUDE_CONFIG_DIR: home, CLAUDE_CODE_OAUTH_TOKEN: token }, timeout: timeoutMs, maxBuffer: 64 << 20 },
      (err, stdout) => {
        const durationMs = Date.now() - t0;
        let j = null;
        try { j = JSON.parse(stdout); } catch {}
        const error = err?.killed ? `timeout ${timeoutMs}ms` : j?.is_error ? String(j.result).slice(0, 500) : err ? err.message.slice(0, 500) : undefined;
        done({ ok: !error, deckDir, costUsd: j?.total_cost_usd ?? null, durationMs, ...(error && { error }), ...(j && { raw: j }) });
      });
    child?.stdin?.end(); // claude waits 3s on an open stdin pipe
  });
}
