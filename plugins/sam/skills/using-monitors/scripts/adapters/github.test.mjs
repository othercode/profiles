import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromGitHubRunSteps, githubRun } from './github.mjs'

const step = (name, status, conclusion = '') => ({ name, status, conclusion })

test('a GitHub run is one group per job, with its steps as items', () => {
  const run = {
    status: 'in_progress',
    conclusion: '',
    displayTitle: 'feat(loadout): add monitor band',
    workflowName: 'Test',
    number: 9,
    url: 'https://github.com/o/r/actions/runs/1',
    jobs: [
      { name: 'Lint', status: 'completed', conclusion: 'success', steps: [step('Lint markdown', 'completed', 'success')] },
      { name: 'Validate', status: 'in_progress', conclusion: '', steps: [step('Install Claude Code', 'in_progress'), step('Test mods', 'queued')] },
      { name: 'Deploy', status: 'completed', conclusion: 'skipped', steps: [] },
    ],
  }
  assert.deepEqual(fromGitHubRunSteps(run), {
    title: 'Test #9 · feat(loadout): add monitor band',
    url: 'https://github.com/o/r/actions/runs/1',
    status: 'running',
    summary: '2/3 jobs done',
    kind: 'steps',
    steps: [
      { name: 'Lint', status: 'success', items: [{ name: 'Lint markdown', status: 'success' }] },
      { name: 'Validate', status: 'running', items: [{ name: 'Install Claude Code', status: 'running' }, { name: 'Test mods', status: 'pending' }] },
      { name: 'Deploy', status: 'skipped', items: [] },
    ],
  })
  const failed = { ...run, status: 'completed', conclusion: 'failure', jobs: [run.jobs[0], { ...run.jobs[1], status: 'completed', conclusion: 'failure' }] }
  assert.equal(fromGitHubRunSteps(failed).status, 'failed')
  assert.equal(fromGitHubRunSteps(failed).summary, '2/2 jobs done, failed: Validate')
})
test('GitHub results map to what they mean for the user', () => {
  const run = (status, conclusion) => fromGitHubRunSteps({ status, conclusion, displayTitle: 't', workflowName: 'w', number: 1, url: 'u', jobs: [] }).status
  assert.equal(run('completed', 'cancelled'), 'canceled')
  assert.equal(run('completed', 'neutral'), 'skipped')
  assert.equal(run('completed', 'stale'), 'skipped')
  assert.equal(run('completed', 'timed_out'), 'failed')
  // A waiting run may go on by itself (a wait timer), so the watch goes on; a job that waits shows it.
  assert.equal(run('waiting', ''), 'pending')
  const job = { name: 'deploy', status: 'waiting', conclusion: '', steps: [] }
  assert.equal(fromGitHubRunSteps({ status: 'waiting', conclusion: '', displayTitle: 't', workflowName: 'w', number: 1, url: 'u', jobs: [job] }).steps[0].status, 'blocked')
  // Only the approval of a first-time contributor's run ends the watch.
  assert.equal(run('completed', 'action_required'), 'blocked')
  assert.equal(run('queued', ''), 'pending')
})
test('the setup and teardown steps GitHub adds to every job are left out', () => {
  const steps = ['Set up job', 'Initialize containers', 'Checkout', 'Post Checkout', 'Stop containers', 'Complete job'].map((name) => step(name, 'in_progress'))
  const run = { status: 'in_progress', conclusion: '', displayTitle: 't', workflowName: 'w', number: 1, url: 'u', jobs: [{ name: 'Lint', status: 'in_progress', conclusion: '', steps }] }
  assert.deepEqual(fromGitHubRunSteps(run).steps[0].items, [{ name: 'Checkout', status: 'running' }])
})

test('github.run takes a run id and an optional repository, and names its state file after the run', () => {
  assert.deepEqual(githubRun.parse(['123']), { id: '123', repo: null })
  assert.deepEqual(githubRun.parse(['123', '--repo', 'o/r']), { id: '123', repo: 'o/r' })
  assert.equal(githubRun.name({ id: '123' }), '123')
  assert.throws(() => githubRun.parse(['--repo', 'o/r']), /run id/)
})
