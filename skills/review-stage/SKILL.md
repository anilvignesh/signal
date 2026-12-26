---
name: review-stage
description: Runs one review stage in the main thread. Dispatches the stage's fresh-context reviewers in parallel, merges duplicate findings and writes .pm/review/<stage>.md. Use for the stages zoom-out, comprehension, critic and readiness, and for the re-audit in resolve.
argument-hint: "<stage> <target path>"
---

# Review Stage

Run in the main thread, when the review mode is `direct`. You dispatch the reviewers and write their findings down. You do not review, and you do not answer findings here. That is the job of `skills/resolve/SKILL.md`.

You may have written the document. That is a bias: a finding you disagree with goes into the report unchanged.

## Stages

| stage | reviewers | standard | needs `.pm/evidence.md` |
| --- | --- | --- | --- |
| zoom-out | review-zoom-out | skills/standards/zoom-out.md | no |
| comprehension | review-comprehension | none | no |
| critic | review-critic, review-codebase | skills/standards/feature-spec.md | yes |
| readiness | review-readiness, review-codebase | skills/standards/implementation-readiness.md | yes |

## Process

1. Check the target exists. If the stage needs `.pm/evidence.md` and it is missing, dispatch `ground` first.
2. Dispatch every reviewer of the stage in one message, so they run in parallel. Do not copy a reviewer's instructions into its prompt; the reviewer reads them itself. Use the prompt below and add nothing: no conversation, no reasoning, no other reviewer's output. Set the model from the reviewer's tier in `skills/registry.json`, unless the user passed `--model`.
   ```
   [signal-agent: <name>]
   Read <root>/skills/agents/<name>/SKILL.md first and follow it exactly.
   Target: <target path> (<line range, or "full file">)
   Standard: <root>/<standard path, or "none">
   ```

   `<root>` is `~/.signal/root`, written as a full path, unless you are told another one.
3. Wait for every reviewer. If one returns "review incomplete", could not read its SKILL.md, or returns no findings list, record it under Incomplete. Never count it as a pass.
4. Merge findings that name the same scope and the same flaw. Keep the highest severity and list every reviewer that raised it. Keep each distinct flaw as its own finding.
5. Write `.pm/review/{stage}.md` in the layout below. Every finding a reviewer returned is in the report, alone or merged. Do not change a severity, soften a finding or drop a Nit.
6. Check that the counts match the headings before you go on.

## Report layout

`state.js review-gate` and `resolve` read this layout. Keep the headings exact.

```markdown
# Review report — {stage}

**Target:** `{path}` ({line range or "full file"})
**Reviewers:** {list}
**Counts:** {n} Blocker, {n} Major, {n} Nit

## Blockers
### {title}
**Lenses:** {reviewer names}
**Scope:** {section or lines}
**Finding:** {text}
**Fix direction:** {text}

## Majors
{same fields}

## Nits
{same fields}

## Incomplete
{reviewer and reason, or "none"}
```

An empty group says `None.`

## Rules

- One stage at a time, in the Director's order.
- Read-only on the target and on `.pm/evidence.md`. The only file you write is the stage report.
- Merge each reviewer's Debrief into state as for any other agent.
