import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { dur, pct, readTranscript, render } from './statusline.mjs'

const NOW = Date.parse('2026-10-21T12:00:00Z')
const H = 3_600_000

test('dur picks days, hours or minutes', () => {
  assert.equal(dur(5 * 60_000), '5m')
  assert.equal(dur(5 * H + 39 * 60_000), '5h39m')
  assert.equal(dur(8 * 24 * H + 22 * H), '8d22h')
  assert.equal(dur(-1), '0m')
})

test('pct turns yellow at 60 and red at 75', () => {
  assert.match(pct(59), /\[32m59%/)
  assert.match(pct(60), /\[33m60%/)
  assert.match(pct(75), /\[31m75%/)
})

test('render shows every field', () => {
  const input = {
    cwd: '/nonexistent/webshare',
    model: { display_name: 'Opus 5.5' },
    effort: { level: 'high' },
    context_window: { used_percentage: 42 },
    rate_limits: {
      five_hour: { used_percentage: 3, resets_at: NOW / 1000 + 2 * 3600 },
      seven_day: { used_percentage: 5, resets_at: '2026-10-25T12:00:00Z' },
    },
  }
  const out = render(input, { start: NOW - 22 * H, count: 5, last: NOW - H }, NOW).replace(/\x1b\[\d+m/g, '')
  assert.equal(
    out,
    'working on: /nonexistent/webshare\nOpus 5.5 · high │ ctx 42% │ session 22h0m · compacted 1h0m ago, 5 times │ 5h 3% resets 2h0m │ week 5% resets 4d0h',
  )
})

test('render leaves out what it does not have', () => {
  const out = render({ cwd: '/x/y', model: { display_name: 'Sonnet 5.5' } }, { start: NOW - 60_000, count: 0 }, NOW)
  assert.equal(out, 'working on: /x/y\nSonnet 5.5 │ session 1m')
  const once = render({ cwd: '/x/y', model: { display_name: 'S' } }, { start: NOW - H, count: 1, last: NOW - 60_000 }, NOW)
  assert.match(once, /compacted 1m ago, once$/)
})

test('readTranscript counts real boundaries only', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'statusline-')), 't.jsonl')
  writeFileSync(path, [
    '{"type":"last-prompt","timestamp":null}',
    '{"type":"user","timestamp":"2026-10-20T08:00:00.000Z"}',
    '{"type":"system","subtype":"compact_boundary","timestamp":"2026-10-20T09:00:00.000Z"}',
    '{"type":"system","timestamp":"2026-10-20T10:00:00.000Z","subtype":"compact_boundary"}',
    '{"type":"user","message":"{\\"subtype\\":\\"compact_boundary\\"}","timestamp":"2026-10-20T11:00:00.000Z"}',
  ].join('\n'))
  assert.deepEqual(readTranscript(path), {
    start: Date.parse('2026-10-20T08:00:00Z'),
    count: 2,
    last: Date.parse('2026-10-20T10:00:00Z'),
  })
  assert.deepEqual(readTranscript(join(tmpdir(), 'missing.jsonl')), {})
})

test('render shortens home and adds repo:branch inside git', () => {
  const cwd = import.meta.dirname
  const out = render({ cwd, model: { display_name: 'S' } }, {}, NOW)
  const shown = cwd.replace(homedir(), '~')
  assert.match(out.split('\n')[0], new RegExp(`^working on: ${shown} · [^:]+:\\S+$`))
})

test('the script runs from a path with spaces or through a symlink', () => {
  const dir = mkdtempSync(join(tmpdir(), 'status line '))
  mkdirSync(join(dir, 'a b'))
  const copy = join(dir, 'a b', 'statusline.mjs')
  copyFileSync(new URL('./statusline.mjs', import.meta.url), copy)
  symlinkSync(copy, join(dir, 'link.mjs'))
  for (const path of [copy, join(dir, 'link.mjs')]) {
    const out = spawnSync(process.execPath, [path], { input: JSON.stringify({ model: { display_name: 'Opus' }, cwd: dir }), encoding: 'utf8' })
    assert.equal(out.status, 0, out.stderr)
    assert.match(out.stdout, /Opus/, path)
  }
})
