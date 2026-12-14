# Kinds

The `kind` of the state file says how the band draws the row. Every state file has these fields:

- `kind`: `events`, `steps`, `state` or `value`.
- `title`: what the watch follows, such as `pipeline #42 · master`.
- `status`: the status of the `[watch]` line.
- `summary`: the summary of the `[watch]` line.

The examples below need `jq`. Write the file with `jq -n` or `node -e`, never with `echo`: a quote in a value breaks the JSON, and the band keeps the last file it could read. Write it to `/tmp/sam-watch/`, give it a name that tells the watch apart, and print its absolute path in `state=`.

## events

Lines that pile up: a log, errors in a file, new comments. A monitor with no state file is an events monitor.

- Fields: `counts` (optional), the lines by level, such as `{ "error": 4, "warn": 1 }`.
- Row: `watch · ● errors in deploy.log · 4 errors, 1 warn · 12m30s · expires in 17m · ValueError: invalid key`. Without `counts`, the row shows the event count. The last part is the last line, or the summary of the last `[watch]` line.

Example, with no state file:

```text
description: errors in deploy.log
command:     tail -F deploy.log | grep -E --line-buffered "ERROR|CRITICAL|Traceback|Killed"
timeout_ms:  1800000
```

## steps

Work that moves through ordered steps to an end: a pipeline, a rollout, a migration in phases.

- Fields: `steps`, in run order: `[{ "name", "status", "items": [{ "name", "status" }] }]`. `items` is optional. A step or an item has a status of the `[watch]` line.
- Row: `watch · ● CI sam · ✓ lint ● test (test-mods) ○ deploy · 2m10s · expires in 28m`. The items of a step that run or failed show in brackets.
- End: the script prints a last `[watch]` line with the status of the work, then exits 0.

Example, a script in phases:

```text
description: import of the 2025 orders
command:     f=/tmp/sam-watch/import-orders.json; mkdir -p /tmp/sam-watch
             phases="extract load reindex"; st='{}'
             step() { st=$(jq -c --arg p "$1" --arg s "$2" '.[$p]=$s' <<<"$st"); }
             write() { jq -n --arg s "$1" --arg m "$2" --arg p "$phases" --argjson st "$st" '{kind:"steps",title:"import orders",status:$s,summary:$m,
               steps:[$p|split(" ")[]|{name:.,status:($st[.]//"pending")}]}' >| "$f"; echo "[watch] $1 $2 state=$f"; }
             for p in $phases; do
               step "$p" running; write running "phase $p"
               ./import.sh "$p" || { step "$p" failed; write failed "phase $p failed"; exit 0; }
               step "$p" success
             done
             write success "all phases done"
timeout_ms:  1800000
```

## state

A value that flips: a site up or down, a process alive or dead, a flag on or off.

- Fields:
  - `value`: the word, such as `up`.
  - `ok`: true, false or null. The icon of a running row is green when true, red when false, and yellow when null.
  - `since`: the ISO time when the value took its current word.
  - `changes` (optional): the last changes, `[{ "value", "at" }]`, newest last.
- Row: `watch · ● health api · down for 3m00s · 12m30s · expires in 17m · 2 changes`.
- End: a state watch does not end. It keeps the status `running`, prints a `[watch]` line when the value changes and runs until the monitor expires. Then start it again with the same description.

Example, a process alive or dead:

```text
description: queue worker rubicon
command:     f=/tmp/sam-watch/queue-worker.json; mkdir -p /tmp/sam-watch; prev=""
             while true; do
               if pgrep -f "artisan queue:work" >/dev/null; then v=alive; ok=true; else v=dead; ok=false; fi
               if [ "$v" != "$prev" ]; then
                 jq -n --arg v "$v" --argjson ok "$ok" --arg t "$(date -u +%FT%TZ)" '{kind:"state",title:"queue worker",status:"running",summary:$v,value:$v,ok:$ok,since:$t}' >| "$f"
                 echo "[watch] running queue worker $v state=$f"; prev=$v
               fi
               sleep 5
             done
timeout_ms:  1800000
```

## value

A number that moves: replicas ready, a queue length, the rows left to process.

- Fields:
  - `value`: the number.
  - `max` (optional): the number it goes to. The row then shows the share, such as `67% · 2 / 3`.
  - `unit` (optional): the word after the number, such as `replicas`.
  - `history` (optional): the last values, newest last. Add a value only when it changes, so the sparkline shows changes and not polls.
  - `ok`: as in `state`.
  - `target` (optional): the value the watch waits for. Once `value` equals `target`, the watch ends as a success.
- Row: `watch · ● queue emails · 1.2k jobs → 0 · ▇▅▂▁ · ▼ -760 · 5m00s · expires in 25m`. `→ 0` is the `target`, shown when it is not `max`. `▼ -760` is the last change, and `▲` shows a rise.
- End: with no `target`, as in `state`. With a `target`, the script prints a last `[watch] success` line when the value reaches it, then exits 0.

Example, the length of a Redis queue:

```text
description: queue emails
command:     f=/tmp/sam-watch/queue-emails.json; mkdir -p /tmp/sam-watch; h='[]'
             while true; do
               n=$(redis-cli llen queues:emails) || { sleep 5; continue; }
               if [ "$(jq '.[-1]' <<<"$h")" != "$n" ]; then
                 h=$(jq -c --argjson n "$n" '. + [$n] | .[-8:]' <<<"$h")
                 jq -n --argjson n "$n" --argjson h "$h" '{kind:"value",title:"queue emails",status:"running",summary:"\($n) jobs",value:$n,unit:"jobs",ok:($n < 1000),history:$h}' >| "$f"
                 echo "[watch] running $n jobs state=$f"
               fi
               sleep 5
             done
timeout_ms:  1800000
```
