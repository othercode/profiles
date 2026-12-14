import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const watch = (args, script = new URL('watch.mjs', import.meta.url).pathname) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })

test('with no source, or one it does not know, the script prints the usage of every source', () => {
  for (const args of [[], ['nope.thing', '1'], ['constructor']]) {
    const out = watch(args)
    assert.equal(out.status, 2, args.join(' '))
    assert.match(out.stderr, /^usage: watch.mjs <source> <args…>/)
    for (const source of ['github.run', 'gitlab.pipeline', 'http.health', 'docker.compose', 'docker.swarm']) assert.match(out.stderr, new RegExp(`^  ${source} `, 'm'))
  }
})

test('a source with bad arguments prints its own usage and why, and polls nothing', () => {
  const cases = [
    [['github.run'], /^  github\.run <run id>/m],
    [['gitlab.pipeline', '42', '--repo'], /--repo takes a value/],
    [['http.health', 'localhost:8080'], /^  http\.health <url>/m],
    [['docker.compose', 'rubicon', '--until', 'all'], /--until takes max or a number/],
    [['docker.swarm'], /^  docker\.swarm <service>/m],
  ]
  for (const [args, reason] of cases) {
    const out = watch(args)
    assert.equal(out.status, 2, args.join(' '))
    assert.match(out.stderr, reason)
    assert.equal(out.stderr.split('\n').filter((l) => l.startsWith('  ')).length, 1, args.join(' '))
  }
})

test('the script runs from a path with spaces or through a symlink', () => {
  const dir = mkdtempSync(join(tmpdir(), 'watch '))
  // The script imports its siblings and the adapters, so the whole folder goes with it.
  cpSync(new URL('.', import.meta.url), join(dir, 'a b'), { recursive: true })
  const copy = join(dir, 'a b', 'watch.mjs')
  symlinkSync(copy, join(dir, 'link.mjs'))
  for (const path of [copy, join(dir, 'link.mjs')]) {
    const out = watch([], path)
    assert.equal(out.status, 2, path)
    assert.match(out.stderr, /^usage: watch.mjs/)
  }
})
