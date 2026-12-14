// Entry point for the plugin's mods (hooks.json "modules"). Each mod lives in mods/<name>/ and registers its own
// hooks; this file only wires them in.
import { registerMonitorBand } from '../mods/monitor-band/hooks.js'

export function register(on) {
  registerMonitorBand(on)
}
