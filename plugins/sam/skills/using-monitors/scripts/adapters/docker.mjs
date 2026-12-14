// Docker adapters: a compose project's containers and a swarm service's replicas, through the local `docker`, so
// DOCKER_HOST or `docker context` picks the engine.
import { execFileSync } from 'node:child_process'
import { history, parseUntil, target } from '../value.mjs'

// `docker ... --format '{{json .}}'` prints one JSON object a line.
const lines = (args) =>
  execFileSync('docker', [...args, '--format', '{{json .}}'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))

export const fetchDockerComposeContainers = (project) => lines(['ps', '-a', '--filter', `label=com.docker.compose.project=${project}`])

export const fetchDockerSwarmServices = (service) => lines(['service', 'ls', '--filter', `name=${service}`])

// A container without a health check is ready while it runs; one with a check, once it reports healthy.
const isReady = (c) => c.State === 'running' && !/\((unhealthy|health: starting)\)/.test(c.Status)

export function fromDockerComposeContainersValue(project, containers, prev, until) {
  const ready = containers.filter(isReady).length
  const notReady = containers.filter((c) => !isReady(c)).map((c) => c.Names)
  return {
    kind: 'value',
    title: `compose ${project}`,
    status: 'running',
    summary: `${ready}/${containers.length} containers ready` + (notReady.length ? ', not ready: ' + notReady.join(', ') : ''),
    value: ready,
    max: containers.length,
    unit: 'ready',
    ok: ready === containers.length,
    history: history(prev, ready),
    ...target(until, containers.length),
  }
}

// The name filter matches prefixes, so the service is the one with that exact name. Replicas reads `2/3`, or
// `1/1 (max 1 per node)`.
export function fromDockerSwarmReplicasValue(name, services, prev, until) {
  const service = services.find((s) => s.Name === name)
  if (!service) throw new Error(`no service ${name}`)
  const [running, desired] = service.Replicas.match(/^(\d+)\/(\d+)/).slice(1).map(Number)
  return {
    kind: 'value',
    title: `service ${name}`,
    status: 'running',
    summary: `${running}/${desired} replicas`,
    value: running,
    max: desired,
    unit: 'replicas',
    ok: running === desired,
    history: history(prev, running),
    ...target(until, desired),
  }
}

// A compose project or a swarm service, by its name, as the first argument.
const named = (what) => ([name, ...rest]) => {
  if (!name || name.startsWith('--')) throw new Error(`the ${what} name comes first`)
  return { name, until: parseUntil(rest) }
}

export const dockerCompose = {
  usage: '<project> [--until max|<n>]',
  parse: named('project'),
  name: ({ name }) => name,
  fetch: ({ name, until }, prev) => fromDockerComposeContainersValue(name, fetchDockerComposeContainers(name), prev, until),
}

export const dockerSwarm = {
  usage: '<service> [--until max|<n>]',
  parse: named('service'),
  name: ({ name }) => name,
  fetch: ({ name, until }, prev) => fromDockerSwarmReplicasValue(name, fetchDockerSwarmServices(name), prev, until),
}
