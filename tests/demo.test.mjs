import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../skill/designer/scripts/check.mjs';

// The two decks the skill ships: the base template it copies, and the human-validated demo.
for (const dir of ['skill/designer/templates/base', 'skill/designer/examples/demo']) {
  test(`${dir} passes every check`, async (t) => {
    const r = await check(dir);
    t.diagnostic(`gpu: ${r.gpu}, frameMs: ${r.frameMs.toFixed(1)}, fontsOffline: ${r.fontsOffline}`);
    assert.deepEqual(r.failures, []);
    assert.equal(r.passed, true);
  });
}
