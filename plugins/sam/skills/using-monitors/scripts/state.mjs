// Helpers for the `state` kind: a value that flips, such as up or down.

// The last changes a state file keeps.
const CHANGES = 10

// Since when the value holds and its last changes, carried over from the previous state; the first value read is not
// a change.
export function holding(prev, value, at) {
  if (!prev) return { since: at, changes: [] }
  if (prev.value === value) return { since: prev.since, changes: prev.changes }
  return { since: at, changes: [...prev.changes, { value, at }].slice(-CHANGES) }
}
