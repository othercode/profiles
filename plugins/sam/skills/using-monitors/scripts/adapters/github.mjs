// GitHub Actions adapters.
import { summary } from '../steps.mjs'
import { json, option } from '../io.mjs'

// A job that waits shows as blocked; a run that waits stays pending, as it may go on by itself (a wait timer).
function ghStatus(status, conclusion) {
  if (status === 'waiting') return 'blocked'
  if (status !== 'completed') return status === 'in_progress' ? 'running' : 'pending'
  if (conclusion === 'success') return 'success'
  if (conclusion === 'cancelled') return 'canceled'
  if (conclusion === 'action_required') return 'blocked'
  if (['skipped', 'neutral', 'stale'].includes(conclusion)) return 'skipped'
  return 'failed'
}

// The steps GitHub adds around the workflow's own: to every job, and to a job with service containers.
const SETUP = new Set(['Set up job', 'Complete job', 'Initialize containers', 'Stop containers'])
const isSetup = (name) => SETUP.has(name) || name.startsWith('Post ')

export function fetchGitHubRun(id, repo) {
  const fields = 'status,conclusion,displayTitle,workflowName,number,url,jobs'
  return json('gh', ['run', 'view', id, '--json', fields, ...(repo ? ['-R', repo] : [])])
}

export function fromGitHubRunSteps(run) {
  const steps = run.jobs.map((j) => ({
    name: j.name,
    status: ghStatus(j.status, j.conclusion),
    items: j.steps.filter((s) => !isSetup(s.name)).map((s) => ({ name: s.name, status: ghStatus(s.status, s.conclusion) })),
  }))
  return {
    title: `${run.workflowName} #${run.number} · ${run.displayTitle}`,
    url: run.url,
    status: run.status === 'waiting' ? 'pending' : ghStatus(run.status, run.conclusion),
    summary: summary(steps),
    kind: 'steps',
    steps,
  }
}

export const githubRun = {
  usage: '<run id> [--repo <owner/repo>]',
  parse: ([id, ...rest]) => {
    if (!/^\d+$/.test(id ?? '')) throw new Error('the run id is a number')
    return { id, repo: option(rest, '--repo') }
  },
  name: ({ id }) => id,
  fetch: ({ id, repo }) => fromGitHubRunSteps(fetchGitHubRun(id, repo)),
}
