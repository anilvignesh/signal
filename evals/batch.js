// evals/batch.js — shared by the evals that write one file: run a prompt in a fresh folder, save the result, resume a batch.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { claude, pool, checkAccount } from './critic.js';
import { readStream } from './stage.js';

export const fileFor = r => `${r.setup}__${r.case}__${r.n}.json`;

export function planRuns(setups, cases, { setup, only, repeat = 2 } = {}) {
  if (setup && !setups.includes(setup)) throw new Error(`unknown setup "${setup}"`);
  const mine = cases.filter(c => !only || c.id === only);
  if (!mine.length) throw new Error(`unknown case "${only}"`);
  return (setup ? [setup] : setups).flatMap(s => mine.flatMap(c => Array.from({ length: repeat }, (_, i) => ({ setup: s, case: c.id, n: i + 1 }))));
}

// spec: { prepare(dir, run), prompt(run), model, tools: [..], output: 'path in the folder' }
async function dispatch(spec, run, log) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-eval-'));
  try {
    spec.prepare(dir, run);
    const started = Date.now();
    const res = await claude(['-p', '--model', spec.model, '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
      '--setting-sources', 'project', '--permission-mode', 'acceptEdits', '--tools', spec.tools(run).join(','),
      '--allowedTools', 'Agent', 'Read'], dir, spec.prompt(run), 20);
    fs.writeFileSync(log, res.stdout);
    const { agents, result } = readStream(res.stdout);
    if (!result || result.is_error || res.status !== 0) throw new Error(`${fileFor(run)} failed: ${String(result?.result || res.stderr).slice(0, 300)}`);
    const out = path.join(dir, spec.output);
    const usage = Object.values(result.modelUsage || {});
    return {
      ...run, text: fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '', reply: result.result,
      agents: agents.map(a => ({ name: a.name, model: a.model })),
      models: Object.fromEntries(Object.entries(result.modelUsage || {}).map(([m, u]) => [m, u.costUSD])),
      seconds: Math.round((Date.now() - started) / 1000), cost: result.total_cost_usd || 0,
      tokens: usage.reduce((a, u) => a + (u.inputTokens || 0) + (u.outputTokens || 0) + (u.cacheReadInputTokens || 0) + (u.cacheCreationInputTokens || 0), 0),
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const load = dir => fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

// score(record) returns { found, missed, planted, problems }.
function print(setups, recs, score) {
  const rows = recs.map(r => ({ ...r, ...score(r) }));
  for (const r of rows) {
    console.log(`${r.setup}  ${r.case} #${r.n}  found ${r.found.length}/${r.planted}  ${r.agents.length} agents  ${r.tokens} tokens  $${r.cost.toFixed(2)}  ${r.seconds}s`);
    if (r.missed.length) console.log(`        missed: ${r.missed.join(', ')}`);
    for (const p of r.problems) console.log(`        PROBLEM: ${p}`);
  }
  for (const s of setups) {
    const m = rows.filter(r => r.setup === s);
    const sum = f => m.reduce((a, r) => a + f(r), 0);
    if (m.length) console.log(`TOTAL ${s}: ${m.length} runs, found ${sum(r => r.found.length)}/${sum(r => r.planted)}, tokens ${sum(r => r.tokens)}, list-price cost $${sum(r => r.cost).toFixed(2)}, average ${Math.round(sum(r => r.seconds) / m.length)}s`);
  }
}

export async function main([cmd, ...rest], { name, setups, cases, spec, score, results }) {
  const flag = n => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; };
  if (cmd === 'score') { print(setups, load(rest[0]), score); return; }
  if (cmd !== 'plan' && cmd !== 'run') throw new Error(`Usage: ${name} plan | run --live --account <email> | score <dir>`);
  const [repeat, jobs] = [Number(flag('repeat') ?? 2), Number(flag('jobs') ?? 2)];
  for (const n of [repeat, jobs]) if (!Number.isInteger(n) || n < 1) throw new Error('--repeat and --jobs must be whole numbers above 0');
  const runs = planRuns(setups, cases, { setup: flag('setup'), only: flag('case'), repeat });
  if (cmd === 'plan' || !rest.includes('--live')) {
    for (const r of runs) console.log(`${r.setup}  ${r.case} #${r.n}`);
    console.log(`${runs.length} live runs. Nothing was called.`);
    return;
  }
  checkAccount(flag('account'), () => execFileSync('claude', ['auth', 'status'], { encoding: 'utf8' }));
  const out = path.resolve(flag('out') || results);
  fs.mkdirSync(out, { recursive: true });
  const todo = runs.filter(r => !fs.existsSync(path.join(out, fileFor(r))));
  let done = 0;
  await pool(todo, jobs, async r => {
    const file = path.join(out, fileFor(r));
    fs.writeFileSync(file, JSON.stringify(await dispatch(spec, r, `${file}l`), null, 2));
    console.log(`[${++done}/${todo.length}] ${fileFor(r)}`);
  });
  print(setups, load(out), score);
}
