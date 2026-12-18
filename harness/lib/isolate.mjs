import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const TOKEN_FILE = join(ROOT, '.secrets', 'claude-oauth-token');

// Config dir (also used as HOME by generate) holding ONLY a minimal settings.json, so the user's skills, plugins, CLAUDE.md,
// hooks and MCP servers cannot leak into a measured run. Wiped on every call: the child writes
// .claude.json, projects/, plugins/, skills/synced... into it and nothing may survive a run.
// No credentials are copied: a copy that refreshes would rotate the user's shared refresh token.
// Auth comes from CLAUDE_CODE_OAUTH_TOKEN (see oauthToken). `--bare` is unusable: it never reads OAuth.
export async function makeIsolatedHome({ dest = join(ROOT, '.claude-home') } = {}) {
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true, mode: 0o700 });
  await writeFile(join(dest, 'settings.json'), '{}\n');
  return dest;
}

// Long-lived token from `claude setup-token`: env first, else the git-ignored secrets file.
// Secret: never print, never commit.
export async function oauthToken({ env = process.env, file = TOKEN_FILE, warn = console.warn } = {}) {
  let token = env.CLAUDE_CODE_OAUTH_TOKEN?.trim();
  if (!token) {
    token = (await readFile(file, 'utf8').catch(() => '')).trim();
    const mode = token && (await stat(file)).mode & 0o777;
    if (mode & 0o077) warn(`${file} is mode ${mode.toString(8)}: run chmod 600 on it`);
  }
  if (!token) throw new Error(`No Claude auth token: run \`claude setup-token\`, then export CLAUDE_CODE_OAUTH_TOKEN or save it in ${file}`);
  return token;
}
