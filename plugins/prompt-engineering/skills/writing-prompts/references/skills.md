# Skills

Rules for Claude Code skills, from <https://code.claude.com/docs/en/skills> and <https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices>. Read those pages when a field or a limit here is not enough.

## Contents

- Layout
- Frontmatter
- The description
- Arguments
- Invocation control
- Size and structure
- Before you write a skill

## Layout

```text
<skill-name>/
├── SKILL.md          overview and navigation, under 500 lines
└── references/       loaded only when SKILL.md points to them
    └── <topic>.md
```

| Scope | Path | Invoked as |
|---|---|---|
| Personal | `~/.claude/skills/<name>/SKILL.md` | `/<name>` |
| Project | `.claude/skills/<name>/SKILL.md` | `/<name>` |
| Plugin | `<plugin>/skills/<name>/SKILL.md` | `/<plugin>:<name>` |

Commands are merged into skills. A file in `.claude/commands/` still works, but it is the older format: write a skill for new work. When a skill and a command share a name, the skill wins.

## Frontmatter

All fields are optional, and `description` is recommended. Claude Code ignores unknown fields without an error, so check the spelling.

| Field | Use |
|---|---|
| `name` | Lowercase letters, numbers and hyphens, at most 64 characters. Defaults to the folder name. Prefer the gerund form, such as `processing-pdfs` |
| `description` | What the skill does and when to use it. See below |
| `when_to_use` | Extra trigger phrases. Appended to `description` in the listing |
| `argument-hint` | Autocomplete hint, such as `[issue-number]` |
| `arguments` | Names for positional arguments, used as `$name` |
| `disable-model-invocation` | `true`: only the user starts the skill |
| `user-invocable` | `false`: only Claude starts the skill |
| `allowed-tools` | Tools Claude can use without asking while the skill is active. It grants, it does not restrict |
| `disallowed-tools` | Tools removed while the skill is active |
| `model`, `effort` | Model and effort level for the turn |
| `context`, `agent` | `context: fork` runs the skill in a subagent of type `agent`. The fork does not see the conversation |
| `paths` | Glob patterns of files that activate the skill |
| `hooks` | Hooks scoped to the skill |

Outside Claude Code (claude.ai uploads and the Skills API), only `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` are allowed. Other keys fail the upload.

## The description

Claude reads the descriptions of all skills to choose one, so the description decides whether the skill ever runs.

- Say what the skill does, then when to use it: `<What it does>. Use when <triggers>.`
- Write in the third person. The description goes into the system prompt.
- Put the key use case first. The description and `when_to_use` together are cut at 1,536 characters in the listing, and the whole listing has a budget of about 1% of the context window. When the budget runs out, Claude Code drops the descriptions of the least-used skills first.
- Use the words a user would say: file types, tool names, symptoms.
- Do not list the steps of the workflow. A description that summarizes the steps lets Claude act on the summary and skip the body.
- Do not use `<` or `>`. Claude Code shows them escaped. Write `[branch]`, not `<branch>`.

```yaml
# Bad: vague
description: Helps with documents
# Bad: lists the workflow, so Claude skips the body
description: Runs plans by dispatching a subagent per task with a code review between tasks
# Good
description: Extracts text and tables from PDF files and fills forms. Use when working with PDF files or when the user mentions PDFs, forms or document extraction.
```

## Arguments

| Placeholder | Expands to |
|---|---|
| `$ARGUMENTS` | Everything the user typed after the command |
| `$ARGUMENTS[N]`, `$N` | One argument by 0-based index: `$0` is the first |
| `$name` | A named argument from `arguments` |
| `${CLAUDE_SKILL_DIR}` | The folder of `SKILL.md` |
| `${CLAUDE_PLUGIN_ROOT}` | The plugin root, in plugin skills |

- Arguments use shell quoting: `/fix "two words" high` gives `$0` = `two words` and `$1` = `high`.
- If the body has no placeholder, Claude Code appends `ARGUMENTS: <value>`.
- A line `` !`command` `` runs before Claude reads the skill, and its output replaces the line. A failing command aborts the skill, so append `|| true` when a failure is acceptable.
- Make the skill work with and without arguments. When an argument is missing, say what to do, such as "if no issue number is given, ask for it".

## Invocation control

| Frontmatter | User starts it | Claude starts it | Description in context |
|---|---|---|---|
| (default) | yes | yes | yes |
| `disable-model-invocation: true` | yes | no | no |
| `user-invocable: false` | no | yes | yes |

Use `disable-model-invocation: true` for procedures with side effects that only the user should start, such as a deploy. Keep such a skill thin: it can point to a knowledge skill for the method.

## Size and structure

- Keep `SKILL.md` under 500 lines. Move details to `references/` and link each file from `SKILL.md`.
- Keep references one level deep. A reference that links to another reference gets read partially.
- Give a reference file over 100 lines a table of contents at the top.
- Put scripts in `scripts/` and say whether Claude runs them or reads them. A script handles its own errors.
- Link to the official docs instead of copying them. A copy goes stale.
- Use forward slashes in paths.

## Before you write a skill

Do not write a skill when:

- The rule must always hold: write a hook.
- Every session needs it: put it in `CLAUDE.md`.
- Claude already does it right without the skill. Check this with a baseline run first (see `evaluating-prompts`).
