// HTTP adapters.
import { holding } from '../state.mjs'

// A URL that does not answer in this time is down.
const TIMEOUT_MS = 10_000

// The answer's status code, or why there was none; a URL that does not answer is a state, not a failed poll.
export async function fetchHttpHealth(url) {
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) })
    return { code: res.status }
  } catch (err) {
    return { error: err.cause?.code ?? err.cause?.message ?? err.name }
  }
}

export function fromHttpHealthState(url, answer, prev, at) {
  const value = answer.code >= 200 && answer.code < 400 ? 'up' : 'down'
  return { kind: 'state', title: url, status: 'running', summary: `${value} · ${answer.code ?? answer.error}`, value, ok: value === 'up', ...holding(prev, value, at) }
}

export const httpHealth = {
  usage: '<url>',
  parse: ([url]) => {
    if (!/^https?:\/\//.test(url ?? '')) throw new Error('the url is http or https')
    return { url }
  },
  name: ({ url }) => url,
  fetch: async ({ url }, prev) => fromHttpHealthState(url, await fetchHttpHealth(url), prev, new Date().toISOString()),
}
