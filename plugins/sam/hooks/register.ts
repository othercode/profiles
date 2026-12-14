// Entry point for the plugin's mods (hooks.json "modules"). Each mod lives in mods/<name>/ and registers its own
// hooks; this file only wires them in.
import type { Register } from 'claude-code'
import { registerMonitorBand } from '../mods/monitor-band/hooks.js'
import { registerReminders } from '../mods/reminders/hooks.js'

export const register: Register = (on) => {
  registerMonitorBand(on)
  registerReminders(on)
}
