# Signal PM Stack

Signal is a Claude Code skills toolkit for product managers, from discovery to ship.

This file is an index. Read a skill's file only when you need it. `skills/registry.json` is the source of truth for tier, inputs, outputs and when to use each skill.

## Entry points and main-session skills

- `signal` (skills/signal/SKILL.md): Single trigger: asks every question once, then runs the PM pipeline and the Engineering Director on their recommended defaults, stopping at the PRD freeze and the PR plan.
- `pm` (skills/pm/SKILL.md): PM Director — routes every request to the minimum set of agents, owns .pm/state.md, runs the four checkpoints.
- `setup` (skills/setup/SKILL.md): Bootstraps a product: creates .pm/state.md, then records the product, users, market and north star as Facts and domain terms as Glossary entries.
- `maintain-context` (skills/maintain-context/SKILL.md): Archives the oldest Facts when they pass the limit, and writes a session handoff so the next session resumes cleanly.
- `resolve` (skills/resolve/SKILL.md): Sorts review findings into CONTEST, ESCALATE, PROPOSE FIX or DECLINE and walks the user through them one question at a time, in the main thread.
- `eng` (skills/eng/SKILL.md): Engineering Director: plans tasks from a frozen PRD, runs build, review, fix, QA and the release gate with separate agents, local commits only.

## Lifecycle skills

- `discovery` (skills/discovery/SKILL.md): Frame stage: inventory, research, then one brainstorm agent, ending in the concepts brief.
- `prioritize` (skills/prioritize/SKILL.md): Buckets discovery tasks into v0/v1/v2 with an explicit cut line and reasoning.
- `prd` (skills/prd/SKILL.md): Drafts the PRD section by section from the concepts brief, then writes acceptance criteria; freezes it once review passes.
- `gtm-check` (skills/gtm-check/SKILL.md): Ship gate — returns SHIP or DO NOT SHIP with the specific unmet condition.
- `ux-review` (skills/ux-review/SKILL.md): Critiques UI across conversion, accessibility, heuristics, and brand from source code or screenshots.

## Agents

- `research` (skills/agents/research/SKILL.md): Facts from outside the building through one of four lenses, using web search.
- `ac-agent` (skills/agents/ac-agent/SKILL.md): Writes testable acceptance criteria for the engineering handoff.
- `red-team` (skills/agents/red-team/SKILL.md): Attacks the design — money-loss paths, fraud vectors, race conditions, partial-failure states, reconciliation holes, regulatory exposure.
- `data-model` (skills/agents/data-model/SKILL.md): Turns a PRD into entities, state machines, invariants, and migration/backfill notes.
- `design-flow` (skills/agents/design-flow/SKILL.md): Builds a mock-data prototype from a frozen PRD by copying real production pages and adding only the change, with screenshots and a differences-vs-production list.
- `tickets` (skills/agents/tickets/SKILL.md): Turns a frozen PRD version into one PRD-style backlog ticket.
- `metrics` (skills/agents/metrics/SKILL.md): Defines success, the events that must fire, and the query that answers whether it worked.
- `ground` (skills/agents/ground/SKILL.md): Checks claims about the existing system against the deployed code, searching every repo and area, and records evidence with the ref and commit.
- `inventory` (skills/agents/inventory/SKILL.md): Scans existing docs, tickets, memory and wiki on a topic and classifies how each relates, before anything new is written.
- `review-zoom-out` (skills/agents/review-zoom-out/SKILL.md): Fresh-context read-only review of simplicity and scope: over-engineering, YAGNI, reinvention, wrong altitude.
- `review-comprehension` (skills/agents/review-comprehension/SKILL.md): Fresh-context read-only review as a newcomer: undefined terms, assumed steps, vague claims.
- `review-critic` (skills/agents/review-critic/SKILL.md): Fresh-context read-only review of design risk, unproven assumptions, required structure and plain writing in one read.
- `review-readiness` (skills/agents/review-readiness/SKILL.md): Fresh-context read-only review of whether an engineer can build from the document with no further design choices.
- `review-codebase` (skills/agents/review-codebase/SKILL.md): Fresh-context read-only check of the document against .pm/evidence.md and read-only git: false statements, missing references, missed reuse.
- `brainstorm` (skills/agents/brainstorm/SKILL.md): Challenges an idea from six angles in one fresh read, seven when code is in scope, before drafting, and writes the concepts brief.
- `review-stage` (skills/review-stage/SKILL.md): Runs one review stage in the main thread when the review mode is direct: dispatches the reviewers in parallel, merges duplicates and writes the stage report.
- `review-synthesizer` (skills/agents/review-synthesizer/SKILL.md): When the review mode is synthesizer, runs the reviewers of one stage in parallel, dedupes, triages Blocker, Major and Nit, writes the stage report and returns only its path.
- `builder` (skills/agents/builder/SKILL.md): Implements exactly one task in its own worktree, tests first when the repo has tests, and commits locally without pushing.
- `task-reviewer` (skills/agents/task-reviewer/SKILL.md): Read-only review of one task's diff against the task, its criteria and the latest main; Blocker, Major, Nit with file and line.
- `backend-review` (skills/agents/backend-review/SKILL.md): Read-only judgement review of a backend diff against the backend checklist items the backend-check script cannot test; Blocker, Major, Nit with checklist item and file and line.
- `qa` (skills/agents/qa/SKILL.md): Runs the repo tests and exercises each acceptance criterion of one reviewed task, reporting pass or fail with commands and output; never edits code.
- `pr-split` (skills/agents/pr-split/SKILL.md): Groups planned tasks into ordered PRs of at most 20 files and 600 changed lines, each a complete step that builds and passes its tests alone.
