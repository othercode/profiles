// What a Monitor task's notifications say. Claude Code sends <task-notification> blocks with the <task-id>, an
// <event> with the lines the script printed, and a <status> once the script ends. Pure: no $.

const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? null

// An expiry has no status: it arrives as an event.
const EXPIRED = /^\[Monitor expired after /
const EVENT = /<event>[\s\S]*?<\/event>/

// One notice per block: { id, lines, end, reason }. lines are the event's lines that are not blank: Monitor batches the
// lines a script prints within 200 ms into one event. end is null while the task runs, then `completed`, `failed`,
// `expired` or the status Claude Code sends; reason is what the summary says after the description, as
// `script failed (exit 1)`.
export type Notice = { id: string | null; lines: string[]; end: string | null; reason: string | null }

export function parseNotifications(text: string): Notice[] {
  return [...text.matchAll(/<task-notification>[\s\S]*?<\/task-notification>/g)].map(([block]) => {
    const id = tag(block, 'task-id')
    const lines = (tag(block, 'event') ?? '').split('\n').filter((l) => l.trim())
    // The status and summary are read outside the event: a line the script printed may quote the same tags.
    const rest = block.replace(EVENT, '')
    // The expiry notice may come batched after the script's last lines.
    if (lines.some((l) => EXPIRED.test(l))) return { id, lines: lines.filter((l) => !EXPIRED.test(l)), end: 'expired', reason: null }
    const reason = tag(rest, 'summary')?.match(/^Monitor ".*" (.*)$/)?.[1] ?? null
    return { id, lines, end: tag(rest, 'status'), reason }
  })
}

// A watcher's event, `[watch] <status> <summary> state=<file>`: the run's status, the summary Claude reads and the
// file with every job (skills/using-monitors/scripts/watch.mjs). null for any other event.
export type Watch = { status: string; summary: string; file: string | null }

export function parseWatch(line: string): Watch | null {
  const m = line.match(/^\[watch\] (\S+) (.*)$/)
  if (!m) return null
  const status = m[1]!
  const rest = m[2]!
  // The file comes last, so a summary may hold ` state=` too.
  const at = rest.lastIndexOf(' state=')
  return at === -1 ? { status, summary: rest, file: null } : { status, summary: rest.slice(0, at), file: rest.slice(at + 7) }
}
