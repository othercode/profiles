import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromHttpHealthState, httpHealth } from './http.mjs'

const at = (min) => new Date(Date.UTC(2026, 9, 22, 10, min)).toISOString()

test('a URL is up while it answers 2xx or 3xx, and the state keeps since when and how often it changed', () => {
  const up = fromHttpHealthState('http://localhost', { code: 200 }, null, at(0))
  assert.deepEqual(up, { kind: 'state', title: 'http://localhost', status: 'running', summary: 'up · 200', value: 'up', ok: true, since: at(0), changes: [] })
  assert.deepEqual(fromHttpHealthState('http://localhost', { code: 302 }, up, at(1)).since, at(0))

  const down = fromHttpHealthState('http://localhost', { code: 503 }, up, at(2))
  assert.deepEqual([down.value, down.ok, down.summary, down.since, down.changes], ['down', false, 'down · 503', at(2), [{ value: 'down', at: at(2) }]])
  const refused = fromHttpHealthState('http://localhost', { error: 'ECONNREFUSED' }, down, at(3))
  assert.deepEqual([refused.summary, refused.since, refused.changes.length], ['down · ECONNREFUSED', at(2), 1])
})

test('http.health takes an http or https URL', () => {
  assert.deepEqual(httpHealth.parse(['https://example.com/up']), { url: 'https://example.com/up' })
  assert.equal(httpHealth.name({ url: 'https://example.com/up' }), 'https://example.com/up')
  assert.throws(() => httpHealth.parse(['ftp://example.com']), /http or https/)
})
