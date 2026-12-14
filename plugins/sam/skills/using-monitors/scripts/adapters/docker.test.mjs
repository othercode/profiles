import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dockerCompose, dockerSwarm, fromDockerComposeContainersValue, fromDockerSwarmReplicasValue } from './docker.mjs'

const container = (Names, State, Status) => ({ Names, State, Status })

test('a compose project counts its containers ready, and a container still starting or unhealthy is not', () => {
  const containers = [
    container('rubicon-mysql-1', 'running', 'Up 2 weeks (healthy)'),
    container('rubicon-laravel.test-1', 'running', 'Up 2 weeks'),
    container('rubicon-redis-1', 'running', 'Up 5 seconds (health: starting)'),
    container('rubicon-mailpit-1', 'exited', 'Exited (0) 3 seconds ago'),
  ]
  const first = fromDockerComposeContainersValue('rubicon', containers, null)
  assert.deepEqual(first, {
    kind: 'value', title: 'compose rubicon', status: 'running', summary: '2/4 containers ready, not ready: rubicon-redis-1, rubicon-mailpit-1',
    value: 2, max: 4, unit: 'ready', ok: false, history: [2],
  })
  const all = containers.map((c) => container(c.Names, 'running', 'Up 1 minute (healthy)'))
  const next = fromDockerComposeContainersValue('rubicon', all, first)
  assert.deepEqual([next.summary, next.ok, next.history], ['4/4 containers ready', true, [2, 4]])
  // The history keeps changes, not polls.
  assert.deepEqual(fromDockerComposeContainersValue('rubicon', all, next).history, [2, 4])
})

test('a swarm service counts its running replicas against the desired ones', () => {
  const services = [{ Name: 'api_web', Replicas: '2/3' }, { Name: 'api_web_worker', Replicas: '1/1' }]
  const state = fromDockerSwarmReplicasValue('api_web', services, null)
  assert.deepEqual(state, { kind: 'value', title: 'service api_web', status: 'running', summary: '2/3 replicas', value: 2, max: 3, unit: 'replicas', ok: false, history: [2] })
  assert.equal(fromDockerSwarmReplicasValue('api_web', [{ Name: 'api_web', Replicas: '1/1 (max 1 per node)' }], state).ok, true)
  assert.throws(() => fromDockerSwarmReplicasValue('api_web', [], null), /no service api_web/)
})

test('--until max or a number becomes the target of the value', () => {
  const services = [{ Name: 'api_web', Replicas: '2/3' }]
  assert.equal(fromDockerSwarmReplicasValue('api_web', services, null, 'max').target, 3)
  assert.equal(fromDockerSwarmReplicasValue('api_web', services, null, 0).target, 0)
  assert.equal('target' in fromDockerSwarmReplicasValue('api_web', services, null), false)
  assert.equal(fromDockerComposeContainersValue('rubicon', [{ Names: 'a', State: 'running', Status: 'Up' }], null, 'max').target, 1)
})

test('docker.compose and docker.swarm take a name and an optional --until', () => {
  assert.deepEqual(dockerCompose.parse(['rubicon']), { name: 'rubicon', until: null })
  assert.deepEqual(dockerSwarm.parse(['api_web', '--until', 'max']), { name: 'api_web', until: 'max' })
  assert.deepEqual(dockerSwarm.parse(['api_web', '--until', '2']), { name: 'api_web', until: 2 })
  assert.equal(dockerCompose.name({ name: 'rubicon' }), 'rubicon')
  assert.throws(() => dockerCompose.parse(['--until', 'max']), /project/)
  assert.throws(() => dockerSwarm.parse(['api_web', '--until', 'all']), /--until takes max or a number/)
})
