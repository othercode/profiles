// Helpers for the `steps` kind: work that moves through ordered steps, each with its items.
import { DONE } from './loop.mjs'

// A job allowed to fail counts as done, not as failed; a blocked one is not done.
export const summary = (leaves) => {
  const done = leaves.filter((l) => DONE.has(l.status) && l.status !== 'blocked').length
  const failed = leaves.filter((l) => l.status === 'failed' && !l.allowFailure).map((l) => l.name)
  return `${done}/${leaves.length} jobs done` + (failed.length ? ', failed: ' + failed.join(', ') : '')
}

// A step from its items: failed when an item that may not fail failed, done when every item is.
export function stepStatus(items) {
  const all = items.map((j) => (j.status === 'failed' && j.allowFailure ? 'success' : j.status))
  if (all.includes('failed')) return 'failed'
  if (all.includes('blocked')) return 'blocked'
  if (all.every((s) => s === 'skipped')) return 'skipped'
  if (all.every((s) => s === 'success' || s === 'skipped')) return 'success'
  if (all.every((s) => s === 'pending')) return 'pending'
  if (all.every((s) => DONE.has(s))) return 'canceled'
  return 'running'
}
