import type { ModuleId } from '../layout/layouts.ts'
import type { Screen } from '../layout/page.ts'

/** Which modules each screen shows. */
export const SCREENS: Record<Screen, ModuleId[]> = {
  agents: ['board'],
  attention: ['attention'],
  map: ['map'],
  activity: ['feed', 'telemetry'],
  agent: ['profile'],
}

export const screenOf = (module: ModuleId) =>
  (Object.keys(SCREENS) as Screen[]).find((screen) =>
    SCREENS[screen].includes(module),
  )!
