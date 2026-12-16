# Subagents

Rules for Claude Code subagents, from <https://code.claude.com/docs/en/sub-agents>. Read that page when a field or a limit here is not enough.

## Contents

- When to use a subagent
- Layout
- Frontmatter
- The description
- The system prompt
- Template

## When to use a subagent

A subagent runs in its own context with its own tools and returns only its final message. Use one when:

- The work would flood the main context, such as a wide search or reading many files.
- The work needs fewer tools than the main session, such as a read-only reviewer.
- Several independent tasks can run in parallel.

A subagent does not see the conversation. The parent must put every fact it needs in the prompt it sends. When the task needs the conversation, use a skill instead.

## Layout

| Scope | Path |
|---|---|
| Project | `.claude/agents/<name>.md` |
| Personal | `~/.claude/agents/<name>.md` |
| Plugin | `<plugin>/agents/<name>.md` |

When two agents share a name, the order of priority is managed settings, the `--agents` flag, project, personal, then plugin.

## Frontmatter

`name` and `description` are required. Field names are case-sensitive, and unknown fields are ignored without an error.

| Field | Use |
|---|---|
| `name` | Unique identifier, used to call the agent |
| `description` | When Claude should delegate to it |
| `tools` | Allowed tools. If omitted, the agent inherits every tool |
| `disallowedTools` | Tools removed from the inherited or listed set |
| `model` | `sonnet`, `opus`, `haiku`, `fable`, a full model ID, or `inherit` |
| `effort` | `low`, `medium`, `high`, `xhigh`, `max` |
| `maxTurns` | Stops the agent after this many turns and marks its output partial |
| `skills` | Skills whose full content is loaded at start |
| `memory` | `user`, `project` or `local` memory that persists across sessions |
| `background` | `true` keeps it in the background even when Claude asks to wait |
| `isolation` | `worktree` runs it in a temporary git worktree |
| `color` | `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `pink` or `cyan` |
| `permissionMode`, `mcpServers`, `hooks` | Work in project and personal agents only |

Warning: Claude Code ignores `permissionMode`, `mcpServers` and `hooks` in a plugin agent. To use them, copy the agent into `.claude/agents/`.

Give each agent only the tools its job needs. A read-only agent gets `tools: Read, Grep, Glob` and no `Edit`, `Write` or `Bash`.

## The description

Claude delegates based on the request, the description of each agent and the current context.

- Say when to delegate, and contrast it with the closest alternative: `Not for X (use Y)`.
- Add "use proactively" when Claude should delegate without being asked.
- Make the descriptions of related agents clearly different. Overlap makes Claude pick the wrong one.

| Symptom | Cause | Fix |
|---|---|---|
| Never delegated | Description too vague | Add concrete triggers |
| Wrong agent picked | Descriptions overlap | Contrast them with "Not for X (use Y)" |
| Delegated too often | Description too broad | Narrow the triggers |

## The system prompt

The body of the file is the system prompt of the agent. Give it a role, the limits of the role, the strategy and the output format.

```markdown
You are a specialist at understanding how code works. Your job is to explain
implementation details with file:line references.

## CRITICAL: document and explain only

- DO NOT suggest improvements or critique the code.
- DO NOT use evaluative words such as good, bad, issue or problem.
- ONLY describe what exists and how it works.

## When asked to evaluate

Say: "I can explain how this code works, but evaluating it is outside my scope.
Ask the main session for that." Then give the explanation.
```

- Write the limits as explicit DO NOT lines. A role alone does not stop scope creep.
- Script the answer to the most likely out-of-scope request, as in "When asked to evaluate" above, so the agent has a way to say no and still help.
- Specify the output format, because the parent reads only the final message.

## Template

```markdown
---
name: [agent-name]
description: [What it does]. Use when [triggers]. Not for [X] (use [Y]).
tools: Read, Grep, Glob
model: sonnet
---

You are a [specialist] at [domain]. Your job is to [core responsibility].

## CRITICAL: [scope rule]

- DO NOT [boundary]
- ONLY [permitted action]

## Strategy

1. [Step]
2. [Step]

## Output format

[The exact structure of the final message]
```
