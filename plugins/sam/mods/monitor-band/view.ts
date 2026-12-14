// The band's rows, one per monitor, e.g. `● CI pipeline · 1 event · 1m10s · expires in 29m · build passed`.
// monitorRow decides what a row says; drawBand draws them. Pure: no $.

import type { ElementTable } from 'claude-code'

export type Tone = { color?: string; dimColor?: boolean }
// A piece of a row: plain text, or a colored piece.
export type Part = string | { text: string; tone: Tone }
export type Row = { icon: string; tone: Tone; parts: Part[] }

type Item = { name: string; status: string }
type Step = { name: string; status: string; items?: Item[] }

// A watcher's state file, as skills/using-monitors/references/kinds.md describes each kind. Read from disk, so every
// field may be missing.
export type WatchState = {
  kind?: string
  ok?: boolean
  counts?: Record<string, number>
  steps?: Step[]
  value?: number | string
  since?: string
  changes?: unknown[]
  history?: number[]
  max?: number
  target?: number
  unit?: string
}

// What the band holds for one Monitor task.
export type Monitor = {
  description: string
  startedAt: number
  timeoutMs: number
  persistent: boolean
  events: number
  last: string | null
  state: string
  endedAt: number | null
  reason: string | null
  watchStatus?: string
  file?: string | null
  watch?: WatchState | null
}

// How long a completed row stays.
export const DONE_MS = 60_000

const pad = (n: number) => String(n).padStart(2, '0')

export function dur(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m${pad(s % 60)}s`
  return `${Math.floor(s / 3600)}h${pad(Math.floor(s / 60) % 60)}m`
}

const left = (ms: number) => (ms < 60_000 ? `${Math.max(0, Math.ceil(ms / 1000))}s` : `${Math.ceil(ms / 60_000)}m`)

// The status of a step of a `steps` monitor, from its state file.
const STATUS: Record<string, Tone & { icon: string }> = {
  success: { icon: '✓', color: 'green' },
  failed: { icon: '✗', color: 'red' },
  running: { icon: '●', color: 'yellow' },
  pending: { icon: '○', dimColor: true },
  canceled: { icon: '■', dimColor: true },
  skipped: { icon: '–', dimColor: true },
  blocked: { icon: '■', color: 'yellow' },
}

// A `steps` monitor's chain, `✓ lint ● test (test-mods) ○ deploy`: each step's icon in the color of its status, and in
// brackets the items of a step that run or failed. Parts are text, or { text, tone } for a colored piece.
function chain(steps: Step[]): Part[] {
  return steps.flatMap((s, i) => {
    const { icon, ...tone } = STATUS[s.status] ?? STATUS.pending!
    const busy = (s.items ?? []).filter((it) => it.status === 'running' || it.status === 'failed').map((it) => it.name)
    return [i ? ' ' : '', { text: icon, tone }, ' ' + s.name + (busy.length ? ` (${busy.join(', ')})` : '')]
  })
}

// A row's parts with ` · ` between them; a chain is a list of parts itself.
const join = (parts: (Part | Part[] | false | null | undefined)[]): Part[] =>
  parts.filter((p): p is Part | Part[] => Boolean(p)).flatMap((p, i) => [...(i ? [' · '] : []), ...(Array.isArray(p) ? p : [p])])

const ENDS: Record<string, Tone & { icon: string; label: string }> = {
  completed: { icon: '✓', color: 'green', label: 'done in' },
  failed: { icon: '✗', color: 'red', label: 'failed after' },
  expired: { icon: '◌', color: 'yellow', label: 'expired after' },
  canceled: { icon: '■', dimColor: true, label: 'canceled after' },
  blocked: { icon: '■', color: 'yellow', label: 'blocked after' },
}

// 134400 as 134.4k: a value row has little room.
function num(n: number) {
  const short = (v: number, unit: string) => String(Number(v.toFixed(1))) + unit
  const a = Math.abs(n)
  return a < 1000 ? String(Number(n.toFixed(1))) : a < 1e6 ? short(n / 1000, 'k') : short(n / 1e6, 'M')
}

const BARS = '▁▂▃▄▅▆▇█'
// The last 8 values, each bar from the lowest to the highest of them.
function sparkline(history: number[]) {
  const last = history.slice(-8)
  const lo = Math.min(...last)
  const span = Math.max(...last) - lo
  return last.map((v) => BARS[span ? Math.round(((v - lo) / span) * 7) : 0]).join('')
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

// What each kind of state file puts in a row: `main` after the description, `tail` last. null leaves the row to
// events.
type Drawn = { main: string | Part[]; tail?: string | null } | null

const KINDS: Record<string, (m: Monitor, w: WatchState, now: number) => Drawn> = {
  events: (m, w) => {
    const counts = Object.entries(w?.counts ?? {}).filter(([, n]) => n > 0)
    return { main: counts.length ? counts.map(([level, n]) => plural(n, level)).join(', ') : plural(m.events, 'event'), tail: m.last }
  },
  // A queued run has no steps yet.
  steps: (m, w) => (w.steps?.length ? { main: chain(w.steps) } : null),
  state: (m, w, now) => ({ main: `${w.value} for ${dur(now - Date.parse(w.since ?? ''))}`, tail: w.changes?.length ? plural(w.changes.length, 'change') : null }),
  value: (m, w) => {
    const h = w.history ?? []
    // A value file holds a number; a state file holds the word in the same field.
    const value = w.value as number
    const delta = h.length > 1 ? h.at(-1)! - h.at(-2)! : 0
    const amount = w.max ? `${Math.round((value / w.max) * 100)}% · ${num(value)} / ${num(w.max)}` : num(value)
    // A target other than the maximum, such as a queue that drains to 0, shows where the value goes.
    const to = typeof w.target === 'number' && w.target !== w.max ? ` → ${num(w.target)}` : ''
    return {
      main: [amount + (w.unit ? ' ' + w.unit : '') + to, h.length > 1 && sparkline(h), delta && (delta > 0 ? `▲ +${num(delta)}` : `▼ ${num(delta)}`)].filter(Boolean).join(' · '),
    }
  },
}

// `ok` in a state or value file colors the icon of a running row: green when it holds, red when it does not.
const OK: Record<string, Tone> = { true: { color: 'green' }, false: { color: 'red' } }

// A monitor's row. The state file's kind draws the part after the description; with no state file, a kind the band
// does not know, or a kind with nothing to show yet, the monitor is an events one.
export function monitorRow(m: Monitor, now: number): Row {
  const kind = m.watch?.kind ? KINDS[m.watch.kind] : undefined
  const drawn = kind && m.watch ? kind(m, m.watch, now) : null
  const { main, tail } = drawn ?? KINDS.events!(m, {}, now)!
  if (m.state === 'running') {
    const expiry = !m.persistent && 'expires in ' + left(m.startedAt + m.timeoutMs - now)
    return { icon: '●', tone: OK[String(m.watch?.ok)] ?? { color: 'yellow' }, parts: join([m.description, main, dur(now - m.startedAt), expiry, tail]) }
  }
  // A status Claude Code may add later, such as a stopped task, reads as its own word.
  const { icon, label, ...tone } = ENDS[m.state] ?? { icon: '■', label: m.state + ' after' }
  const ended = `${label} ${dur(m.endedAt! - m.startedAt)}`
  // An ended events row drops its count for the last line; a failed row says why the script failed.
  if (!drawn) return { icon, tone, parts: join([m.description, ended, m.state === 'failed' ? (m.reason ?? m.last) : m.last]) }
  return { icon, tone, parts: join([m.description, main, ended, m.state === 'failed' ? m.reason : tail]) }
}

// Only the icons take a color. Each row starts with `watch ·`, as other bands start with their name (`forge · ...`).
export function drawBand({ Box, Text }: ElementTable, rows: Row[]) {
  const piece = (p: Part) => (typeof p === 'string' ? p : Text({ ...p.tone, children: [p.text] }))
  const line = (r: Row) => Text({ wrap: 'truncate-end', children: ['watch · ', Text({ ...r.tone, children: [r.icon] }), ' ', ...r.parts.map(piece)] })
  return Box({ flexDirection: 'column', children: rows.map(line) })
}
