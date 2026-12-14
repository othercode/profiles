---
name: using-monitors
description: "Starts Monitor tasks that the monitor band above the prompt can draw, with ready watchers for GitHub Actions runs, GitLab pipelines, URLs and Docker containers or services. Use when the user asks to watch, follow or monitor something, such as a CI run, a pipeline, the checks of an MR or a PR, a deploy, a log, a site, a process or a queue."
---

# Using monitors

The monitor band shows one row for each Monitor: the `description`, what the script reports, and the times. Write the monitor so that this row tells the user what happens.

## Rules

- Write a `description` that names the thing watched, such as `CI sam feat/monitor-band` or `errors in deploy.log`. It is the title of the row, and a monitor started again with the same description replaces the row of the one that ended.
- Make the script print only the lines the user acts on, and a line for every end state, failures too.
- If a watcher below fits, use it. Do not write your own loop for that source.

## Watchers

One script watches each source: `node ${CLAUDE_SKILL_DIR}/scripts/watch.mjs <source> <args>`. With no source, it prints the usage of every source. Read [references/sources.md](references/sources.md) before you start it: it tells how to find the arguments and what each source reports.

| Source | The thing | Kind | Arguments |
|---|---|---|---|
| `github.run` | A GitHub Actions run | `steps` | `<run id> [--repo <owner/repo>]` |
| `gitlab.pipeline` | A GitLab pipeline | `steps` | `<pipeline id> [--repo <group/project>]` |
| `http.health` | A URL up or down | `state` | `<url>` |
| `docker.compose` | The containers of a compose project that are ready | `value` | `<project> [--until max\|<n>]` |
| `docker.swarm` | The running replicas of a swarm service | `value` | `<service> [--until max\|<n>]` |

Add `--until max` or `--until <n>` when the user waits for a count, such as a rollout that reaches all its replicas: the watch then ends as a success at that count.

Copy the command as it is written here: the reference files name the scripts but not their full path.

The `steps` sources end with the run. The `state` and `value` sources watch for changes and do not end, except a `value` source with `--until`: set `timeout_ms` to `1800000`, and when the monitor expires, start it again with the same description. Choose by what the user wants: "tell me if something goes down" is a watch with no end; "tell me when it is ready" is a watch with `--until`.

## The `[watch]` line

A script can give the band a state of its own, the way the watchers do. It prints this line on each change:

```text
[watch] <status> <summary> state=<file>
```

- `status`: `pending`, `running`, `success`, `failed`, `canceled`, `skipped` or `blocked` (waits for a person). A monitor whose last `[watch]` status is `failed`, `canceled`, `skipped` or `blocked` keeps that state in the band when the script exits 0.
- `summary`: the text the row shows as the last line.
- `state=<file>` is optional and comes last: an absolute path to a JSON file whose `kind` says how the band draws the row. The band reads it again every second while the monitor runs.

Print the line only when the status or the summary changes: each line is also a message to Claude. Rewrite the state file as often as it changes.

## Kinds

Choose the kind from the shape of the thing you watch:

| The thing | Kind | Row |
|---|---|---|
| Lines that pile up: a log, errors, new comments | `events` | `watch · ● errors in deploy.log · 4 errors, 1 warn · 12m30s · ValueError: invalid key` |
| Work through ordered steps to an end: a pipeline, a migration | `steps` | `watch · ● CI sam · ✓ lint ● test (test-mods) ○ deploy · 2m10s` |
| A word that flips: up or down, alive or dead | `state` | `watch · ● health api · down for 3m00s · 12m30s · 2 changes` |
| A number that moves: replicas, a queue length | `value` | `watch · ● compose rubicon · 75% · 3 / 4 ready · ██▁ · ▼ -1 · 5m00s` |

A monitor with no state file is an `events` monitor: it needs no `[watch]` line. For any other kind, read [references/kinds.md](references/kinds.md) first: it has the fields of each kind and an example script for each.
