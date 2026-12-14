import assert from 'node:assert/strict'
import { test } from 'node:test'
import { watch, watchLine } from './loop.mjs'

test('the event line carries the status, the summary and where the full state is', () => {
  const state = { title: 'Test #9 · feat: x', status: 'running', summary: '1/2 jobs done', kind: 'steps', steps: [] }
  assert.equal(watchLine(state, '/tmp/sam-watch/gh-1.json'), '[watch] running Test #9 · feat: x · 1/2 jobs done state=/tmp/sam-watch/gh-1.json')
})

// The watch loop with a scripted fetch: each poll takes the next answer, an Error is a failed poll.
async function runWatch(answers) {
  const lines = []
  const writes = []
  const code = await watch({
    fetch: () => {
      const a = answers.shift()
      if (a instanceof Error) throw a
      return a
    },
    write: (text) => writes.push(text),
    print: (line) => lines.push(line),
    sleep: async () => {},
    file: '/tmp/w/gh-1.json',
  })
  return { code, lines, writes }
}

const at = (status, summary) => ({ title: 'Test #1', status, summary, kind: 'steps', steps: [] })

test('a run found ended on the first poll is read again, so a rerun that GitHub has not shown yet is followed', async () => {
  const { code, lines } = await runWatch([at('success', '2/2 jobs done'), at('pending', '0/2 jobs done'), at('running', '1/2 jobs done'), at('success', '2/2 jobs done')])
  assert.equal(code, 0)
  assert.deepEqual(lines, ['[watch] pending Test #1 · 0/2 jobs done state=/tmp/w/gh-1.json', '[watch] success Test #1 · 2/2 jobs done state=/tmp/w/gh-1.json'])
})

test('a run tells Claude when the watch starts, when a job fails and when it ends; the band follows each job', async () => {
  const polls = [at('pending', '0/4 jobs done'), at('running', '1/4 jobs done'), at('running', '2/4 jobs done, failed: Lint'), at('running', '3/4 jobs done, failed: Lint'), at('failed', '4/4 jobs done, failed: Lint')]
  const { code, lines, writes } = await runWatch(polls)
  assert.equal(code, 0)
  assert.deepEqual(lines, [
    '[watch] pending Test #1 · 0/4 jobs done state=/tmp/w/gh-1.json',
    '[watch] running Test #1 · 2/4 jobs done, failed: Lint state=/tmp/w/gh-1.json',
    '[watch] failed Test #1 · 4/4 jobs done, failed: Lint state=/tmp/w/gh-1.json',
  ])
  assert.equal(writes.length, 5)
})

test('a run that has really ended is told once and the watch ends', async () => {
  const { code, lines } = await runWatch([at('failed', '2/2 jobs done, failed: Lint'), at('failed', '2/2 jobs done, failed: Lint')])
  assert.equal(code, 0)
  assert.deepEqual(lines, ['[watch] failed Test #1 · 2/2 jobs done, failed: Lint state=/tmp/w/gh-1.json'])
})

test('the watch rides out failed polls, and gives up after 5 in a row with the error as its last line', async () => {
  const down = () => Object.assign(new Error('gh failed'), { stderr: 'error connecting to api.github.com\n' })
  const ok = await runWatch([down(), down(), at('success', '1/1 jobs done'), at('success', '1/1 jobs done')])
  assert.equal(ok.code, 0)
  const failed = await runWatch([down(), down(), down(), down(), down()])
  assert.equal(failed.code, 1)
  assert.deepEqual(failed.lines, ['error connecting to api.github.com'])
})

test('a fetch may answer later, as an HTTP request does', async () => {
  const later = (state) => Promise.resolve(state)
  const { code, lines } = await runWatch([later(at('running', 'up')), later(at('success', 'up'))])
  assert.equal(code, 0)
  assert.deepEqual(lines, ['[watch] running Test #1 · up state=/tmp/w/gh-1.json', '[watch] success Test #1 · up state=/tmp/w/gh-1.json'])
})

test('a watch whose value reaches its target ends as a success', async () => {
  const value = (n) => ({ kind: 'value', title: 'compose rubicon', status: 'running', summary: `${n}/4 containers ready`, value: n, max: 4, target: 4 })
  const { code, lines, writes } = await runWatch([value(3), value(4), value(3)])
  assert.equal(code, 0)
  assert.deepEqual(lines, ['[watch] running compose rubicon · 3/4 containers ready state=/tmp/w/gh-1.json', '[watch] success compose rubicon · 4/4 containers ready state=/tmp/w/gh-1.json'])
  assert.equal(JSON.parse(writes.at(-1)).status, 'success')
})
