// evals/critic.js — compare reviewer set-ups on PRDs with known planted flaws.
//
//   node evals/critic.js plan                              list the runs, call nothing
//   node evals/critic.js run --live --account <email>      dispatch for real (uses your Claude plan)
//   node evals/critic.js score <results dir>               score saved runs again, call nothing
//
// Options for plan and run: --setup separate|merged  --case <id>  --repeat <n, default 2>  --out <dir>
// A run already saved in --out is skipped, so an interrupted batch can be resumed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
export const CASES = path.join(HERE, 'cases');

// Models follow the registry tiers: deep is opus, fast is sonnet.
export const SETUPS = {
  separate: [
    { name: 'review-design', model: 'opus', file: 'skills/agents/review-design/SKILL.md' },
    { name: 'review-structural', model: 'sonnet', file: 'skills/agents/review-structural/SKILL.md' },
    { name: 'review-style', model: 'sonnet', file: 'skills/agents/review-style/SKILL.md' },
  ],
  merged: [
    { name: 'review-critic', model: 'opus', file: 'evals/candidates/review-critic/SKILL.md' },
  ],
};

export function parseFindings(text) {
  const body = String(text || '').split(/^## Debrief/m)[0];
  return body.split(/^### /m).slice(1).map(block => ({
    title: block.split('\n')[0].trim(),
    severity: (block.match(/\*\*Severity:\*\*\s*(Blocker|Major|Nit)/i) || [])[1] || null,
    text: block.trim(),
  })).filter(f => f.severity);
}

// The fix direction is left out: it can name a flaw the finding is not about.
export function scoreRun(expected, findings) {
  const texts = findings.map(f => f.text.split('**Fix direction:**')[0]);
  const hits = expected.flaws.filter(x => texts.some(t => new RegExp(x.match, 'i').test(t))).map(x => x.id);
  const matched = t => expected.flaws.some(x => new RegExp(x.match, 'i').test(t));
  return {
    found: hits,
    missed: expected.flaws.filter(x => !hits.includes(x.id)).map(x => x.id),
    // Not always wrong: a reviewer can find a real flaw nobody planted. Read these by hand.
    extraSerious: findings.filter((f, i) => f.severity.toLowerCase() !== 'nit' && !matched(texts[i])).map(f => f.title),
  };
}

export const loadCases = () => fs.readdirSync(CASES).sort().map(id => ({
  id,
  prd: path.join(CASES, id, 'prd.md'),
  expected: JSON.parse(fs.readFileSync(path.join(CASES, id, 'expected.json'), 'utf8')),
}));

export function planRuns({ setup, only, repeat = 2 } = {}) {
  const setups = setup ? [setup] : Object.keys(SETUPS);
  for (const s of setups) if (!SETUPS[s]) throw new Error(`unknown setup "${s}"`);
  const cases = loadCases().filter(c => !only || c.id === only);
  if (!cases.length) throw new Error(`unknown case "${only}"`);
  return setups.flatMap(s => cases.flatMap(c =>
    Array.from({ length: repeat }, (_, i) => SETUPS[s].map(r => ({ setup: s, case: c.id, n: i + 1, reviewer: r }))).flat()));
}

const fileFor = r => `${r.setup}__${r.case}__${r.n}__${r.reviewer.name}.json`;

export function checkAccount(want, readStatus) {
  if (!want) throw new Error('--account <email> is required, so a batch never runs on the wrong plan');
  const got = JSON.parse(readStatus()).email;
  if (got !== want) throw new Error(`signed in to a different account than --account; nothing was run`);
}

function dispatch(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-eval-'));
  try {
    fs.cpSync(path.join(ROOT, 'skills/standards'), path.join(dir, 'skills/standards'), { recursive: true });
    fs.copyFileSync(path.join(CASES, run.case, 'prd.md'), path.join(dir, 'prd.md'));
    const skill = fs.readFileSync(path.join(ROOT, run.reviewer.file), 'utf8');
    const prompt = `[signal-agent: ${run.reviewer.name}]\n\n${skill}\n\n---\n\nTarget: prd.md (full file)\nStandard: skills/standards/feature-spec.md\n`;
    const res = spawnSync('claude', ['-p', '--model', run.reviewer.model, '--output-format', 'json',
      '--tools', 'Read', '--setting-sources', 'project', '--no-session-persistence'],
    { cwd: dir, input: prompt, encoding: 'utf8', timeout: 10 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 });
    let out;
    try { out = JSON.parse(res.stdout); } catch { throw new Error(`no JSON result: ${(res.stderr || res.error || '').toString().slice(0, 300)}`); }
    if (res.status !== 0 || out.is_error) throw new Error(`claude failed: ${String(out.result).slice(0, 300)}`);
    return out;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export function summarise(records) {
  const byRun = new Map();
  for (const r of records) {
    const k = `${r.setup}|${r.case}|${r.n}`;
    if (!byRun.has(k)) byRun.set(k, []);
    byRun.get(k).push(r);
  }
  const cases = Object.fromEntries(loadCases().map(c => [c.id, c]));
  return [...byRun].sort().flatMap(([k, rs]) => {
    const [setup, id, n] = k.split('|');
    // A run missing one of its reviewers would look like a run that found less.
    const need = SETUPS[setup].map(x => x.name).sort().join();
    if (rs.map(r => r.reviewer).sort().join() !== need) return [{ setup, case: id, n: Number(n), incomplete: true }];
    return [{
      setup, case: id, n: Number(n), planted: cases[id].expected.flaws.length,
      ...scoreRun(cases[id].expected, rs.flatMap(r => parseFindings(r.result))),
      tokens: rs.reduce((a, r) => a + r.tokens, 0), cost: rs.reduce((a, r) => a + r.cost, 0),
    }];
  });
}

function print(rows) {
  for (const r of rows) {
    if (r.incomplete) { console.log(`${r.setup.padEnd(9)} ${r.case} #${r.n}  INCOMPLETE, not scored`); continue; }
    console.log(`${r.setup.padEnd(9)} ${r.case} #${r.n}  found ${r.found.length}/${r.planted}  extra serious ${r.extraSerious.length}  tokens ${r.tokens}`);
    if (r.missed.length) console.log(`            missed: ${r.missed.join(', ')}`);
    for (const t of r.extraSerious) console.log(`            extra:  ${t}`);
  }
  for (const s of Object.keys(SETUPS)) {
    const mine = rows.filter(r => r.setup === s && !r.incomplete);
    if (!mine.length) continue;
    const sum = f => mine.reduce((a, r) => a + f(r), 0);
    console.log(`TOTAL ${s}: found ${sum(r => r.found.length)}/${sum(r => r.planted)}, extra serious ${sum(r => r.extraSerious.length)}, tokens ${sum(r => r.tokens)}, list-price cost $${sum(r => r.cost).toFixed(2)}`);
  }
}

const load = dir => fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

function main(argv) {
  const [cmd, ...rest] = argv;
  const flag = n => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; };
  if (cmd === 'score') { print(summarise(load(rest[0]))); return; }
  if (cmd !== 'plan' && cmd !== 'run') throw new Error('Usage: critic.js plan | run --live --account <email> | score <dir>');
  const repeat = Number(flag('repeat') ?? 2);
  if (!Number.isInteger(repeat) || repeat < 1) throw new Error('--repeat must be a whole number above 0');
  const runs = planRuns({ setup: flag('setup'), only: flag('case'), repeat });
  if (cmd === 'plan' || !rest.includes('--live')) {
    for (const r of runs) console.log(`${r.setup}  ${r.case} #${r.n}  ${r.reviewer.name} (${r.reviewer.model})`);
    console.log(`${runs.length} live runs. Nothing was called.`);
    return;
  }
  checkAccount(flag('account'), () => execFileSync('claude', ['auth', 'status'], { encoding: 'utf8' }));
  const out = path.resolve(flag('out') || path.join(HERE, 'results'));
  fs.mkdirSync(out, { recursive: true });
  for (const [i, r] of runs.entries()) {
    const file = path.join(out, fileFor(r));
    if (fs.existsSync(file)) continue;
    const o = dispatch(r); // a failure stops the batch: saved runs stay, and the next run resumes
    const u = o.usage || {};
    fs.writeFileSync(file, JSON.stringify({
      setup: r.setup, case: r.case, n: r.n, reviewer: r.reviewer.name, result: o.result,
      tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0),
      cost: o.total_cost_usd || 0, models: Object.keys(o.modelUsage || {}),
    }, null, 2));
    console.log(`[${i + 1}/${runs.length}] ${fileFor(r)}`);
  }
  print(summarise(load(out)));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
