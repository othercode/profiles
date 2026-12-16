---
name: writing-prompts
description: Writes prompts that follow five principles, direction, format, examples, division of labor and evaluation. Use when writing, improving or reviewing a prompt, a skill, an agent or a command.
---

# Writing prompts

## The five principles

1. **Give Direction**: describe the desired style, tone and purpose of the response. Reference relevant roles or contexts when useful.
2. **Specify Format**: define explicit rules, structure and output formats, such as Markdown, JSON, tables or code blocks.
3. **Provide Examples**: include diverse, high-quality examples of correct responses.
4. **Divide Labor**: break a complex goal into logical steps or chained subtasks.
5. **Evaluate Quality**: assess the outputs and identify errors or areas to improve.

## Checkpoints

Every prompt passes these before it is done:

- **P1 (Direction)**: has a role statement, an instruction voice or a clear purpose.
- **P2 (Format)**: specifies the output structure.
- **P3 (Examples)**: includes at least one example when several interpretations are valid.
- **P4 (Divide Labor)**: if the prompt exceeds 50 lines, splits into skill and command, or skill and agent.
- **P5 (Evaluate)**: has at least one test scenario before deployment.

## Reviewing an existing prompt

1. Scan against the principles in order, P1 to P5.
2. Rank violations by impact: missing direction, then missing format, then missing examples.
3. Fix the highest-impact violation first.
4. Show the before and after, with the principle each change addresses.
5. If the prompt is a Claude Code artifact, recommend a skill, an agent or a command, built with RED-GREEN-REFACTOR.
6. Then check for vague descriptions, missing boundaries and untested artifacts.
