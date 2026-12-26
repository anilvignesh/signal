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
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { claude, pool, checkAccount } from './critic.js';
import { readStream } from './stage.js';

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

export function planRuns({ setup, only, repeat = 2 } = {}) {
  if (setup && !SKILL[setup]) throw new Error(`unknown setup "${setup}"`);
  const cases = loadCases().filter(c => !only || c.id === only);
  if (!cases.length) throw new Error(`unknown case "${only}"`);
  return (setup ? [setup] : Object.keys(SKILL)).flatMap(s => cases.flatMap(c => Array.from({ length: repeat }, (_, i) => ({ setup: s, case: c.id, n: i + 1 }))));
}

export function scoreBrief(brief, expected) {
  const text = String(brief || '');
  // Facts copied under Idea or Settled are not concerns.
  const body = text.slice(Math.max(0, text.search(/^## /m)));
  const heads = [...body.matchAll(/^### (.+)$/gm)].map(m => m[1].toLowerCase());
  const lines = body.split('\n');
  const matches = Object.fromEntries(expected.concerns.map(c => [c.id, lines.filter(l => new RegExp(c.match, 'i').test(l)).map(l => l.trim())]));
  const problems = SECTIONS.filter(s => !new RegExp(`^## ${s}`, 'm').test(body)).map(s => `no "## ${s}"`);
  for (const l of LENSES.filter(x => x !== 'observability' || expected.code)) if (!heads.some(h => h.includes(l))) problems.push(`no lens section: ${l}`);
  return { found: expected.concerns.filter(c => matches[c.id].length).map(c => c.id), missed: expected.concerns.filter(c => !matches[c.id].length).map(c => c.id), matches, problems, words: text.split(/\s+/).filter(Boolean).length };
}

const fileFor = r => `${r.setup}__${r.case}__${r.n}.json`;

async function dispatch(run, log) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-brainstorm-'));
  try {
    fs.cpSync(path.join(CASES, run.case, 'pm'), path.join(dir, '.pm'), { recursive: true });
    const started = Date.now();
    const res = await claude(['-p', '--model', 'sonnet', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
      '--setting-sources', 'project', '--permission-mode', 'acceptEdits', '--tools', run.setup === 'lenses' ? 'Agent,Read,Write' : 'Read,Write',
      '--allowedTools', 'Agent', 'Read'], dir, promptFor(run.setup, run.case), 20);
    fs.writeFileSync(log, res.stdout);
    const { agents, result } = readStream(res.stdout);
    if (!result || result.is_error || res.status !== 0) throw new Error(`${fileFor(run)} failed: ${String(result?.result || res.stderr).slice(0, 300)}`);
    const out = path.join(dir, '.pm/concepts_brief.md');
    const usage = Object.values(result.modelUsage || {});
    return {
      ...run, brief: fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '', reply: result.result,
      agents: agents.map(a => ({ name: a.name, model: a.model })), models: Object.keys(result.modelUsage || {}),
      seconds: Math.round((Date.now() - started) / 1000), cost: result.total_cost_usd || 0,
      tokens: usage.reduce((a, u) => a + (u.inputTokens || 0) + (u.outputTokens || 0) + (u.cacheReadInputTokens || 0) + (u.cacheCreationInputTokens || 0), 0),
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function print(recs) {
  const cases = Object.fromEntries(loadCases().map(c => [c.id, c]));
  const rows = recs.map(r => ({ ...r, ...scoreBrief(r.brief, cases[r.case]), planted: cases[r.case].concerns.length }));
  for (const r of rows) {
    console.log(`${r.setup}  ${r.case} #${r.n}  found ${r.found.length}/${r.planted}  ${r.words} words  ${r.agents.length} agents  ${r.tokens} tokens  $${r.cost.toFixed(2)}  ${r.seconds}s`);
    if (r.missed.length) console.log(`        missed: ${r.missed.join(', ')}`);
    for (const p of r.problems) console.log(`        PROBLEM: ${p}`);
  }
  for (const s of Object.keys(SKILL)) {
    const m = rows.filter(r => r.setup === s);
    const sum = f => m.reduce((a, r) => a + f(r), 0);
    if (m.length) console.log(`TOTAL ${s}: ${m.length} runs, found ${sum(r => r.found.length)}/${sum(r => r.planted)}, tokens ${sum(r => r.tokens)}, list-price cost $${sum(r => r.cost).toFixed(2)}, average ${Math.round(sum(r => r.seconds) / m.length)}s`);
  }
}

const load = dir => fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

async function main([cmd, ...rest]) {
  const flag = n => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; };
  if (cmd === 'score') { print(load(rest[0])); return; }
  if (cmd !== 'plan' && cmd !== 'run') throw new Error('Usage: brainstorm.js plan | run --live --account <email> | score <dir>');
  const [repeat, jobs] = [Number(flag('repeat') ?? 2), Number(flag('jobs') ?? 2)];
  for (const n of [repeat, jobs]) if (!Number.isInteger(n) || n < 1) throw new Error('--repeat and --jobs must be whole numbers above 0');
  const runs = planRuns({ setup: flag('setup'), only: flag('case'), repeat });
  if (cmd === 'plan' || !rest.includes('--live')) {
    for (const r of runs) console.log(`${r.setup}  ${r.case} #${r.n}`);
    console.log(`${runs.length} live runs. Nothing was called.`);
    return;
  }
  checkAccount(flag('account'), () => execFileSync('claude', ['auth', 'status'], { encoding: 'utf8' }));
  const out = path.resolve(flag('out') || path.join(HERE, 'results/brainstorm'));
  fs.mkdirSync(out, { recursive: true });
  const todo = runs.filter(r => !fs.existsSync(path.join(out, fileFor(r))));
  let done = 0;
  await pool(todo, jobs, async r => {
    const file = path.join(out, fileFor(r));
    fs.writeFileSync(file, JSON.stringify(await dispatch(r, `${file}l`), null, 2));
    console.log(`[${++done}/${todo.length}] ${fileFor(r)}`);
  });
  print(load(out));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
