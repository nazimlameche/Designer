import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { briefFacts, extract, facts } from '../skill/designer/scripts/facts.mjs';

const BRIEF = 'tests/fixtures/facts/brief.md';

test('facts: extraction normalises French formats and tags notes-only facts', () => {
  const f = briefFacts(readFileSync(BRIEF, 'utf8'));
  assert.deepEqual(f.map((x) => x.fact).sort(), ['1240', '2026', '3', '78,6%', '850M€']);
  assert.deepEqual(f.filter((x) => x.notesOnly).map((x) => x.fact), ['3']);
});

test('facts: on screen, set by JS, missing, in notes', async () => {
  // 850 M€ is in the HTML, 78,6 % is written by slides JS, 1 240 is in the HTML but at
  // opacity 0, 3 is only in the brief's notes and in the deck's notes.
  const r = await facts(BRIEF, 'tests/fixtures/facts/deck');
  assert.deepEqual(r.missing.map((m) => m.fact), ['1240']);
  assert.equal(r.found, 4);
  assert.equal(r.total, 5);
});

test('facts: "million" = M€, "milliard" = Md€', () => {
  assert.deepEqual(extract('0,4 million d’euros, 2 milliards, 3 millionièmes').map((f) => f.fact), ['0,4M€', '2Md€', '3']);
});

// NOVATECH v0: the brief wrote "0,4 puis 1,2 puis 1,9 M€" (one unit for three numbers), the deck
// "0,4 M€"; and the deck says "850 M€" where a brief says "850 millions".
test('facts: a brief number without unit matches it with a unit; million matches M€', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'designer-facts-'));
  try {
    const brief = join(dir, 'brief.md');
    await writeFile(brief, '- Chiffre d’affaires : 850 millions d’euros\n- Rendement : 78,6 puis 1 240\n');
    const r = await facts(brief, 'tests/fixtures/facts/deck');
    assert.deepEqual(r.missing.map((m) => m.fact), ['1240']); // 1 240 is at opacity 0
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
