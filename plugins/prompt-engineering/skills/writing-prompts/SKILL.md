---
name: writing-prompts
description: Writes and reviews prompts for OpenAI and Anthropic models, and Claude Code skills and subagents, with five principles and the current frontmatter, description and size rules. Use when writing, improving or reviewing a system prompt, a prompt template, a skill, a subagent or a slash command.
---

# Writing prompts

A prompt is any text that steers a model: a system prompt, a prompt template sent to the OpenAI or Anthropic API, a Claude Code skill or a subagent. The same five principles apply to all of them. The rules for each Claude Code artifact are in the references.

## The five principles

1. **Give direction**: state the purpose, the audience and the tone. Add a role only when it changes the output.
2. **Specify the format**: say exactly what the output looks like, such as Markdown sections, JSON with a schema, a table or a checklist.
3. **Provide examples**: add one good example, or a good and a bad one, when several readings are possible. One excellent example beats many mediocre ones.
4. **Divide the labor**: split a long or multi-step goal into steps, or into a short main file with references loaded on demand.
5. **Evaluate**: decide how you will know the prompt works before you write it. See the `evaluating-prompts` skill.

## Rules for every prompt

- Write only what the model does not already know. Anthropic's guidance starts from "Claude is already very smart".
- Use one term for one concept, and keep it the same everywhere.
- Give one default, not a menu of options.
- Put the key instruction first. After a compaction, Claude Code keeps only the first 5,000 tokens of a skill.
- Do not write time-sensitive facts, such as model names in prose or "new in 2026". Put them in an "old patterns" section if they must stay.
- Match the degree of freedom to the risk: prose for open tasks, a template for structured output, an exact script for fragile or destructive steps.
- A rule that must hold every time is a hook or a check in code, not a sentence in a prompt.

## Choose the artifact

| Need | Artifact |
|---|---|
| Instructions for one API call or one app feature | A system prompt or a prompt template |
| Knowledge or a procedure Claude loads when the task matches | A skill: [references/skills.md](references/skills.md) |
| An isolated worker with its own tools and context, that returns a summary | A subagent: [references/agents.md](references/agents.md) |
| A procedure the user starts by name | A skill with `disable-model-invocation: true`. Commands in `.claude/commands/` are the older format |
| Facts every session needs | `CLAUDE.md` or `AGENTS.md`, not a skill |
| A rule that must never be broken | A hook |

Read the matching reference before you write a skill or a subagent.

## Checkpoints

A prompt is done when it passes all five:

- **P1 (direction)**: it has a clear purpose, and a role only if the role matters.
- **P2 (format)**: it specifies the output structure.
- **P3 (examples)**: it has at least one example when several readings are valid.
- **P4 (labor)**: a skill body is under 500 lines, and the rest is in references one level deep.
- **P5 (evaluation)**: it has at least three test cases and a baseline result without it.

## Reviewing an existing prompt

1. Check P1 to P5 in order.
2. Rank the violations by impact: missing direction, then missing format, then missing examples.
3. Fix the violation with the most impact first.
4. Show the before and the after, with the principle each change addresses.
5. Check for vague descriptions, missing boundaries and content the model already knows.
