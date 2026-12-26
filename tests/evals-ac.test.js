// tests/evals-ac.test.js — the acceptance-criteria eval's cases, parser and scorer. No live calls.
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { CASES, loadCases, planRuns, parseCriteria, scoreCriteria } from '../evals/ac.js';

const DOC = `# Acceptance Criteria

### Story: Rent

**Happy path**

\`\`\`gherkin
Scenario: Rents
Given a free locker
\`\`\`

**Edge cases**

\`\`\`gherkin
Scenario: Late
Given it is 19:30
Then it ends at 21:00

Scenario: Twice
Given one locker
\`\`\`

- N/A — no login

**Failure states**

\`\`\`gherkin
Scenario: Card fails
Then nothing opens
\`\`\`
`;

test('parseCriteria puts each scenario under its story and group', () => {
  const [s, ...rest] = parseCriteria(DOC);
  assert.equal(rest.length, 0);
  assert.deepEqual(s.scenarios.map(x => x.group), ['happ', 'edge', 'edge', 'fail']);
  assert.ok(!s.scenarios[2].text.includes('N/A'));
});

test('scoreCriteria needs every pattern in one scenario, and reports thin or missing stories', () => {
  const b = (id, ...all) => ({ id, all });
  const r = scoreCriteria(DOC, { stories: 1, behaviours: [b('closing', '19:30', '21:00'), b('split', '19:30', 'nothing opens')] });
  assert.deepEqual([r.found, r.missed, r.problems], [['closing'], ['split'], []]);
  const thin = scoreCriteria(DOC.replace('Scenario: Twice', 'And'), { stories: 2, behaviours: [] });
  assert.equal(thin.problems.length, 2);
});

test('acceptance-criteria cases are well formed', () => {
  assert.equal(planRuns().length, 12);
  for (const c of loadCases()) {
    assert.equal((fs.readFileSync(path.join(CASES, c.id, 'prd.md'), 'utf8').match(/^\d\. \*\*/gm) || []).length, c.stories);
    assert.ok(fs.existsSync(path.join(CASES, c.id, 'briefing.md')));
    for (const b of c.behaviours) for (const re of b.all) assert.match(b.what, new RegExp(re, 'i'), `${c.id}/${b.id}: pattern misses its own description`);
  }
});
