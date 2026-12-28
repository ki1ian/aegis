import type { AgentNumbers, Telemetry } from '../api/types.ts'

/** What the server answers when nothing happened in the last 15 minutes. */
export function telemetry(
  fleet: Partial<Telemetry['fleet']> = {},
  agents: AgentNumbers[] = [],
): Telemetry {
  return {
    window_minutes: 15,
    fleet: {
      events_per_minute: 0,
      events_by_minute: Array<number>(15).fill(0),
      tool_time_ms: null,
      tool_errors: 0,
      ...fleet,
    },
    agents,
  }
}
