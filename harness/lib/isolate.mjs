import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Config dir with ONLY the OAuth login and a minimal settings.json, so the user's
// skills, plugins, CLAUDE.md, hooks and MCP servers cannot leak into a measured run.
// Wiped on every call: the child writes .claude.json, projects/, plugins/, skills/synced...
// into it, and nothing of a previous run may survive.
// `--bare` is unusable: it needs an API key and never reads OAuth.
// Only `claudeAiOauth` is copied: the user's file also holds `mcpOAuth` tokens (notion, linear...).
// src/dest are overridable for tests; defaults are ~/.claude and <repo>/.claude-home.
export async function makeIsolatedHome({ src = join(homedir(), '.claude'), dest = join(ROOT, '.claude-home') } = {}) {
  const { claudeAiOauth } = JSON.parse(await readFile(join(src, '.credentials.json'), 'utf8'));
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true, mode: 0o700 });
  // secret: never print, never commit (.claude-home/ is git-ignored)
  await writeFile(join(dest, '.credentials.json'), JSON.stringify({ claudeAiOauth }), { mode: 0o600 });
  await writeFile(join(dest, 'settings.json'), '{}\n');
  return dest;
}
