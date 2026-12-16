# Claude Code plugin evals

`claude plugin eval` runs a plugin against test cases, with and without the plugin, and scores both. It needs Claude Code v2.1.269 or later. Every run and every judge is a real model call that costs money. Full reference: <https://code.claude.com/docs/en/plugin-evals>.

## Contents

- Layout
- Write a case
- Graders
- Run
- Read the result

## Layout

```text
<plugin>/
├── .claude-plugin/plugin.json
├── skills/...
└── evals/
    ├── <case>/
    │   ├── prompt.md          frontmatter: run limits and tools; body: the prompt
    │   ├── graders/
    │   │   ├── result.md      frontmatter: grader type and options
    │   │   └── skill-fired.md
    │   └── case.yaml          optional: workspace setup or conversation history
    └── results/               written by each run; add it to .gitignore
```

## Write a case

`claude plugin eval init` has Claude write the cases with you, and it is the recommended path. `claude plugin eval init --bare <case>` writes a blank case.

Write the prompt the way a user would type it. Do not name the skill: the case must show that Claude picks the skill by itself. Each run starts in an empty folder, so put everything the task needs in the prompt, or seed the workspace with `case.yaml`.

```markdown
---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

Write me a commit message for this change: I renamed getUser to fetchUser and updated the three call sites.
```

A case without a grader fails to load.

## Graders

| Type | Checks | Cost |
|---|---|---|
| `regex` | A pattern in the last message, the transcript or a file | free |
| `tool_used` | A tool was called, optionally with matching input, between `min` and `max` times | free |
| `tool_order` | One tool was called before another | free |
| `file_exists` | A file exists, or does not | free |
| `llm` | A judge model applies a PASS and FAIL rubric | paid |
| `baseline` | A judge compares the result with a reference file | paid |

There are no custom-code graders. Give each case one grader on the result and one on the steps. To check that the skill fired:

```markdown
---
type: tool_used
tool: Skill
input_match: '"skill"\s*:\s*"(?:[\w-]+:)?your-skill-name"'
---
```

A "must not use the skill" case uses `min: 0`, `max: 0` and `arm: both`.

## Run

| Command | Use |
|---|---|
| `claude plugin eval .` | Every case, 3 runs each, with and without the plugin |
| `claude plugin eval . --case <case> --runs 1 --ablation none` | One quick run while you write graders |
| `claude plugin eval . --judge-model sonnet` | A stronger judge, when a small judge marks good answers wrong |
| `claude plugin eval . --trust-plugin --json results.json --threshold 0.8 --no-publish --max-cost-usd 20` | CI |

Runs never ask for permission. Bash, Write, Edit, WebFetch and WebSearch are removed unless you grant them with `--allow-tools`. Your personal and project configuration does not load in a run.

## Read the result

```text
CASE        WITH  W/OUT Δ      RUNS COST    NOTES
first-case  1.00  0.33  +0.67  6    $0.41
```

- `Δ` is the score with the plugin minus the score without it. A case at 1.00 in both arms does not need the plugin.
- `Δ` near zero with the skill grader failing means Claude does not pick the skill on natural phrasing. Fix the `description`.
- The skill grader passing with a negative `Δ` usually means the judge is wrong. Re-run with `--judge-model sonnet` and tighten the rubric.
