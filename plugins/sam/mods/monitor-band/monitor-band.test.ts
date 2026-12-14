import { expect, mock, test } from 'claude-code/testing'

const BAND = {
  plugin: 'sam',
  component: 'AbovePrompt',
  surface: 'terminal',
  viewport: { columns: 160, rows: 60 },
  props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 150, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

const MINUTE = 60_000

// The engine beneath the plugin: Monitor starts a task per call, Claude receives every prompt, and the rest of the
// band chain draws a line of its own.
function stubEngine(on, { persistent = false } = {}) {
  let tasks = 0
  const prompts: string[] = []
  on('tool.call', ($, e) => {
    if (e.tool === 'TaskStop') return { result: { message: 'Successfully stopped task', task_id: e.task_id, task_type: 'local_bash' }, text: '' }
    if (e.tool !== 'Monitor') return { result: {}, text: '' }
    tasks += 1
    return { result: { taskId: 'task' + tasks, timeoutMs: e.timeout_ms, persistent }, text: '' }
  })
  on('prompt.submit', ($, e) => {
    prompts.push(e.text)
    return { text: e.text }
  })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['drawn by Claude Code'] }))
  return prompts
}

// The texts Claude Code sends for a Monitor task, as captured from a session.
const event = (id: string, description: string, text: string) =>
  `<task-notification>\n<task-id>${id}</task-id>\n<summary>Monitor event: "${description}"</summary>\n<event>${text}</event>\nIf this event is something the user would act on now, send a PushNotification. Routine or benign output doesn't need one.\n</task-notification>`
const ended = (id: string, description: string, status: string, summary: string, text?: string) =>
  `<task-notification>\n<task-id>${id}</task-id>\n<tool-use-id>toolu_01</tool-use-id>\n<output-file>/tmp/tasks/${id}.output</output-file>\n<status>${status}</status>\n<summary>Monitor "${description}" ${summary}</summary>\n${text ? `<event>${text}</event>\n` : ''}</task-notification>`

const notify = ($, text: string) => $.prompt.submit({ text, origin: { kind: 'task-notification' } })

// The band's rows, one per line, or '' when the mod leaves the band to the rest of the chain.
async function bandText($) {
  const ui = await $.ui.mount(BAND)
  const lines: string[] = []
  const text = (n) => (typeof n === 'string' ? n : (n?.children ?? []).map(text).join(''))
  const collect = (n) => (n?.type === 'Text' ? lines.push(text(n)) : (n?.children ?? []).forEach(collect))
  collect(await ui.find({ type: 'Box' }))
  await ui.unmount()
  return lines.filter((l) => l !== 'drawn by Claude Code').join('\n')
}

async function startSession($, on, env = {}) {
  mock.env(on, env)
  on('session.start', () => ({ cwd: '/w' }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/w' })
}

for (const name of ['SAM_NO_HOOKS', 'SAM_NO_MODS']) {
  test(name + ' turns the monitor band off', async ($, on) => {
    const clock = mock.clock(on)
    stubEngine(on)
    on('command.run', () => ({ text: 'monitor band disabled' }))
    await startSession($, on, { [name]: '1' })

    await $.tool.call({ tool: 'Monitor', description: 'CI pipeline', command: 'watch.sh', timeout_ms: 30 * MINUTE })
    await clock.advance(MINUTE)
    expect(await bandText($)).toBe('')
    expect(await $.command.run({ command: 'sam:monitors', args: '' })).toEqual({ text: 'monitor band disabled' })
  })
}

test('a monitor is a running row with its last event, then a completed row that leaves after a minute', async ($, on) => {
  const clock = mock.clock(on)
  const prompts = stubEngine(on)
  await startSession($, on)
  expect(await bandText($)).toBe('')

  await $.tool.call({ tool: 'Monitor', description: 'CI pipeline', command: 'watch.sh', timeout_ms: 30 * MINUTE })
  expect(await bandText($)).toBe('watch · ● CI pipeline · 0 events · 0s · expires in 30m')

  await clock.advance(70_000)
  await notify($, event('task1', 'CI pipeline', 'build passed'))
  expect(await bandText($)).toBe('watch · ● CI pipeline · 1 event · 1m10s · expires in 29m · build passed')

  // Other background tasks notify too; they are not monitors this band started with.
  await notify($, ended('other', 'npm test', 'completed', 'stream ended'))
  expect(await bandText($)).toBe('watch · ● CI pipeline · 1 event · 1m10s · expires in 29m · build passed')

  await clock.advance(50_000)
  await notify($, ended('task1', 'CI pipeline', 'completed', 'stream ended', 'test passed'))
  expect(await bandText($)).toBe('watch · ✓ CI pipeline · done in 2m00s · test passed')

  // The band only reads: Claude receives every notification as it was sent.
  expect(prompts).toHaveLength(3)
  expect(prompts[0]).toBe(event('task1', 'CI pipeline', 'build passed'))

  await clock.advance(MINUTE)
  expect(await bandText($)).toBe('')
})

test('failed and expired monitors stay until /sam:monitors clear', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'deploy', command: 'deploy.sh', timeout_ms: 30 * MINUTE })
  await $.tool.call({ tool: 'Monitor', description: 'tail log', command: 'tail -f log', timeout_ms: MINUTE })
  await clock.advance(30_000)
  await notify($, ended('task1', 'deploy', 'failed', 'script failed (exit 1)'))
  await notify($, event('task2', 'tail log', 'Traceback (most recent call last)'))
  await clock.advance(30_000)
  await notify($, event('task2', 'tail log', '[Monitor expired after 60s with 1 event delivered. Re-arm it if you still need the watch.]'))
  const finished = ['watch · ✗ deploy · failed after 30s · script failed (exit 1)', 'watch · ◌ tail log · expired after 1m00s · Traceback (most recent call last)'].join('\n')
  expect(await bandText($)).toBe(finished)

  await clock.advance(10 * MINUTE)
  expect(await bandText($)).toBe(finished)

  await $.command.run({ command: 'sam:monitors', args: 'clear' })
  expect(await bandText($)).toBe('')
})

test('a persistent monitor has no expiry', async ($, on) => {
  mock.clock(on)
  stubEngine(on, { persistent: true })
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'errors in app.log', command: 'tail -f app.log', timeout_ms: 30 * MINUTE })
  expect(await bandText($)).toBe('watch · ● errors in app.log · 0 events · 0s')
})

test('the band stacks above the rest of the chain, and /sam:monitors hides and shows it', async ($, on) => {
  mock.clock(on)
  stubEngine(on)
  await startSession($, on)
  await $.tool.call({ tool: 'Monitor', description: 'CI pipeline', command: 'watch.sh', timeout_ms: 30 * MINUTE })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: 'drawn by Claude Code' })).toBeDefined()
  await ui.unmount()

  await $.command.run({ command: 'sam:monitors', args: '' })
  expect(await bandText($)).toBe('')
  await $.command.run({ command: 'sam:monitors', args: '' })
  expect(await bandText($)).toBe('watch · ● CI pipeline · 0 events · 0s · expires in 30m')
})

test('a steps monitor draws its steps in one chain, each in the color of its status', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  const files: Record<string, string> = {}
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: 30 * MINUTE })
  // A queued run has no steps yet: the row shows the watch line's summary.
  files['/tmp/w/gh-1.json'] = JSON.stringify({ title: 'Test #9 · feat: x', status: 'pending', summary: '0/0 jobs done', kind: 'steps', steps: [] })
  await notify($, event('task1', 'CI sam', '[watch] pending Test #9 · feat: x · 0/0 jobs done state=/tmp/w/gh-1.json'))
  expect(await bandText($)).toBe('watch · ● CI sam · 1 event · 0s · expires in 30m · Test #9 · feat: x · 0/0 jobs done')

  const steps = [
    { name: 'Lint', status: 'success', items: [] },
    { name: 'Validate', status: 'running', items: [{ name: 'Set up job', status: 'success' }, { name: 'Test mods', status: 'running' }] },
    { name: 'Deploy', status: 'pending', items: [] },
  ]
  files['/tmp/w/gh-1.json'] = JSON.stringify({ title: 'Test #9 · feat: x', status: 'running', summary: '1/3 jobs done', kind: 'steps', steps })
  await notify($, event('task1', 'CI sam', '[watch] running Test #9 · feat: x · 1/3 jobs done state=/tmp/w/gh-1.json'))
  expect(await bandText($)).toBe('watch · ● CI sam · ✓ Lint ● Validate (Test mods) ○ Deploy · 0s · expires in 30m')

  // The watcher exits 0 when the run ends; a failed run still reads as failed and stays.
  steps[1] = { name: 'Validate', status: 'failed', items: [{ name: 'Set up job', status: 'success' }, { name: 'Test mods', status: 'failed' }] }
  steps[2] = { name: 'Deploy', status: 'skipped', items: [] }
  files['/tmp/w/gh-1.json'] = JSON.stringify({ title: 'Test #9 · feat: x', status: 'failed', summary: '3/3 jobs done, failed: Validate', kind: 'steps', steps })
  await clock.advance(MINUTE)
  await notify($, ended('task1', 'CI sam', 'completed', 'stream ended', '[watch] failed Test #9 · feat: x · 3/3 jobs done, failed: Validate state=/tmp/w/gh-1.json'))
  const failed = 'watch · ✗ CI sam · ✓ Lint ✗ Validate (Test mods) – Deploy · failed after 1m00s'
  expect(await bandText($)).toBe(failed)
  await clock.advance(10 * MINUTE)
  expect(await bandText($)).toBe(failed)
})

test('lines that Monitor batches into one event count one by one, and the last line and last watch line win', async ($, on) => {
  mock.clock(on)
  stubEngine(on)
  const files: Record<string, string> = {}
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'errors in app.log', command: 'tail -f app.log', timeout_ms: 30 * MINUTE })
  await notify($, event('task1', 'errors in app.log', 'ERROR worker 3 lost connection\nERROR retrying in 5s\nValueError: invalid key\n'))
  expect(await bandText($)).toBe('watch · ● errors in app.log · 3 events · 0s · expires in 30m · ValueError: invalid key')

  await $.tool.call({ tool: 'Monitor', description: 'CI toolkit', command: 'node watch.mjs gitlab.pipeline 42', timeout_ms: 30 * MINUTE })
  files['/tmp/w/gl-42.json'] = JSON.stringify({ title: 'pipeline #42 · master', status: 'failed', summary: '5/9 jobs done, failed: test-mods', kind: 'steps', steps: [{ name: 'test', status: 'failed', items: [{ name: 'test-mods', status: 'failed' }] }] })
  await notify($, event('task2', 'CI toolkit', '[watch] running pipeline #42 · master · 4/9 jobs done state=/tmp/w/gl-41.json\n[watch] failed pipeline #42 · master · 5/9 jobs done, failed: test-mods state=/tmp/w/gl-42.json'))
  await notify($, ended('task2', 'CI toolkit', 'completed', 'stream ended'))
  expect((await bandText($)).split('\n')[1]).toBe('watch · ✗ CI toolkit · ✗ test (test-mods) · failed after 0s')
})

test('a watch that ends canceled or blocked keeps that state, and a state path may hold spaces', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  const files: Record<string, string> = {}
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI a', command: 'node watch.mjs github.run 1', timeout_ms: 30 * MINUTE })
  await $.tool.call({ tool: 'Monitor', description: 'CI b', command: 'node watch.mjs gitlab.pipeline 2', timeout_ms: 30 * MINUTE })
  files['/tmp/my dir/gh-1.json'] = JSON.stringify({ title: 'Test #1', status: 'canceled', summary: '1/2 jobs done', kind: 'steps', steps: [{ name: 'Lint', status: 'canceled', items: [] }] })
  await clock.advance(MINUTE)
  await notify($, ended('task1', 'CI a', 'completed', 'stream ended', '[watch] canceled Test #1 · 1/2 jobs done state=/tmp/my dir/gh-1.json'))
  await notify($, ended('task2', 'CI b', 'completed', 'stream ended', '[watch] blocked pipeline #2 · master · 3/4 jobs done'))
  // A watch line with no state file keeps the row of an events monitor: the summary is the last line.
  const rows = ['watch · ■ CI a · ■ Lint · canceled after 1m00s', 'watch · ■ CI b · blocked after 1m00s · pipeline #2 · master · 3/4 jobs done'].join('\n')
  expect(await bandText($)).toBe(rows)
  await clock.advance(10 * MINUTE)
  expect(await bandText($)).toBe(rows)
})

test('a monitor started again with the same description replaces the row of the one that ended', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: MINUTE })
  await clock.advance(MINUTE)
  await notify($, event('task1', 'CI sam', '[Monitor expired after 60s with 0 events delivered. Re-arm it if you still need the watch.]'))
  expect(await bandText($)).toBe('watch · ◌ CI sam · expired after 1m00s')

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: MINUTE })
  expect(await bandText($)).toBe('watch · ● CI sam · 0 events · 0s · expires in 1m')
})

test('an expiry batched after output still ends the monitor, and a monitor never told it ended expires on its own', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'tail log', command: 'tail -f log', timeout_ms: MINUTE })
  await clock.advance(MINUTE)
  await notify($, event('task1', 'tail log', 'ok\n[Monitor expired after 60s with 1 event delivered. Re-arm it if you still need the watch.]'))
  expect(await bandText($)).toBe('watch · ◌ tail log · expired after 1m00s · ok')

  await $.tool.call({ tool: 'Monitor', description: 'errors in app.log', command: 'tail -f app.log', timeout_ms: MINUTE })
  await clock.advance(3 * MINUTE)
  expect(await bandText($)).toBe(['watch · ◌ tail log · expired after 1m00s · ok', 'watch · ◌ errors in app.log · expired after 1m00s'].join('\n'))
})

test('a line that quotes the notification tags does not end the monitor', async ($, on) => {
  mock.clock(on)
  stubEngine(on)
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'tail log', command: 'tail -f log', timeout_ms: 30 * MINUTE })
  await notify($, event('task1', 'tail log', 'payload <status>failed</status>'))
  expect(await bandText($)).toBe('watch · ● tail log · 1 event · 0s · expires in 30m · payload <status>failed</status>')
})

test('the band rereads a running watch state file, so the steps of a job move between watch lines', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  const files: Record<string, string> = {}
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: 30 * MINUTE })
  const state = (step: string) => JSON.stringify({ title: 'Test #1', status: 'running', summary: '0/1 jobs done', kind: 'steps', steps: [{ name: 'Validate', status: 'running', items: [{ name: step, status: 'running' }] }] })
  files['/tmp/w/gh-1.json'] = state('Checkout')
  await notify($, event('task1', 'CI sam', '[watch] running Test #1 · 0/1 jobs done state=/tmp/w/gh-1.json'))
  expect(await bandText($)).toBe('watch · ● CI sam · ● Validate (Checkout) · 0s · expires in 30m')

  files['/tmp/w/gh-1.json'] = state('Test mods')
  await clock.advance(1000)
  expect(await bandText($)).toBe('watch · ● CI sam · ● Validate (Test mods) · 1s · expires in 30m')
})

test('a Monitor call that errors is not tracked', async ($, on) => {
  mock.clock(on)
  on('tool.call', () => ({ result: {}, text: 'Monitor failed to start', isError: true }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['drawn by Claude Code'] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'watch.sh', timeout_ms: 30 * MINUTE })
  expect(await bandText($)).toBe('')
})

test('session end drops every row', async ($, on) => {
  mock.clock(on)
  stubEngine(on)
  on('session.end', ($, e) => ({ sessionId: e.sessionId }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'watch.sh', timeout_ms: 30 * MINUTE })
  await $.session.end({ reason: 'clear', sessionId: 's1', resume: {} })
  expect(await bandText($)).toBe('')
})

test('a monitor that Claude stops leaves the band at once, and the others stay', async ($, on) => {
  mock.clock(on)
  stubEngine(on)
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'health rubicon', command: 'watch.sh', timeout_ms: 2 * MINUTE })
  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'watch.sh', timeout_ms: 30 * MINUTE })
  await $.tool.call({ tool: 'TaskStop', task_id: 'task1' })
  expect(await bandText($)).toBe('watch · ● CI sam · 0 events · 0s · expires in 30m')
})

test('a Monitor started while the band rereads a state file does not start a second refresh', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  let reads = 0
  // The test's own $, the engine's: a hook's $ calls only what sits beneath it.
  on('fs.read', async () => {
    reads += 1
    // The first refresh's read: Claude starts another monitor while the band waits for the file.
    if (reads === 2) await $.tool.call({ tool: 'Monitor', description: 'tail log', command: 'tail -f log', timeout_ms: 30 * MINUTE })
    return { value: JSON.stringify({ title: 'Test #1', status: 'running', summary: '0/1 jobs done', kind: 'steps', steps: [] }) }
  })
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: 30 * MINUTE })
  await notify($, event('task1', 'CI sam', '[watch] running Test #1 · 0/1 jobs done state=/tmp/w/gh-1.json'))
  await clock.advance(1000)
  const before = reads
  await clock.advance(10_000)
  expect(await bandText($)).toContain("tail log")
  // One read of the one state file a second.
  expect(reads - before).toBe(10)
})

test('a run title that holds " state=" keeps its state file', async ($, on) => {
  mock.clock(on)
  stubEngine(on)
  const files: Record<string, string> = { '/tmp/w/gh-1.json': JSON.stringify({ title: 't', status: 'running', summary: 's', kind: 'steps', steps: [{ name: 'Lint', status: 'running', items: [] }] }) }
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: 30 * MINUTE })
  await notify($, event('task1', 'CI sam', '[watch] running fix: keep state=x out · 0/1 jobs done state=/tmp/w/gh-1.json'))
  expect(await bandText($)).toBe('watch · ● CI sam · ● Lint · 0s · expires in 30m')
})

test('a steps monitor that ends well shows only its chain and time', async ($, on) => {
  const clock = mock.clock(on)
  stubEngine(on)
  const files: Record<string, string> = { '/tmp/w/gh-1.json': JSON.stringify({ title: 't', status: 'success', summary: '1/1 jobs done', kind: 'steps', steps: [{ name: 'Lint', status: 'success', items: [] }] }) }
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)

  await $.tool.call({ tool: 'Monitor', description: 'CI sam', command: 'node watch.mjs github.run 1', timeout_ms: 30 * MINUTE })
  await clock.advance(MINUTE)
  await notify($, ended('task1', 'CI sam', 'completed', 'stream ended', '[watch] success t · 1/1 jobs done state=/tmp/w/gh-1.json'))
  expect(await bandText($)).toBe('watch · ✓ CI sam · ✓ Lint · done in 1m00s')
})

// A persistent watcher whose state file the test sets before each watch line.
async function watchKind($, on, description: string, file: object) {
  stubEngine(on, { persistent: true })
  const files: Record<string, string> = { '/tmp/w/s.json': JSON.stringify(file) }
  on('fs.read', ($, e) => ({ value: files[e.path] }))
  await startSession($, on)
  await $.tool.call({ tool: 'Monitor', description, command: 'watch.sh', timeout_ms: 30 * MINUTE })
  await notify($, event('task1', description, `[watch] running ${(file as { summary: string }).summary} state=/tmp/w/s.json`))
  return files
}

test('an events state file names its counts by level, and a kind the band does not know reads as events', async ($, on) => {
  mock.clock(on)
  const files = await watchKind($, on, 'errors in deploy.log', { kind: 'events', title: 'deploy.log', status: 'running', summary: 'ValueError: invalid key', counts: { error: 4, warn: 1, info: 0 } })
  expect(await bandText($)).toBe('watch · ● errors in deploy.log · 4 errors, 1 warn · 0s · ValueError: invalid key')

  files['/tmp/w/s.json'] = JSON.stringify({ kind: 'gauge', title: 't', status: 'running', summary: 'something new' })
  await notify($, event('task1', 'errors in deploy.log', '[watch] running something new state=/tmp/w/s.json'))
  expect(await bandText($)).toBe('watch · ● errors in deploy.log · 2 events · 0s · something new')
})

test('a state monitor shows its value, how long it holds and how often it changed', async ($, on) => {
  const clock = mock.clock(on)
  const since = new Date(clock.now()).toISOString()
  const changes = [{ value: 'down', at: since }, { value: 'up', at: since }]
  await clock.advance(3 * MINUTE)
  await watchKind($, on, 'health rubicon', { kind: 'state', title: 'http://localhost', status: 'running', summary: 'up', value: 'up', ok: true, since, changes })
  expect(await bandText($)).toBe('watch · ● health rubicon · up for 3m00s · 0s · 2 changes')
})

test('a value monitor shows its share of the maximum, its history and its last change', async ($, on) => {
  mock.clock(on)
  const files = await watchKind($, on, 'Showers', { kind: 'value', title: 'context', status: 'running', summary: '134.4k / 200k', value: 134400, max: 200000, history: [30000, 36100, 134400] })
  expect(await bandText($)).toBe('watch · ● Showers · 67% · 134.4k / 200k · ▁▁█ · ▲ +98.3k · 0s')

  files['/tmp/w/s.json'] = JSON.stringify({ kind: 'value', title: 'queue', status: 'running', summary: '1.2k jobs', value: 1240, unit: 'jobs', history: [2000, 1240] })
  await notify($, event('task1', 'Showers', '[watch] running 1.2k jobs state=/tmp/w/s.json'))
  expect(await bandText($)).toBe('watch · ● Showers · 1.2k jobs · █▁ · ▼ -760 · 0s')

  // A target other than the maximum shows where the value goes.
  files['/tmp/w/s.json'] = JSON.stringify({ kind: 'value', title: 'queue', status: 'running', summary: '1.2k jobs', value: 1240, unit: 'jobs', target: 0, history: [2000, 1240] })
  await notify($, event('task1', 'Showers', '[watch] running 1.2k jobs to 0 state=/tmp/w/s.json'))
  expect(await bandText($)).toBe('watch · ● Showers · 1.2k jobs → 0 · █▁ · ▼ -760 · 0s')
})
