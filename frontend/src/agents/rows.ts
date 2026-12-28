import type { Agent } from '../api/types.ts'
import { needsAttention } from './states.ts'

export interface SquadRow {
  kind: 'squad'
  squad: string | null
  agents: number
  attention: number
}

export interface AgentRow {
  kind: 'agent'
  agent: Agent
  /** The name of the agent that this one works for, if it is on the board too. */
  parent: string | null
  /** 0 for an agent of its own, 1 for its sub-agents, 2 for theirs. */
  depth: number
}

export type BoardRow = SquadRow | AgentRow

/**
 * The lines of the status board: the squads, and in each squad the agents in the order given, with
 * sub-agents under their parent. A change of state does not move an agent, so that people find it
 * where it was. Only what is entirely offline goes to the end, because closed sessions pile up.
 */
export function boardRows(agents: Agent[]): BoardRow[] {
  return offlineLast(
    squadsOf(agents).map(({ row, families }) => [
      row,
      ...offlineLast(families).flat(),
    ]),
  ).flat()
}

export interface Squad {
  row: SquadRow
  /** Each agent without a parent in the squad, followed by everyone who works for it. */
  families: AgentRow[][]
}

/** The squads by name. Agents without one come last. */
export function squadsOf(agents: Agent[]): Squad[] {
  return [...groupBy(agents, 'squad')]
    .sort(([a], [b]) => {
      if (a === null || b === null) return a === null ? 1 : -1
      return a.localeCompare(b)
    })
    .map(([squad, members]) => ({
      row: {
        kind: 'squad',
        squad,
        agents: members.length,
        attention: members.filter(({ state }) => needsAttention(state)).length,
      },
      families: familiesOf(members),
    }))
}

function familiesOf(members: Agent[]): AgentRow[][] {
  const children = groupBy(members, 'parent_key')
  const keys = new Set(members.map((agent) => agent.key))
  const placed = new Set<Agent>()

  function family(agent: Agent, parent: string | null, depth: number) {
    if (placed.has(agent)) return []
    placed.add(agent)
    const rows: AgentRow[] = [{ kind: 'agent', agent, parent, depth }]
    for (const child of children.get(agent.key) ?? []) {
      rows.push(...family(child, agent.name, depth + 1))
    }
    return rows
  }

  const heads = members.filter(
    ({ parent_key }) => parent_key === null || !keys.has(parent_key),
  )
  // Agents that name each other as parent have no head. They must not disappear.
  return [...heads, ...members]
    .map((agent) => family(agent, null, 0))
    .filter((rows) => rows.length > 0)
}

function groupBy(agents: Agent[], field: 'squad' | 'parent_key') {
  const groups = new Map<string | null, Agent[]>()
  for (const agent of agents) {
    const group = groups.get(agent[field])
    if (group) group.push(agent)
    else groups.set(agent[field], [agent])
  }
  return groups
}

function offlineLast(groups: BoardRow[][]): BoardRow[][]
function offlineLast(groups: AgentRow[][]): AgentRow[][]
function offlineLast(groups: BoardRow[][]): BoardRow[][] {
  const isOffline = (rows: BoardRow[]) =>
    rows.every((row) => row.kind === 'squad' || row.agent.state === 'offline')
  return [
    ...groups.filter((rows) => !isOffline(rows)),
    ...groups.filter(isOffline),
  ]
}
