# sam

SAM (Simulated Adaptive Matrix, from Mass Effect: Andromeda) is the base layer of Claude Code: reminders, answer style, the monitor band, the status line, web research and pull request drafts.

| Component                     | Path                              | What it does                                                                                                                                  |
|-------------------------------|-----------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| Output style `Protocol`       | `output-styles/protocol.md`       | Short, verified answers with ASD-STE100 rules, in Spanish or English. Applied while the plugin is enabled (`force-for-plugin`)                |
| Skill `using-monitors`        | `skills/using-monitors/`          | How to start a Monitor the band can draw: the `[watch]` line, the kinds, and watchers for CI, URLs and Docker                                 |
| Skill `creating-pull-requests` | `skills/creating-pull-requests/` | Drafts the title and the description of a pull request or a merge request, on GitHub or GitLab, short or from the repository's template, and shows the draft before it creates or edits anything |
| Skill `deterministify` | `skills/deterministify/` | `/sam:deterministify [docs \| patterns] [path]` turns the conventions of a repository, written or only shown by the code, into lint rules and tests that fail in seconds, with a baseline for existing code |
| Agent `web-search-researcher` | `agents/web-search-researcher.md` | Web research with quotes and links, outside the main context                                                                                  |
| Status line                   | `statusline/statusline.mjs`       | Two lines: directory and git branch, then model, context, session time, compactions and rate limits                                           |
| Mod `monitor-band`            | `mods/monitor-band/`              | One row above the prompt per Monitor task, drawn by kind (events, steps, state, value). `/sam:monitors [clear]` hides it or clears ended rows |
| Mod `reminders`               | `mods/reminders/`                 | Adds a reminder to the user's prompt when the prompt matches its pattern. Profiles register their own with `$.sam.register`                 |

## Reminders

A reminder is a line in a `*.reminder` file: an extended regular expression, a tab, and the message Claude receives when the prompt matches it. The match ignores case. Lines that start with `#`, blank lines and lines with no message are skipped.

```text
# Before a deploy
deploy|release<tab>Check the pipeline is green before you deploy.
```

`<tab>` stands for one tab character.

SAM reads the `reminders/` folder of each source at every prompt of the user, in this order, and adds up every reminder that matches:

1. The user: `~/.claude/reminders/`
2. Each registered profile: `<plugin root>/reminders/`
3. The project: `.claude/reminders/` of the folder where the session started

Files in one folder load in alphabetical order. A folder that does not exist adds nothing. A notification, a message from another session or a scheduled prompt gets no reminder.

A profile registers its plugin root from its own mod, and declares `sam` under `dependencies` in its `plugin.json`:

```ts
on('session.start', { isInteractive: [true, false] }, async ($, e, next) => {
  await $.sam.register($.plugin.root)
  return next(e)
})
```

## Install

```sh
/plugin marketplace add othercode/profiles
/plugin install sam@othercode
```

A plugin cannot set the status line, so add it to `~/.claude/settings.json`. The command runs the version that `installed_plugins.json` records as installed:

```json
"statusLine": {
  "type": "command",
  "command": "node \"$(node -p \"require(process.env.HOME + \\\"/.claude/plugins/installed_plugins.json\\\").plugins[\\\"sam@othercode\\\"][0].installPath\")/statusline/statusline.mjs\""
}
```

## Disabling hooks

Every hook and mod honors kill-switch environment variables: set any of them non-empty in your shell profile. Skills, agents, the output style and the status line keep working; only the hooks and mods turn off.

| Variable       | Disables                         |
|----------------|----------------------------------|
| `SAM_NO_HOOKS` | everything below (master switch) |
| `SAM_NO_MODS`  | mods (the monitor band and the reminders) |

## Credits

The skills `creating-pull-requests` and `deterministify` and the output style `Protocol` are adapted from the work of [Codely](https://codely.com) in [CodelyTV/agent-harness](https://github.com/CodelyTV/agent-harness), published under the MIT license.
