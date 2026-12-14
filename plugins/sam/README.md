# sam

SAM (Simulated Adaptive Matrix, from Mass Effect: Andromeda) is the base layer of Claude Code: answer style, the monitor band, the status line and web research.

| Component                     | Path                              | What it does                                                                                                                                  |
|-------------------------------|-----------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| Output style `Protocol`       | `output-styles/protocol.md`       | Short, verified answers with ASD-STE100 rules, in Spanish or English. Applied while the plugin is enabled (`force-for-plugin`)                |
| Skill `using-monitors`        | `skills/using-monitors/`          | How to start a Monitor the band can draw: the `[watch]` line, the kinds, and watchers for CI, URLs and Docker                                 |
| Agent `web-search-researcher` | `agents/web-search-researcher.md` | Web research with quotes and links, outside the main context                                                                                  |
| Status line                   | `statusline/statusline.mjs`       | Two lines: directory and git branch, then model, context, session time, compactions and rate limits                                           |
| Mod `monitor-band`            | `mods/monitor-band/`              | One row above the prompt per Monitor task, drawn by kind (events, steps, state, value). `/sam:monitors [clear]` hides it or clears ended rows |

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
| `SAM_NO_MODS`  | mods (the monitor band)          |
