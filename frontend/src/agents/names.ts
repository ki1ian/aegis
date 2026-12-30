import type { Agent } from '../api/types.ts'

/**
 * What an agent is called where it stands on its own. Sub-agents have names such as "Explore 2",
 * which only tell something together with the agent they work for: "FALCON / Explore 2".
 */
export function fullName(
  agent: Agent,
  agents: Record<string, Agent | undefined>,
): string {
  const names = [agent.name]
  const seen = new Set([agent.key])
  let above = parentOf(agent, agents)
  while (above && !seen.has(above.key)) {
    names.unshift(above.name)
    seen.add(above.key)
    above = parentOf(above, agents)
  }
  return names.join(' / ')
}

function parentOf(
  { parent_key }: Agent,
  agents: Record<string, Agent | undefined>,
) {
  return parent_key === null ? undefined : agents[parent_key]
}

/** The name for a line about an event. An agent that was deleted is only known by its key. */
export function nameOf(key: string, agents: Record<string, Agent | undefined>) {
  const agent = agents[key]
  return agent ? fullName(agent, agents) : key
}

/** Keeps the number of a name on the same line as its word, when a name needs two lines. */
export function keepNumbers(name: string) {
  return name.replaceAll(/ (?=\d+(?: \/|$))/g, '\u00a0')
}

/** The role, unless the name already says it. */
export function roleBeside({ name, role }: Agent) {
  return role !== null && name.startsWith(`${role} `) ? null : role
}
