import { isOfflineFor, SESSION_FOLDS_AFTER } from '../agents/offline.ts'
import type { Agent } from '../api/types.ts'

/**
 * The agents that the map draws. Closed sessions pile up, so an agent leaves the map after an hour
 * offline, unless someone selected it or an agent on the map works for it.
 */
export function drawnAgents(
  agents: Record<string, Agent>,
  selected: string | null,
  now: number,
): Agent[] {
  const drawn = new Set<string>()
  for (const agent of Object.values(agents)) {
    const isGone = isOfflineFor(agent, SESSION_FOLDS_AFTER, now)
    if (isGone && agent.key !== selected) continue

    let next: Agent | undefined = agent
    while (next && !drawn.has(next.key)) {
      drawn.add(next.key)
      next = next.parent_key === null ? undefined : agents[next.parent_key]
    }
  }
  return Object.values(agents).filter(({ key }) => drawn.has(key))
}
