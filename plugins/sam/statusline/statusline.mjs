#!/usr/bin/env node
// Claude Code status line: reads the session JSON on stdin, prints two lines.
import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

const LIMITS = { five_hour: '5h', seven_day: 'week' }

const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

export const dur = ms => {
  const m = Math.max(0, Math.floor(ms / 60_000))
  if (m >= 1440) return `${Math.floor(m / 1440)}d${Math.floor((m % 1440) / 60)}h`
  if (m >= 60) return `${Math.floor(m / 60)}h${m % 60}m`
  return `${m}m`
}

// Green below 60%, yellow from 60%, red from 75%.
export const pct = p => `\x1b[${p >= 75 ? 31 : p >= 60 ? 33 : 32}m${Math.round(p)}%\x1b[0m`

// resets_at is epoch seconds; milliseconds and ISO strings are fallbacks.
const toMs = v => (typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v))

export const render = (input, transcript, now) => {
  const cwd = input.workspace?.current_dir ?? input.cwd
  const top = run('git', ['-C', cwd, 'rev-parse', '--show-toplevel'])
  const home = homedir()
  let where = cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd
  // A detached HEAD (a rebase, a CI checkout) has no branch, so the short SHA stands in.
  const ref = () => run('git', ['-C', cwd, 'branch', '--show-current']) || run('git', ['-C', cwd, 'rev-parse', '--short', 'HEAD'])
  if (top) where += ` · ${basename(top)}:${ref()}`

  const effort = input.effort?.level
  const parts = [`${input.model.display_name}${effort ? ` · ${effort}` : ''}`]
  const ctx = input.context_window?.used_percentage
  if (ctx != null) parts.push(`ctx ${pct(ctx)}`)

  if (transcript.start) {
    let session = `session ${dur(now - transcript.start)}`
    const { count, last } = transcript
    if (count) session += ` · compacted ${dur(now - last)} ago, ${count === 1 ? 'once' : `${count} times`}`
    parts.push(session)
  }

  for (const [kind, label] of Object.entries(LIMITS)) {
    const l = input.rate_limits?.[kind]
    if (l?.used_percentage == null) continue
    const resets = l.resets_at ? ` resets ${dur(toMs(l.resets_at) - now)}` : ''
    parts.push(`${label} ${pct(l.used_percentage)}${resets}`)
  }

  return `working on: ${where}\n${parts.join(' │ ')}`
}

const BOUNDARY = Buffer.from('"subtype":"compact_boundary"')
const TIMESTAMP = Buffer.from('"timestamp":"')

const timestampAfter = (buf, from) => {
  const i = buf.indexOf(TIMESTAMP, from)
  return i === -1 ? undefined : Date.parse(buf.toString('utf8', i + TIMESTAMP.length, i + TIMESTAMP.length + 24))
}

// A buffer scan of a 60 MB transcript takes about 50 ms; macOS grep takes about 450 ms.
// The boundary pattern skips escaped quotes, so a message that only mentions compact_boundary does not count.
export const readTranscript = path => {
  let buf
  try {
    buf = readFileSync(path)
  } catch {
    return {}
  }
  let count = 0
  let lastAt = -1
  for (let i = buf.indexOf(BOUNDARY); i !== -1; i = buf.indexOf(BOUNDARY, i + 1)) {
    count++
    lastAt = i
  }
  const line = buf.lastIndexOf('\n', lastAt) + 1
  return { start: timestampAfter(buf, 0), count, last: count ? timestampAfter(buf, line) : undefined }
}

// Run as a script, from any path: a space or a symlink in it does not change the module's real URL.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  console.log(render(input, readTranscript(input.transcript_path), Date.now()))
}
