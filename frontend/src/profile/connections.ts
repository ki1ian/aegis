import type { Agent } from '../api/types.ts'

export interface Connections {
  /** The agent that this one works for, if it is known. */
  parent: Agent | null
  /** The agents that work for this one. Those that are offline come last. */
  subAgents: Agent[]
}

export function connectionsOf(
  agent: Agent,
  agents: Record<string, Agent>,
): Connections {
  const others = Object.values(agents).filter(({ key }) => key !== agent.key)
  const subAgents = others.filter(({ parent_key }) => parent_key === agent.key)
  const isOffline = ({ state }: Agent) => state === 'offline'

  return {
    parent: others.find(({ key }) => key === agent.parent_key) ?? null,
    subAgents: [
      ...subAgents.filter((other) => !isOffline(other)),
      ...subAgents.filter(isOffline),
    ],
  }
}
