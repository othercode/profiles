// The script the Monitor tool runs: `node watch.mjs <source> <args…>`, such as `node watch.mjs github.run 123`.
// It prints a `[watch] <status> <summary> state=<file>` line each time the source changes and writes the full state to
// the file that SAM's monitor band reads. With no source, it prints the usage of every source.
import { run } from './io.mjs'
import { SOURCES } from './sources.mjs'

const [id, ...args] = process.argv.slice(2)
const source = Object.hasOwn(SOURCES, id ?? '') ? SOURCES[id] : null
let opts = null
let reason = null
try {
  opts = source?.parse(args)
} catch (err) {
  reason = err.message
}
if (!opts) {
  const usage = Object.entries(SOURCES).filter(([key]) => !source || key === id).map(([key, s]) => `  ${key} ${s.usage}`)
  console.error(['usage: watch.mjs <source> <args…>', ...usage, ...(reason ? [reason] : [])].join('\n'))
  process.exit(2)
}
let prev = null
await run(`${id}-${source.name(opts)}`, async () => (prev = await source.fetch(opts, prev)))
