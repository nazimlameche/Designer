import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { briefFacts, facts } from '../skill/designer/scripts/facts.mjs';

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
