// Every source watch.mjs runs, by its `<system>.<thing>` name. Each adapter file exports its sources, all with the
// same shape:
//   usage            the arguments, for the usage line
//   parse(args)      the options from the arguments; it throws on bad arguments
//   name(opts)       what tells the watch apart in the name of its state file
//   fetch(opts, prev) the state file now, from the previous one; it may answer later
import { dockerCompose, dockerSwarm } from './adapters/docker.mjs'
import { githubRun } from './adapters/github.mjs'
import { gitlabPipeline } from './adapters/gitlab.mjs'
import { httpHealth } from './adapters/http.mjs'

export const SOURCES = {
  'github.run': githubRun,
  'gitlab.pipeline': gitlabPipeline,
  'http.health': httpHealth,
  'docker.compose': dockerCompose,
  'docker.swarm': dockerSwarm,
}
