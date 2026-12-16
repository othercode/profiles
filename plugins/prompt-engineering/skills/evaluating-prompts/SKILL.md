---
name: evaluating-prompts
description: Evaluates prompts for OpenAI and Anthropic models, and Claude Code skills, subagents and plugins, with test cases, a baseline without the change, repeated runs and graders. Use when testing, comparing or benchmarking prompt variants or models, setting up an LLM-as-judge, writing evals for a plugin, or checking that a skill triggers and is followed.
---

# Evaluating prompts

Write the evaluation before the prompt. A prompt that was never run against a baseline is a guess.

## The method

1. **Find the gap.** Run the task without the new prompt and record what goes wrong, word for word. If nothing goes wrong, you do not need the prompt.
2. **Write at least three cases.** Use realistic inputs, phrased the way a user would type them. Include one case where the prompt must not change anything.
3. **Record the baseline.** Run every case without the change, more than once.
4. **Write the minimum prompt** that fixes the gaps you recorded. Do not add content for problems you did not see.
5. **Run with the change** and compare with the baseline.
6. **Close the gaps.** For each new failure, change the prompt and run all cases again.

## Graders

- Prefer checks that cost nothing and never vary: exact match, contains, regex, valid JSON, a file that exists, a tool that was called.
- Use an LLM judge only for qualities a regex cannot check. Write its rubric as concrete PASS and FAIL conditions, and keep the text it reads short.
- Grade the result and the steps: one grader on the output, one on the tools or the order of the steps.
- To reduce the bias of a judge toward its own vendor, use a judge from the other vendor, or several judges.

## Reading results

- Model output varies. Run each case at least 3 times and compare the averages, not single runs.
- Compare against the baseline. A case that passes with and without the change does not prove the change works.
- Test with every model the prompt will run on. A prompt tuned on a large model can fail on a small one.
- When the scores are close, check significance before you pick a variant.

## Choose the tool

| What you evaluate | Tool | Reference |
|---|---|---|
| A system prompt or a prompt template, across OpenAI and Anthropic models | `prompt-lab` | [references/prompt-lab.md](references/prompt-lab.md) |
| A Claude Code skill, subagent or plugin | `claude plugin eval` | [references/claude-plugin-eval.md](references/claude-plugin-eval.md) |
| A rule that a skill or subagent must hold under pressure | Pressure scenarios run in subagents | [references/pressure-testing.md](references/pressure-testing.md) |

Read the matching reference before you write the cases.
