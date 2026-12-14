// The kill switches every mod honors (see README, "Disabling hooks"): SAM_NO_HOOKS turns off every hook and mod,
// SAM_NO_MODS only the mods.
import type { EngineInterface } from 'claude-code'

export async function modsEnabled($: EngineInterface) {
  return !(await $.env.get('SAM_NO_HOOKS')) && !(await $.env.get('SAM_NO_MODS'))
}
