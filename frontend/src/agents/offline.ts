import type { Agent } from '../api/types.ts'

const MINUTE = 60_000

/** A sub-agent rarely comes back once it is finished, so the board soon folds it away. */
export const SUB_AGENT_FOLDS_AFTER = 5 * MINUTE

/** A closed session may be resumed. After this time it leaves the map and is folded on the board. */
export const SESSION_FOLDS_AFTER = 60 * MINUTE

/** Whether the agent is offline, and has been for longer than the given time in milliseconds. */
export function isOfflineFor(agent: Agent, longerThan: number, now: number) {
  return (
    agent.state === 'offline' &&
    now - Date.parse(agent.state_since) > longerThan
  )
}
