// SAM's registry and reminders. A profile registers its plugin root with `$.sam.register($.plugin.root)`; at every
// prompt of the user, SAM reads the reminders of the user (`~/.claude`), the registered roots and the project (the
// `.claude` of the folder where the session started), and attaches the ones whose pattern matches the prompt.

import type { On } from 'claude-code'
import { modsEnabled } from '../switch.js'
import { matching, readReminders } from './reminders.js'

// Everything the mod holds for the session; a reload of the mod starts it over, and the profiles register again.
const state = { enabled: false, home: '', project: '', roots: [] as string[] }

const trimmed = (path: string) => path.replace(/\/+$/, '')

function samOf() {
  return {
    async register(root: string) {
      const path = trimmed(root)
      if (!state.roots.includes(path)) state.roots.push(path)
    },
  }
}

export function registerReminders(on: On) {
  on('engine.create', async ($, e, next) => {
    const beneath = await next(e)
    return { ...beneath, sam: samOf() }
  })

  on('session.start', { isInteractive: [true, false] }, async ($, e, next) => {
    state.enabled = await modsEnabled($)
    state.home = (await $.env.get('HOME')) ?? ''
    state.project = trimmed(e.cwd)
    return next(e)
  })

  // Only the user's own prompts: a notification, a peer session or a schedule gets no reminder.
  on('prompt.submit', { origin: { kind: /^(composer|bridge|sdk)$/ } }, async ($, e, next) => {
    if (!state.enabled) return next(e)
    const roots = [...(state.home ? [`${state.home}/.claude`] : []), ...state.roots, `${state.project}/.claude`]
    const messages = matching(await readReminders($, roots), e.text)
    if (messages.length === 0) return next(e)
    return next({ ...e, context: [...(e.context ?? []), messages.join('\n')] })
  })
}
