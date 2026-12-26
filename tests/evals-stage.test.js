// tests/evals-stage.test.js — the stage eval's fixture, report parser and scorer. No live calls.
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildFixture, parseReport, readStream, scoreStage, loadCases, planRuns } from '../evals/stage.js';

const REPORT = `# Review report — critic

**Counts:** 1 Blocker, 1 Major, 0 Nit

## Blockers
### Race
**Finding:** two at
once
**Fix direction:** lock

## Majors
### Old
**Finding:** b

## Nits
None.

## Incomplete
none
`;

test('parseReport reads each group and accepts a matching Counts line', () => {
  const r = parseReport(REPORT);
  assert.deepEqual(r.findings.map(f => [f.title, f.severity]), [['Race', 'Blocker'], ['Old', 'Major']]);
  assert.deepEqual(r.problems, []);
});

test('parseReport flags a wrong count and a missing section', () => {
  assert.match(parseReport(REPORT.replace('1 Major', '3 Major')).problems[0], /Counts say 1\/3\/0, headings are 1\/1\/0/);
  assert.ok(parseReport('').problems.length >= 4);
});

test('readStream finds nested reviewers and their last text; scoreStage flags a reviewer that never ran', () => {
  const line = o => JSON.stringify(o);
  const use = (id, name, parent) => line({ type: 'assistant', parent_tool_use_id: parent, message: { content: [{ type: 'tool_use', id, name: 'Agent', input: { prompt: `[signal-agent: ${name}]`, model: 'opus' } }] } });
  const raw = [use('a', 'review-synthesizer', null), use('b', 'review-critic', 'a'),
    line({ type: 'assistant', parent_tool_use_id: 'b', message: { content: [{ type: 'text', text: '### Race\n**Severity:** Blocker\n**Finding:** x' }] } }),
    line({ type: 'result', result: 'ok' })].join('\n');
  const { agents, result } = readStream(raw);
  assert.deepEqual(agents.map(a => [a.name, a.nested]), [['review-synthesizer', false], ['review-critic', true]]);
  assert.equal(result.result, 'ok');
  const s = scoreStage({ report: REPORT, agents }, [{ id: 'race', match: 'two at once' }, { id: 'x', match: 'lock' }]);
  assert.deepEqual([s.found, s.missed, s.returned, s.reported], [['race'], ['x'], '1/0/0', '1/1/0']);
  assert.deepEqual(s.problems, ['reviewers dispatched: review-critic']);
});

test('readStream reads an answer handed back indented, as a tool result or a message naming the call', () => {
  const use = { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'tool_use', id: 'b', name: 'Agent', input: { prompt: '[signal-agent: review-critic]' } }] } };
  const body = 'Report follows:\n  ### Race\n  **Severity:** Blocker\n  **Finding:** x';
  for (const content of [[{ type: 'tool_result', tool_use_id: 'b', content: [{ type: 'text', text: body }] }], `call b\n${body}`]) {
    const raw = [use, { type: 'user', parent_tool_use_id: null, message: { content } }].map(o => JSON.stringify(o)).join('\n');
    assert.match(readStream(raw).agents[0].output, /^### Race$/m);
  }
});

test('stage cases are well formed and the fixture has the code, evidence and refs', () => {
  assert.equal(planRuns().length, 8);
  for (const c of loadCases()) {
    for (const f of c.flaws) {
      assert.ok(['critic', 'codebase'].includes(f.lens));
      assert.match(f.what, new RegExp(f.match, 'i'), `${c.id}/${f.id}: pattern misses its own description`);
    }
    for (const setup of ['synthesizer', 'direct']) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-fixture-'));
      const sha = buildFixture(dir, c.id, setup);
      const ev = fs.readFileSync(path.join(dir, '.pm/evidence.md'), 'utf8');
      assert.ok(ev.includes(`main@${sha}`) && !ev.includes('{{'));
      assert.ok(fs.existsSync(path.join(dir, setup === 'direct' ? 'skills/review-stage/SKILL.md' : 'skills/agents/review-synthesizer/SKILL.md')));
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});
