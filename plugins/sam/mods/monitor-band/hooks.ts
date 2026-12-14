// Monitor band: one row above the prompt for each Monitor task Claude starts, with its state, events, times and last
// event. It only reads: Claude still gets every notification, and the mod runs nothing; it rereads only the state
// files of the watchers that run.
//
// This file holds the session state and the hooks; parse.ts reads the notifications and view.ts draws the rows.

import type { EngineInterface, Hook, On } from 'claude-code'
import { modsEnabled } from '../switch.js'
import { parseNotifications, parseWatch } from './parse.js'
import { DONE_MS, drawBand, monitorRow, type Monitor, type WatchState } from './view.js'

// Everything the mod holds for the session; a reload of the mod starts it over.
const state: {
  enabled: boolean
  monitors: Map<string, Monitor>
  hidden: boolean
  timer: ReturnType<EngineInterface['clock']['after']> | null
} = {
  // Off when a kill switch is set: every hook then passes through, and /sam:monitors falls to its command text.
  enabled: false,
  // By task id, in the order Claude started them.
  monitors: new Map(),
  hidden: false,
  timer: null,
}

// How long after its deadline a monitor still waits for the expiry notice before the band calls it expired: a monitor
// stopped without a notice would otherwise run in the band for ever.
const EXPIRY_GRACE_MS = 60_000
// The watch statuses that end a run other than well. A watcher exits 0 whatever the run's result.
const WATCH_ENDS = new Set(['failed', 'canceled', 'skipped', 'blocked'])

const isShown = (m: Monitor, now: number) => m.state !== 'completed' || now - m.endedAt! < DONE_MS

// Every second while a row has times that move or a completed row waits to leave: rereads the running watchers' state
// files, whose steps change between watch lines, and redraws.
async function tick($: EngineInterface) {
  state.timer = null
  const now = await $.clock.now()
  for (const [id, m] of state.monitors) {
    if (!isShown(m, now)) state.monitors.delete(id)
    else if (m.state === 'running' && !m.persistent && now > m.startedAt + m.timeoutMs + EXPIRY_GRACE_MS) {
      Object.assign(m, { state: 'expired', endedAt: m.startedAt + m.timeoutMs })
    } else if (m.state === 'running' && m.file) m.watch = (await readState($, m.file)) ?? m.watch
  }
  $.ui.invalidate('ui.render')
  // A Monitor that started during the awaits above already scheduled the next tick.
  if ([...state.monitors.values()].some((m) => m.state === 'running' || m.state === 'completed')) state.timer ??= $.clock.after(1000, () => tick($))
}

const setup: Hook<'session.start'> = async ($, e, next) => {
  state.enabled = await modsEnabled($)
  return next(e)
}

// A file the watcher rewrites on each change; one it cannot read leaves the last groups drawn.
async function readState($: EngineInterface, file: string): Promise<WatchState | null> {
  try {
    return JSON.parse(await $.fs.read(file))
  } catch {
    return null
  }
}

// Background commands and agents notify too; only the tasks track saw start are monitors.
const notice: Hook<'prompt.submit'> = async ($, e, next) => {
  if (!state.enabled) return next(e)
  const now = await $.clock.now()
  for (const n of parseNotifications(e.text)) {
    const m = n.id ? state.monitors.get(n.id) : undefined
    if (m?.state !== 'running') continue
    if (n.lines.length) Object.assign(m, { events: m.events + n.lines.length, last: n.lines.at(-1) })
    const watch = n.lines.map(parseWatch).filter(Boolean).at(-1)
    if (watch) {
      Object.assign(m, { last: watch.summary, watchStatus: watch.status, file: watch.file ?? m.file })
      m.watch = (m.file ? await readState($, m.file) : null) ?? m.watch
    }
    if (n.end) Object.assign(m, { state: n.end, endedAt: now, reason: n.reason })
    if (n.end === 'completed' && WATCH_ENDS.has(m.watchStatus ?? '')) Object.assign(m, { state: m.watchStatus, reason: null })
  }
  $.ui.invalidate('ui.render')
  return next(e)
}

// /sam:monitors shows or hides the band; `clear` drops the rows of the monitors that ended. The command is
// commands/monitors.md, whose text only runs when the mod is not loaded or a kill switch is set.
const command: Hook<'command.run'> = async ($, e, next) => {
  if (!state.enabled) return next(e)
  if (e.args.trim() === 'clear') {
    for (const [id, m] of state.monitors) if (m.state !== 'running') state.monitors.delete(id)
  } else {
    state.hidden = !state.hidden
  }
  $.ui.invalidate('ui.render')
  return {}
}

const end: Hook<'session.end'> = async ($, e, next) => {
  state.timer?.cancel()
  Object.assign(state, { monitors: new Map(), hidden: false, timer: null })
  return next(e)
}

// Every hook carries a matcher, so another mod in this module can hook the same event. The hooks whose event has a
// type per matcher, such as a tool's arguments, are written inline so TypeScript reads that type.
export function registerMonitorBand(on: On) {
  on('session.start', { isInteractive: [true, false] }, setup)

  on('tool.call', { tool: 'Monitor' }, async ($, e, next) => {
    if (!state.enabled) return next(e)
    const result = await next(e)
    // The types declare no result for Monitor; this is what it answers.
    const task = result?.result as { taskId?: string; timeoutMs: number; persistent?: boolean } | undefined
    if (result?.isError || !task?.taskId) return result
    // A monitor started again, as after an expiry, takes the place of the row it continues.
    for (const [id, m] of state.monitors) if (m.state !== 'running' && m.description === e.description) state.monitors.delete(id)
    state.monitors.set(task.taskId, {
      description: e.description,
      startedAt: await $.clock.now(),
      timeoutMs: task.timeoutMs,
      persistent: Boolean(task.persistent),
      events: 0,
      last: null,
      state: 'running',
      endedAt: null,
      reason: null,
    })
    $.ui.invalidate('ui.render')
    state.timer ??= $.clock.after(1000, () => tick($))
    return result
  })

  // A monitor that Claude stops with TaskStop sends the band no end notice, so its row leaves now.
  on('tool.call', { tool: 'TaskStop' }, async ($, e, next) => {
    if (!state.enabled) return next(e)
    const result = await next(e)
    if (!result?.isError && state.monitors.delete(result?.result?.task_id ?? '')) $.ui.invalidate('ui.render')
    return result
  })

  on('prompt.submit', { origin: { kind: 'task-notification' } }, notice)
  on('command.run', { command: 'sam:monitors' }, command)
  on('session.end', { reason: /^/ }, end)

  // The band above the prompt has one instance for every plugin, so the rows stack on top of what the rest of the
  // chain draws instead of replacing it.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)
    if (!state.enabled || state.hidden || e.props.hasSurvey) return below
    const now = await $.clock.now()
    const rows = [...state.monitors.values()].filter((m) => isShown(m, now)).map((m) => monitorRow(m, now))
    if (!rows.length) return below
    const ui = $.ui.resolve(e)
    return ui.Box({ flexDirection: 'column', children: [drawBand(ui, rows), below].filter(Boolean) })
  })
}
