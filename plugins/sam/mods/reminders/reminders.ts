// Reminders: each `reminders/` folder holds `*.reminder` files, one reminder per line as `<extended regex>\t<message>`.
// Lines starting with `#`, blank lines, lines with no message and patterns that do not compile are skipped, as
// Webshare's reminder.sh does.

import type { EngineInterface } from 'claude-code'

export type Reminder = { pattern: RegExp; message: string }

export function parseReminders(text: string): Reminder[] {
  const reminders: Reminder[] = []
  for (const line of text.split('\n')) {
    const tab = line.indexOf('\t')
    if (line.startsWith('#') || tab <= 0) continue
    const message = line.slice(tab + 1).trim()
    if (!message) continue
    try {
      reminders.push({ pattern: new RegExp(line.slice(0, tab), 'i'), message })
    } catch {
      // A pattern that does not compile skips its line only.
    }
  }
  return reminders
}

export const matching = (reminders: Reminder[], prompt: string) =>
  reminders.filter((r) => r.pattern.test(prompt)).map((r) => r.message)

// Every reminder of the given roots, in their order, each root's files in alphabetical order. A root with no
// `reminders/` folder adds nothing.
export async function readReminders($: EngineInterface, roots: string[]): Promise<Reminder[]> {
  const reminders: Reminder[] = []
  for (const root of roots) {
    const dir = `${root}/reminders`
    let names: string[]
    try {
      names = (await $.fs.list(dir)).filter((f) => f.kind === 'file' && f.name.endsWith('.reminder')).map((f) => f.name)
    } catch {
      continue
    }
    for (const name of names.sort()) reminders.push(...parseReminders(await $.fs.read(`${dir}/${name}`)))
  }
  return reminders
}
