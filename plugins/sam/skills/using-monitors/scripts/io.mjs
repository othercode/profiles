// What the watchers do outside the poll loop: read their arguments, run commands, and write the real state file and
// stdout.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { watch } from './loop.mjs'

// The value after a flag, or null without the flag.
export function option(args, flag) {
  const at = args.indexOf(flag)
  if (at === -1) return null
  const value = args[at + 1]
  if (!value || value.startsWith('--')) throw new Error(`${flag} takes a value`)
  return value
}

export const json = (cmd, args) => JSON.parse(execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))

// Runs a watch with the real file, stdout and timers; the state file is named after the watch, e.g. `github.run-123`.
export async function run(name, fetch) {
  const dir = join(tmpdir(), 'sam-watch')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, name.replace(/[^\w.-]+/g, '_') + '.json')
  process.exitCode = await watch({
    fetch,
    write: (text) => writeFileSync(file, text),
    // stdout, not stderr: only stdout reaches Claude and the band as an event.
    print: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    file,
  })
}
