// tests/evals.test.js — the eval scorer and its cases. No live calls.
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import fs from 'node:fs';
import { parseFindings, scoreRun, loadCases, planRuns, checkAccount, summarise, pool } from '../evals/critic.js';

const finding = (title, sev, text, fix = 'x') =>
  `### ${title}\n**Severity:** ${sev}\n**Scope:** s\n**Finding:** ${text}\n**Fix direction:** ${fix}\n`;

test('parseFindings reads findings and ignores the Debrief', () => {
  const f = parseFindings(finding('A', 'Major', 'a') + finding('B', 'Nit', 'b') + '## Debrief — x\n### Not one\n**Severity:** Nit\n');
  assert.deepEqual(f.map(x => [x.title, x.severity]), [['A', 'Major'], ['B', 'Nit']]);
  assert.deepEqual(parseFindings('No findings.'), []);
});

test('scoreRun reports found, missed and unmatched serious findings, and ignores the fix direction', () => {
  const expected = { flaws: [{ id: 'race', match: 'race' }, { id: 'tbd', match: 'TBD' }] };
  const r = scoreRun(expected, parseFindings(
    finding('Race on slot', 'Blocker', 'two at once') + finding('Other', 'Major', 'no owner', 'replace TBD') + finding('Small', 'Nit', 'comma')));
  assert.deepEqual(r, { found: ['race'], missed: ['tbd'], trapped: [], extraSerious: ['Other'] });
});

test('scoreRun reports a serious finding on an accepted trade-off, and lets a nit pass', () => {
  const expected = { flaws: [], traps: [{ id: 'delay', match: '5 minutes' }] };
  const f = severity => [{ title: 'Late', severity, text: '**Finding:** can be 5 minutes late' }];
  assert.deepEqual(scoreRun(expected, f('Major')).trapped, ['delay']);
  assert.deepEqual(scoreRun(expected, f('Nit')).trapped, []);
});

test('every case is well formed, every pattern matches its own description, and two cases are clean', () => {
  const cases = loadCases();
  assert.equal(cases.length, 8);
  assert.equal(cases.filter(c => c.expected.flaws.length === 0).length, 2);
  for (const c of cases) {
    assert.ok(fs.readFileSync(c.prd, 'utf8').startsWith('# '), c.id);
    for (const f of c.expected.flaws) {
      assert.ok(['design', 'structural', 'style'].includes(f.lens), `${c.id}/${f.id}: lens`);
      assert.ok(['Blocker', 'Major', 'Nit'].includes(f.severity), `${c.id}/${f.id}: severity`);
      assert.match(f.what, new RegExp(f.match, 'i'), `${c.id}/${f.id}: pattern misses its own description`);
    }
    for (const t of c.expected.traps || []) assert.match(t.what, new RegExp(t.match, 'i'), `${c.id}/${t.id}: pattern misses its own description`);
  }
});

test('the default plan is 64 runs: 48 separate and 16 merged', () => {
  const runs = planRuns();
  assert.equal(runs.filter(r => r.setup === 'separate').length, 48);
  assert.equal(runs.filter(r => r.setup === 'merged').length, 16);
  assert.throws(() => planRuns({ only: 'nope' }), /unknown case/);
});

test('a live batch refuses a missing or different account', () => {
  const status = () => '{"email":"a@example.com"}';
  assert.throws(() => checkAccount(undefined, status), /required/);
  assert.throws(() => checkAccount('b@example.com', status), /different account/);
  checkAccount('a@example.com', status);
});

test('a run with a missing reviewer is marked incomplete, not scored low', () => {
  const rec = { setup: 'separate', case: 'clinic-waitlist', n: 1, result: '', tokens: 1, cost: 0 };
  assert.equal(summarise([{ ...rec, reviewer: 'review-design' }])[0].incomplete, true);
});

test('pool runs every item within the limit, and starts nothing new after a failure', async () => {
  let live = 0, peak = 0;
  const seen = [];
  const tick = () => new Promise(r => setTimeout(r, 2));
  await pool([1, 2, 3, 4, 5], 2, async n => { peak = Math.max(peak, ++live); await tick(); live--; seen.push(n); });
  assert.deepEqual(seen.sort(), [1, 2, 3, 4, 5]);
  assert.equal(peak, 2);
  const started = [];
  await assert.rejects(pool([1, 2, 3, 4], 1, async n => { started.push(n); if (n === 2) throw new Error('limit'); }), /limit/);
  assert.deepEqual(started, [1, 2]);
});
