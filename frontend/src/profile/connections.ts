import type { Agent } from '../api/types.ts'

export interface Connections {
  /** The agent that this one works for, if it is known. */
  parent: Agent | null
  /** The agents that work for this one. Those that are offline come last. */
  subAgents: Agent[]
}

/** Everyone who works for this agent, and for them. */
export function allSubAgentsOf(agent: Agent, agents: Record<string, Agent>) {
  const found = new Set([agent])
  // The set grows while the loop goes through it, until nobody new turns up.
  for (const { key } of found) {
    for (const other of Object.values(agents)) {
      if (other.parent_key === key && other.key !== agent.key) found.add(other)
    }
  }
  found.delete(agent)
  return [...found]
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
