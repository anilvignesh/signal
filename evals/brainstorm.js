// evals/brainstorm.js — compare two ways to brainstorm an idea.
//   lenses: the retired set-up, review-synthesizer in brainstorm mode, with one agent per lens
//   merged: one agent that takes the lenses in turn
//
//   node evals/brainstorm.js plan                            list the runs, call nothing
//   node evals/brainstorm.js run --live --account <email>    dispatch for real (uses your Claude plan)
//   node evals/brainstorm.js score <results dir>             score saved runs again, call nothing
//
// Options for plan and run: --setup lenses|merged  --case <id>  --repeat <n, default 2>  --jobs <n, default 2>  --out <dir>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { main, planRuns as plan } from './batch.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
export const CASES = path.join(HERE, 'brainstorm-cases');
export const LENSES = ['contrarian', 'ergonomics', 'cost', 'debt', 'framing', 'migration', 'observability'];
const SECTIONS = ['Options', 'Lens concerns', 'Recommended direction', 'Open questions for the user', 'Cut candidates'];
const SKILL = {
  lenses: 'evals/baseline/review-synthesizer/SKILL.md',
  merged: 'skills/agents/brainstorm/SKILL.md',
};

export const loadCases = () => fs.readdirSync(CASES).sort().map(id => ({ id, ...JSON.parse(fs.readFileSync(path.join(CASES, id, 'expected.json'), 'utf8')) }));

export function promptFor(setup, id) {
  const files = ['.pm/existing.md', ...fs.readdirSync(path.join(CASES, id, 'pm/research')).sort().map(f => `.pm/research/${f}`)];
  return `${fs.readFileSync(path.join(ROOT, SKILL[setup]), 'utf8')}\n\n---\n${setup === 'lenses' ? 'stage=brainstorm\n' : ''}Idea: ${fs.readFileSync(path.join(CASES, id, 'idea.md'), 'utf8').trim()}\nFiles: ${files.join(', ')}\nOutput: .pm/concepts_brief.md\n`;
}

export const planRuns = opts => plan(Object.keys(SKILL), loadCases(), opts);

export function scoreBrief(brief, expected) {
  const text = String(brief || '');
  // Facts copied under Idea or Settled are not concerns.
  const body = text.slice(Math.max(0, text.search(/^## /m)));
  const heads = [...body.matchAll(/^### (.+)$/gm)].map(m => m[1].toLowerCase());
  const lines = body.split('\n');
  const matches = Object.fromEntries(expected.concerns.map(c => [c.id, lines.filter(l => new RegExp(c.match, 'i').test(l)).map(l => l.trim())]));
  const problems = SECTIONS.filter(s => !new RegExp(`^## ${s}`, 'm').test(body)).map(s => `no "## ${s}"`);
  for (const l of LENSES.filter(x => x !== 'observability' || expected.code)) if (!heads.some(h => h.includes(l))) problems.push(`no lens section: ${l}`);
  return { found: expected.concerns.filter(c => matches[c.id].length).map(c => c.id), missed: expected.concerns.filter(c => !matches[c.id].length).map(c => c.id), matches, problems, planted: expected.concerns.length, words: text.split(/\s+/).filter(Boolean).length };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cases = Object.fromEntries(loadCases().map(c => [c.id, c]));
  main(process.argv.slice(2), {
    name: 'brainstorm.js', setups: Object.keys(SKILL), cases: loadCases(), results: path.join(HERE, 'results/brainstorm'),
    score: r => scoreBrief(r.text ?? r.brief, cases[r.case]),
    spec: {
      model: 'sonnet', output: '.pm/concepts_brief.md', prompt: r => promptFor(r.setup, r.case),
      tools: r => (r.setup === 'lenses' ? ['Agent', 'Read', 'Write'] : ['Read', 'Write']),
      prepare: (dir, r) => fs.cpSync(path.join(CASES, r.case, 'pm'), path.join(dir, '.pm'), { recursive: true }),
    },
  }).catch(e => { console.error(e.message); process.exit(1); });
}
