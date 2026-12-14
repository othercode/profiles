// Helpers for the `value` kind: a number that moves, toward a maximum or over time.

// The band draws the last 8 values.
const HISTORY = 8

// The values the number took, carried over from the previous state: a new one only when it changes, so the sparkline
// shows changes and not polls.
export function history(prev, value) {
  if (!prev) return [value]
  if (prev.value === value) return prev.history
  return [...prev.history, value].slice(-HISTORY)
}

// The `target` field for `--until max` or `--until <n>`: none when the watch has no end.
export const target = (until, max) => (until === undefined || until === null ? {} : { target: until === 'max' ? max : until })

// `--until max` or `--until <n>` from a watcher's arguments.
export function parseUntil(args) {
  const at = args.indexOf('--until')
  if (at === -1) return null
  const until = args[at + 1]
  if (until === 'max') return until
  if (!/^\d+$/.test(until ?? '')) throw new Error('--until takes max or a number')
  return Number(until)
}
