// GitLab CI adapters.
import { stepStatus, summary } from '../steps.mjs'
import { json, option } from '../io.mjs'
import { DONE } from '../loop.mjs'

const GL_STATUS = { running: 'running', success: 'success', failed: 'failed', canceled: 'canceled', canceling: 'canceled', skipped: 'skipped' }
const glStatus = (status) => GL_STATUS[status] ?? 'pending'

export function fetchGitLabPipeline(id, repo) {
  const project = repo ? encodeURIComponent(repo) : ':id'
  return {
    pipeline: json('glab', ['api', `projects/${project}/pipelines/${id}`]),
    // shortcut: one page of 100 jobs, page on when a pipeline runs more.
    jobs: json('glab', ['api', `projects/${project}/pipelines/${id}/jobs?per_page=100&include_retried=false`]),
  }
}

export function fromGitLabPipelineSteps(pipeline, jobs) {
  const isBlocked = pipeline.status === 'manual'
  // A manual job blocks the pipeline when the pipeline says so, may still block it while it runs, and was optional once
  // it ended.
  const manual = isBlocked ? 'blocked' : DONE.has(glStatus(pipeline.status)) ? 'skipped' : 'pending'
  const jobStatus = (status) => (status === 'manual' ? manual : glStatus(status))
  const ordered = jobs.map((j) => ({ ...j, status: jobStatus(j.status), allowFailure: j.allow_failure })).sort((a, b) => a.id - b.id)
  const stages = [...new Set(ordered.map((j) => j.stage))]
  const steps = stages.map((stage) => {
    const own = ordered.filter((j) => j.stage === stage)
    return { name: stage, status: stepStatus(own), items: own.map((j) => ({ name: j.name, status: j.status })) }
  })
  return {
    title: `pipeline #${pipeline.id} · ${pipeline.ref}`,
    url: pipeline.web_url,
    // A pipeline whose next job is manual stays `manual` until a person starts it.
    status: isBlocked ? 'blocked' : glStatus(pipeline.status),
    summary: summary(ordered),
    kind: 'steps',
    steps,
  }
}

export const gitlabPipeline = {
  usage: '<pipeline id> [--repo <group/project>]',
  parse: ([id, ...rest]) => {
    if (!/^\d+$/.test(id ?? '')) throw new Error('the pipeline id is a number')
    return { id, repo: option(rest, '--repo') }
  },
  name: ({ id }) => id,
  fetch: ({ id, repo }) => {
    const { pipeline, jobs } = fetchGitLabPipeline(id, repo)
    return fromGitLabPipelineSteps(pipeline, jobs)
  },
}
