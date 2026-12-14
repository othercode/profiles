# Profiles

Engineering profiles for Claude Code — stack-specific conventions, workflows, and automation by [otherCode](https://github.com/othercode).

## What this is

A Claude Code plugin marketplace containing opinionated engineering profiles. Each profile packages the conventions, patterns, and automation for a specific technology stack.

Profiles don't teach Claude what a framework is — it already knows. Instead, they encode **your decisions**: how you structure code, what patterns to follow, what to avoid, and how to automate enforcement.

## Install

Add the marketplace:

```sh
/plugin marketplace add othercode/profiles
```

Install a profile:

```sh
/plugin install <profile-name>@othercode
```

Every profile depends on [`sam`](plugins/sam), so installing a profile also installs `sam`.

## Update

Profiles are distributed as a mono-repo marketplace. To pull the latest versions of all profiles:

```sh
/plugin marketplace update othercode
```

> **Note:** Do not use `/plugin update <profile-name>` for individually installed profiles — that only works for plugins with external sources (separate GitHub repos). Mono-repo plugins update through the marketplace.

## Uninstall

```sh
/plugin uninstall <profile-name>@othercode
```

## Available plugins

| Plugin | Stack | Install |
|---------|-------|---------|
| [`sam`](plugins/sam) | The base every profile depends on: reminders, answer style, monitor band, status line, web research | `/plugin install sam@othercode` |
| `laravel-engineering` | PHP, Laravel, Vue.js | `/plugin install laravel-engineering@othercode` |
| `django-engineering` | Python, Django, DRF | `/plugin install django-engineering@othercode` |
| `prompt-engineering` | Claude Code skills, agents, commands | `/plugin install prompt-engineering@othercode` |

## Per-project setup

Add this to your project's `.claude/settings.json` to auto-suggest profiles for anyone who clones the repo:

```json
{
  "extraKnownMarketplaces": {
    "othercode": {
      "source": { "source": "github", "repo": "othercode/profiles" }
    }
  },
  "enabledPlugins": {
    "<profile-name>@othercode": true
  }
}
```

## Philosophy

`sam` is the base: it brings the capabilities every profile builds on, such as reminders, and on its own it adds no stack-specific behavior. Every profile depends on `sam`. A profile may also depend on another profile. The same concept (e.g. commenting style) may exist in multiple profiles with stack-specific rules and examples — that's intentional.

A profile provides these layers:

- **Persona** (hook) — sets the engineering mindset on startup
- **Skills** (auto-triggered) — specific conventions with code examples, activated by context
- **Commands** (user-invoked) — multi-step workflows triggered explicitly
- **Reminders** (through `sam`) — a text added to the user's prompt when it matches a pattern

## Creating a new profile

```text
plugins/<name>/
├── .claude-plugin/
│   └── plugin.json
├── commands/
├── agents/
├── reminders/
│   └── <topic>.reminder
├── skills/
│   └── <skill-name>/
│       └── SKILL.md
└── hooks/
    └── hooks.json
```

Declare `sam` in `plugin.json`, and leave out `version`: every pushed commit is a new version.

```json
{
  "name": "<name>",
  "description": "...",
  "dependencies": ["sam"]
}
```

To add reminders, put `*.reminder` files in `reminders/` and register the plugin root with `sam` from a mod. The format and the registration call are in the [`sam` README](plugins/sam/README.md#reminders).

Skills follow the naming convention `<verb>-<target>` (e.g. `writing-tests`, `commenting-code`, `implementing-domain-events`).

Skill descriptions must be trigger-only — describe **when** to activate, never summarize what the skill contains.

After creating the plugin structure, add an entry to `.claude-plugin/marketplace.json` and validate:

```sh
/plugin validate .
```
