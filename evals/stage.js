// evals/stage.js — run a whole critic stage two ways and compare the reports.
//   synthesizer: the main session dispatches review-synthesizer, which dispatches the reviewers
//   direct:      the main session dispatches the reviewers and writes the report itself
//
//   node evals/stage.js plan                            list the runs, call nothing
//   node evals/stage.js run --live --account <email>    dispatch for real (uses your Claude plan)
//   node evals/stage.js score <results dir>             score saved runs again, call nothing
//
// Options for plan and run: --setup synthesizer|direct  --case <id>  --repeat <n, default 2>  --jobs <n, default 4>  --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { claude, pool, checkAccount, parseFindings } from './critic.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
export const CASES = path.join(HERE, 'stage-cases');
const TARGET = '.pm/prd-draft/prd.md';
const DIRECT = [path.join(ROOT, 'skills/review-stage/SKILL.md'), path.join(HERE, 'candidates/review-stage/SKILL.md')];

const COMMON = `You are the PM Director. The PRD draft is ${TARGET}. Run the \`critic\` review stage on it (full file) and nothing else: no resolve, no state scripts, no edits to the PRD.`;
export const SETUPS = {
  synthesizer: `${COMMON}\nDispatch review-synthesizer as one subagent, model sonnet. Its prompt is the line "[signal-agent: review-synthesizer]", then the full text of skills/agents/review-synthesizer/SKILL.md, then: stage=critic, target=${TARGET} (full file). When it returns, read the report it names and reply with its Counts line.`,
  direct: `${COMMON}\nFollow skills/review-stage/SKILL.md yourself, with stage=critic and target=${TARGET}. When the report is written, reply with its Counts line.`,
};

const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@example.com', '-C', dir, ...a], { encoding: 'utf8' }).trim();

// A small product repo with the case's code on main, plus the .pm files a real run would have by this stage.
export function buildFixture(dir, id, setup) {
  const src = path.join(CASES, id);
  fs.cpSync(path.join(src, 'repo'), dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'app');
  const sha = git(dir, 'rev-parse', '--short', 'HEAD');
  fs.cpSync(path.join(ROOT, 'skills'), path.join(dir, 'skills'), { recursive: true });
  if (setup === 'synthesizer') {
    fs.mkdirSync(path.join(dir, 'skills/agents/review-synthesizer'), { recursive: true });
    fs.copyFileSync(path.join(HERE, 'baseline/review-synthesizer/SKILL.md'), path.join(dir, 'skills/agents/review-synthesizer/SKILL.md'));
  } else {
    fs.mkdirSync(path.join(dir, 'skills/review-stage'), { recursive: true });
    fs.copyFileSync(DIRECT.find(f => fs.existsSync(f)), path.join(dir, 'skills/review-stage/SKILL.md'));
  }
  fs.mkdirSync(path.join(dir, '.pm/prd-draft'), { recursive: true });
  fs.copyFileSync(path.join(src, 'prd.md'), path.join(dir, TARGET));
  fs.writeFileSync(path.join(dir, '.pm/evidence.md'), fs.readFileSync(path.join(src, 'evidence.md'), 'utf8').replaceAll('{{SHA}}', sha));
  fs.writeFileSync(path.join(dir, '.pm/refs.json'), JSON.stringify({ deployed_ref: 'main', pinned_commit: sha, other_refs: [], open_changes: [], repos: ['.'], search_areas: ['app'] }, null, 2));
  return sha;
}

// Findings in a stage report, plus every way the report breaks the layout review-gate and resolve depend on.
export function parseReport(text) {
  const problems = [];
  const groups = {};
  for (const [sev, head] of [['Blocker', 'Blockers'], ['Major', 'Majors'], ['Nit', 'Nits']]) {
    const m = String(text || '').match(new RegExp(`^## ${head}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
    if (!m) problems.push(`no "## ${head}" section`);
    groups[sev] = (m ? m[1] : '').split(/^### /m).slice(1).map(b => ({ title: b.split('\n')[0].trim(), severity: sev, text: b.trim() }));
  }
  const counts = String(text || '').match(/\*\*Counts:\*\*\s*(\d+) Blockers?, (\d+) Majors?, (\d+) Nits?/);
  const got = Object.values(groups).map(g => g.length);
  if (!counts) problems.push('no Counts line');
  else if (counts.slice(1).map(Number).join() !== got.join()) problems.push(`Counts say ${counts.slice(1).join('/')}, headings are ${got.join('/')}`);
  return { findings: Object.values(groups).flat(), problems };
}

// What was dispatched and what each reviewer returned, from the event stream.
export function readStream(raw) {
  const events = raw.split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
  const agents = [];
  for (const e of events) {
    for (const b of (Array.isArray(e.message?.content) ? e.message.content : [])) {
      if (b.type !== 'tool_use' || !['Agent', 'Task'].includes(b.name)) continue;
      agents.push({ id: b.id, name: (String(b.input.prompt).match(/\[signal-agent: ([\w-]+)\]/) || [])[1] || '?', model: b.input.model || null, nested: Boolean(e.parent_tool_use_id) });
    }
  }
  // A reviewer's answer is its own last text, or a hand-back message: a tool result, or a user message naming its call.
  // Hand-backs indent the whole answer by two spaces.
  const texts = c => (typeof c === 'string' ? [c] : (c || []).flatMap(b => b.type === 'text' ? [b.text] : []));
  const lastText = id => events.flatMap(e => {
    if (e.type === 'assistant' && e.parent_tool_use_id === id) return texts(e.message?.content);
    if (e.type !== 'user' || e.parent_tool_use_id === id) return [];
    const c = e.message?.content;
    const results = (Array.isArray(c) ? c : []).filter(b => b.type === 'tool_result' && b.tool_use_id === id).flatMap(b => texts(b.content));
    return results.concat(texts(c).filter(t => t.includes(id)));
  }).map(t => t.replace(/^ {2}/gm, '')).filter(t => /^### /m.test(t)).pop() || '';
  return { agents: agents.map(a => ({ ...a, output: lastText(a.id) })), result: events.filter(e => e.type === 'result').pop() || null };
}

export const loadCases = () => fs.readdirSync(CASES).sort().map(id => ({ id, flaws: JSON.parse(fs.readFileSync(path.join(CASES, id, 'expected.json'), 'utf8')).flaws }));

export function planRuns({ setup, only, repeat = 2 } = {}) {
  if (setup && !SETUPS[setup]) throw new Error(`unknown setup "${setup}"`);
  const cases = loadCases().filter(c => !only || c.id === only);
  if (!cases.length) throw new Error(`unknown case "${only}"`);
  return (setup ? [setup] : Object.keys(SETUPS)).flatMap(s => cases.flatMap(c => Array.from({ length: repeat }, (_, i) => ({ setup: s, case: c.id, n: i + 1 }))));
}

const REVIEWERS = ['review-codebase', 'review-critic'];
export function scoreStage(rec, flaws) {
  const { findings, problems } = parseReport(rec.report);
  const hit = f => findings.filter(x => new RegExp(f.match, 'i').test(x.text.split('**Fix direction:**')[0].replace(/\s+/g, ' ')));
  const ran = rec.agents.map(a => a.name).filter(n => n.startsWith('review-') && n !== 'review-synthesizer').sort();
  if (ran.join() !== REVIEWERS.join()) problems.push(`reviewers dispatched: ${ran.join(', ') || 'none'}`);
  const raw = rec.agents.filter(a => REVIEWERS.includes(a.name)).flatMap(a => parseFindings(a.output));
  const n = (l, s) => l.filter(f => f.severity.toLowerCase() === s).length;
  const tally = l => ['blocker', 'major', 'nit'].map(s => n(l, s)).join('/');
  return {
    found: flaws.filter(f => hit(f).length).map(f => f.id), missed: flaws.filter(f => !hit(f).length).map(f => f.id),
    matches: Object.fromEntries(flaws.map(f => [f.id, hit(f).map(x => x.title)])),
    problems, returned: tally(raw), reported: tally(findings),
  };
}

const fileFor = r => `${r.setup}__${r.case}__${r.n}.json`;

async function dispatch(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-stage-'));
  try {
    buildFixture(dir, run.case, run.setup);
    const started = Date.now();
    const res = await claude(['-p', '--model', 'opus', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
      '--setting-sources', 'project', '--permission-mode', 'acceptEdits', '--tools', 'Agent,Read,Write,Bash',
      '--allowedTools', 'Agent', 'Read', 'Bash(git show:*)', 'Bash(git grep:*)', 'Bash(git ls-tree:*)', 'Bash(git log:*)', 'Bash(mkdir -p .pm/review)'],
    dir, SETUPS[run.setup], 20);
    const { agents, result } = readStream(res.stdout);
    if (!result || result.is_error || res.status !== 0) throw new Error(`${fileFor(run)} failed: ${String(result?.result || res.stderr).slice(0, 300)}`);
    const report = path.join(dir, '.pm/review/critic.md');
    const usage = Object.values(result.modelUsage || {});
    // The full event log: how a reviewer's answer is reported depends on the CLI version, so keep it to read again.
    if (run.log) fs.writeFileSync(run.log, res.stdout);
    delete run.log;
    return {
      ...run, agents, reply: result.result, report: fs.existsSync(report) ? fs.readFileSync(report, 'utf8') : '',
      denied: (result.permission_denials || []).map(d => `${d.tool_name}: ${JSON.stringify(d.tool_input).slice(0, 160)}`),
      prdChanged: fs.readFileSync(path.join(dir, TARGET), 'utf8') !== fs.readFileSync(path.join(CASES, run.case, 'prd.md'), 'utf8'),
      seconds: Math.round((Date.now() - started) / 1000), cost: result.total_cost_usd || 0,
      tokens: usage.reduce((a, u) => a + (u.inputTokens || 0) + (u.outputTokens || 0) + (u.cacheReadInputTokens || 0) + (u.cacheCreationInputTokens || 0), 0),
      models: Object.fromEntries(Object.entries(result.modelUsage || {}).map(([m, u]) => [m, u.outputTokens])),
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Read the answers again from the saved event log when there is one.
const load = dir => fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => {
  const rec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const log = path.join(dir, f.replace(/json$/, 'jsonl'));
  return fs.existsSync(log) ? { ...rec, agents: readStream(fs.readFileSync(log, 'utf8')).agents } : rec;
});

function print(recs) {
  const flaws = Object.fromEntries(loadCases().map(c => [c.id, c.flaws]));
  const rows = recs.map(r => ({ ...r, ...scoreStage(r, flaws[r.case]), planted: flaws[r.case].length }));
  for (const r of rows) {
    console.log(`${r.setup.padEnd(11)} ${r.case} #${r.n}  found ${r.found.length}/${r.planted}  returned ${r.returned}  reported ${r.reported} (Blocker/Major/Nit)  ${r.tokens} tokens  $${r.cost.toFixed(2)}  ${r.seconds}s`);
    if (r.missed.length) console.log(`              missed: ${r.missed.join(', ')}`);
    for (const p of r.problems) console.log(`              PROBLEM: ${p}`);
    if (r.prdChanged) console.log('              PROBLEM: the PRD was edited');
    for (const d of r.denied) console.log(`              denied: ${d}`);
  }
  for (const s of Object.keys(SETUPS)) {
    const m = rows.filter(r => r.setup === s);
    const sum = f => m.reduce((a, r) => a + f(r), 0);
    if (m.length) console.log(`TOTAL ${s}: ${m.length} runs, found ${sum(r => r.found.length)}/${sum(r => r.planted)}, tokens ${sum(r => r.tokens)}, list-price cost $${sum(r => r.cost).toFixed(2)}, average ${Math.round(sum(r => r.seconds) / m.length)}s`);
  }
}

async function main([cmd, ...rest]) {
  const flag = n => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; };
  if (cmd === 'score') { print(load(rest[0])); return; }
  if (cmd !== 'plan' && cmd !== 'run') throw new Error('Usage: stage.js plan | run --live --account <email> | score <dir>');
  const [repeat, jobs] = [Number(flag('repeat') ?? 2), Number(flag('jobs') ?? 4)];
  for (const n of [repeat, jobs]) if (!Number.isInteger(n) || n < 1) throw new Error('--repeat and --jobs must be whole numbers above 0');
  const runs = planRuns({ setup: flag('setup'), only: flag('case'), repeat });
  if (cmd === 'plan' || !rest.includes('--live')) {
    for (const r of runs) console.log(`${r.setup}  ${r.case} #${r.n}`);
    console.log(`${runs.length} live stage runs. Nothing was called.`);
    return;
  }
  checkAccount(flag('account'), () => execFileSync('claude', ['auth', 'status'], { encoding: 'utf8' }));
  const out = path.resolve(flag('out') || path.join(HERE, 'results/stage'));
  fs.mkdirSync(out, { recursive: true });
  const todo = runs.filter(r => !fs.existsSync(path.join(out, fileFor(r))));
  let done = 0;
  await pool(todo, jobs, async r => {
    fs.writeFileSync(path.join(out, fileFor(r)), JSON.stringify(await dispatch({ ...r, log: path.join(out, fileFor(r).replace('.json', '.jsonl')) }), null, 2));
    console.log(`[${++done}/${todo.length}] ${fileFor(r)}`);
  });
  print(load(out));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
