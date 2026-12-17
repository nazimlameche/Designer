import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

test('vendor pinned', () => {
  const v = JSON.parse(readFileSync('skill/designer/vendor/VERSIONS.json'));
  assert.deepEqual(v, { gsap: '3.15.1', three: '0.187.0' });
  for (const f of ['gsap.min.js', 'SplitText.min.js', 'Flip.min.js', 'three.module.min.js'])
    assert.ok(statSync(`skill/designer/vendor/${f}`).size > 1000);
});
