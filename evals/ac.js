// evals/ac.js — compare two ways to write acceptance criteria, both from a Director that already knows the PRD.
//   agent: the Director dispatches ac-agent
//   main:  the Director follows the same instructions itself
//
//   node evals/ac.js plan                            list the runs, call nothing
//   node evals/ac.js run --live --account <email>    dispatch for real (uses your Claude plan)
//   node evals/ac.js score <results dir>             score saved runs again, call nothing
//
// Options for plan and run: --setup agent|main  --case <id>  --repeat <n, default 2>  --jobs <n, default 2>  --out <dir>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { main, planRuns as plan } from './batch.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
export const CASES = path.join(HERE, 'ac-cases');
const SKILL = 'skills/agents/ac-agent/SKILL.md';
const OUTPUT = '.pm/prd-draft/acceptance-criteria.md';
const COMMON = 'You are the PM Director. You drafted .pm/prd-draft/prd.md with the user. The facts and decisions the user settled with you are in .pm/briefing.md. Read both files first.';
export const SETUPS = {
  agent: `${COMMON}\nThen dispatch ac-agent as one subagent, model sonnet. Its prompt is the line "[signal-agent: ac-agent]", then the full text of ${SKILL}, then the full text of .pm/briefing.md, then: PRD path .pm/prd-draft/prd.md, version v0, output path ${OUTPUT}. When it returns, reply with its Debrief block. Do not edit its file.`,
  main: `${COMMON}\nThen follow ${SKILL} yourself, in this session, with PRD path .pm/prd-draft/prd.md, version v0 and output path ${OUTPUT}. Reply with the Debrief block.`,
};

export const loadCases = () => fs.readdirSync(CASES).sort().map(id => ({ id, ...JSON.parse(fs.readFileSync(path.join(CASES, id, 'expected.json'), 'utf8')) }));
export const planRuns = opts => plan(Object.keys(SETUPS), loadCases(), opts);

// One entry per scenario, with the story and the group it stands under.
export function parseCriteria(text) {
  return String(text || '').split(/^#{2,3} (?=\W*Story\b)/m).slice(1).map(s => ({
    title: s.split('\n')[0].trim(),
    scenarios: s.split(/^\s*Scenario(?: Outline)?:/m).slice(1).map((body, i, all) => {
      const before = s.split(/^\s*Scenario(?: Outline)?:/m).slice(0, i + 1).join('\n');
      const group = [...before.matchAll(/\*\*(Happy path|Edge cases?|Failure states?)/gi)].pop();
      return { group: group ? group[1].toLowerCase().slice(0, 4) : null, text: body.split(/^```/m)[0].trim() };
    }),
  }));
}

export function scoreCriteria(text, expected) {
  const stories = parseCriteria(text);
  const flat = stories.flatMap(s => s.scenarios.map(x => x.text.replace(/\s+/g, ' ')));
  const matches = Object.fromEntries(expected.behaviours.map(b => [b.id, flat.filter(t => b.all.every(re => new RegExp(re, 'i').test(t)))]));
  const problems = [];
  if (stories.length !== expected.stories) problems.push(`${stories.length} stories, want ${expected.stories}`);
  for (const s of stories) {
    for (const [g, min] of [['happ', 1], ['edge', 2], ['fail', 1]]) {
      const n = s.scenarios.filter(x => x.group === g).length;
      if (n < min) problems.push(`${s.title}: ${n} "${g}" scenarios, want ${min}`);
    }
  }
  const has = b => matches[b.id].length > 0;
  return { found: expected.behaviours.filter(has).map(b => b.id), missed: expected.behaviours.filter(b => !has(b)).map(b => b.id), matches, problems, planted: expected.behaviours.length, scenarios: flat.length };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cases = Object.fromEntries(loadCases().map(c => [c.id, c]));
  main(process.argv.slice(2), {
    name: 'ac.js', setups: Object.keys(SETUPS), cases: loadCases(), results: path.join(HERE, 'results/ac'),
    score: r => scoreCriteria(r.text, cases[r.case]),
    spec: {
      model: 'opus', output: OUTPUT, prompt: r => SETUPS[r.setup],
      tools: r => (r.setup === 'agent' ? ['Agent', 'Read', 'Write', 'Edit'] : ['Read', 'Write', 'Edit']),
      prepare: (dir, r) => {
        for (const [from, to] of [[path.join(CASES, r.case, 'prd.md'), '.pm/prd-draft/prd.md'], [path.join(CASES, r.case, 'briefing.md'), '.pm/briefing.md'], [path.join(ROOT, SKILL), SKILL]]) {
          fs.mkdirSync(path.dirname(path.join(dir, to)), { recursive: true });
          fs.copyFileSync(from, path.join(dir, to));
        }
      },
    },
  }).catch(e => { console.error(e.message); process.exit(1); });
}
