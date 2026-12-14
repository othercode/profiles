import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromGitLabPipelineSteps, gitlabPipeline } from './gitlab.mjs'

test('a GitLab pipeline is one group per stage in run order, with its jobs as items', () => {
  const pipeline = { id: 42, status: 'running', ref: 'master', web_url: 'https://gitlab.com/g/p/-/pipelines/42' }
  // The jobs API lists the newest job first.
  const jobs = [
    { id: 5, name: 'deploy', stage: 'deploy', status: 'manual', allow_failure: false },
    { id: 4, name: 'test-mods', stage: 'test', status: 'running', allow_failure: false },
    { id: 3, name: 'test-scripts', stage: 'test', status: 'pending', allow_failure: false },
    { id: 2, name: 'markdown-lint', stage: 'validate', status: 'failed', allow_failure: true },
    { id: 1, name: 'validate-json', stage: 'validate', status: 'success', allow_failure: false },
  ]
  assert.deepEqual(fromGitLabPipelineSteps(pipeline, jobs), {
    title: 'pipeline #42 · master',
    url: 'https://gitlab.com/g/p/-/pipelines/42',
    status: 'running',
    summary: '2/5 jobs done',
    kind: 'steps',
    steps: [
      // A job allowed to fail shows its failure without failing its stage.
      { name: 'validate', status: 'success', items: [{ name: 'validate-json', status: 'success' }, { name: 'markdown-lint', status: 'failed' }] },
      { name: 'test', status: 'running', items: [{ name: 'test-scripts', status: 'pending' }, { name: 'test-mods', status: 'running' }] },
      { name: 'deploy', status: 'pending', items: [{ name: 'deploy', status: 'pending' }] },
    ],
  })
  const failed = fromGitLabPipelineSteps({ ...pipeline, status: 'failed' }, [{ id: 1, name: 'validate-json', stage: 'validate', status: 'failed', allow_failure: false }])
  assert.equal(failed.status, 'failed')
  assert.equal(failed.summary, '1/1 jobs done, failed: validate-json')
})

test('a GitLab pipeline that waits for a manual job is blocked, not pending', () => {
  const jobs = [{ id: 1, name: 'build', stage: 'build', status: 'success', allow_failure: false }, { id: 2, name: 'deploy', stage: 'deploy', status: 'manual', allow_failure: false }]
  const state = fromGitLabPipelineSteps({ id: 7, status: 'manual', ref: 'master', web_url: 'u' }, jobs)
  assert.equal(state.status, 'blocked')
  assert.equal(state.summary, '1/2 jobs done')
  assert.deepEqual(state.steps[1], { name: 'deploy', status: 'blocked', items: [{ name: 'deploy', status: 'blocked' }] })
})

test('an optional manual job of a finished GitLab pipeline reads as skipped, not as work to wait for', () => {
  const jobs = [{ id: 1, name: 'build', stage: 'build', status: 'success', allow_failure: false }, { id: 2, name: 'deploy-prod', stage: 'deploy', status: 'manual', allow_failure: true }]
  const state = fromGitLabPipelineSteps({ id: 8, status: 'success', ref: 'master', web_url: 'u' }, jobs)
  assert.equal(state.summary, '2/2 jobs done')
  assert.deepEqual(state.steps[1], { name: 'deploy', status: 'skipped', items: [{ name: 'deploy-prod', status: 'skipped' }] })
})

test('gitlab.pipeline takes a pipeline id and an optional project, and names its state file after the pipeline', () => {
  assert.deepEqual(gitlabPipeline.parse(['42', '--repo', 'g/p']), { id: '42', repo: 'g/p' })
  assert.equal(gitlabPipeline.name({ id: '42' }), '42')
  assert.throws(() => gitlabPipeline.parse(['x']), /pipeline id/)
})
