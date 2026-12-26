// tests/evals-brainstorm.test.js — the brainstorm eval's cases, prompts and scorer. No live calls.
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { loadCases, planRuns, promptFor, scoreBrief, LENSES } from '../evals/brainstorm.js';

test('brainstorm cases are well formed and cover every lens', () => {
  assert.equal(planRuns().length, 8);
  const lenses = new Set();
  for (const c of loadCases()) {
    for (const x of c.concerns) {
      assert.match(x.what, new RegExp(x.match, 'i'), `${c.id}/${x.id}: pattern misses its own description`);
      lenses.add(LENSES.find(l => x.lens.toLowerCase().includes(l)));
    }
  }
  assert.deepEqual([...lenses].sort(), [...LENSES].sort());
});

test('both prompts name the idea and every file', () => {
  for (const s of ['lenses', 'merged']) {
    const p = promptFor(s, 'reminder-calls');
    for (const needle of ['CallPal', '.pm/existing.md', '.pm/research/vendor.md', '.pm/research/voc.md', 'Code in scope: no']) assert.ok(p.includes(needle), `${s}: ${needle}`);
  }
});

test('scoreBrief ignores facts copied under Settled and reports missing sections', () => {
  const expected = { code: false, concerns: [{ id: 'a', match: 'overdue' }, { id: 'b', match: 'quota' }] };
  const r = scoreBrief('# Concepts brief\n**Settled:** many are overdue\n\n## Options\n## Lens concerns\n### cost and quota\nThe quota is too small', expected);
  assert.deepEqual([r.found, r.missed], [['b'], ['a']]);
  assert.ok(r.problems.includes('no "## Recommended direction"') && r.problems.includes('no lens section: framing'));
  assert.ok(!r.problems.some(p => /observability|cost/.test(p)));
});
