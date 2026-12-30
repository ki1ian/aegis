import type { Agent } from '../api/types.ts'
import {
  isOfflineFor,
  SESSION_FOLDS_AFTER,
  SUB_AGENT_FOLDS_AFTER,
} from './offline.ts'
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

/** A line that stands for agents which are offline. A click unfolds them below it. */
export interface FoldRow {
  kind: 'fold'
  /** The key of the agent that the folded ones work for, or EARLIER_SESSIONS. */
  id: string
  /** What it says, such as "4 finished". */
  text: string
  /** The name of the agent that the folded ones work for. */
  parent: string | null
  depth: number
  isOpen: boolean
}

export type BoardRow = SquadRow | AgentRow | FoldRow

export const EARLIER_SESSIONS = ''

interface BoardView {
  now: number
  /** The selected agent is always in sight, even if it would be folded away. */
  selected: string | null
  /** The ids of the lines that were unfolded. */
  opened: ReadonlySet<string>
}

/**
 * The lines of the status board: the squads, and in each squad the agents in the order given, with
 * sub-agents under their parent. A change of state does not move an agent, so that people find it
 * where it was. Only what is entirely offline goes to the end.
 *
 * Every session and every sub-agent is an agent of its own, so closed ones pile up. They are folded
 * into one line after a while: sub-agents below their parent, sessions at the end of the board.
 */
export function boardRows(agents: Agent[], view: BoardView): BoardRow[] {
  const isOpen = view.opened.has(EARLIER_SESSIONS)
  const current: Squad[] = []
  const earlier: Squad[] = []
  for (const { row, families } of squadsOf(agents)) {
    const isEarlier = (family: AgentRow[]) =>
      isFoldedAway(family, SESSION_FOLDS_AFTER, isOpen, view)
    addSquad(
      current,
      row.squad,
      families.filter((family) => !isEarlier(family)),
    )
    addSquad(earlier, row.squad, families.filter(isEarlier))
  }

  const linesOf = (squads: Squad[]) =>
    offlineLast(
      squads.map(({ row, families }) => [
        row,
        ...offlineLast(families).flatMap((family) => foldFamily(family, view)),
      ]),
    ).flat()

  const sessions = earlier.flatMap(({ families }) => families).length
  if (sessions === 0) return linesOf(current)
  return [
    ...linesOf(current),
    {
      kind: 'fold',
      id: EARLIER_SESSIONS,
      text: `${sessions} earlier session${sessions === 1 ? '' : 's'}`,
      parent: null,
      depth: 0,
      isOpen,
    },
    ...(isOpen ? linesOf(earlier) : []),
  ]
}

/** Replaces the sub-agents that ended a while ago with one line below the others. */
function foldFamily(
  [head, ...others]: AgentRow[],
  view: BoardView,
): BoardRow[] {
  const id = head.agent.key
  const isOpen = view.opened.has(id)
  const kept: BoardRow[] = []
  const folded: AgentRow[] = []
  for (const branch of branchesOf(others, head.depth + 1)) {
    if (isFoldedAway(branch, SUB_AGENT_FOLDS_AFTER, isOpen, view)) {
      folded.push(...branch)
    } else {
      kept.push(...foldFamily(branch, view))
    }
  }
  if (folded.length === 0) return [head, ...kept]

  // An agent that only went silent did not say that it finished.
  const allFinished = folded.every(
    ({ agent }) => agent.last_event_type === 'agent.stopped',
  )
  const fold: FoldRow = {
    kind: 'fold',
    id,
    text: `${folded.length} ${allFinished ? 'finished' : 'offline'}`,
    parent: head.agent.name,
    depth: head.depth + 1,
    isOpen,
  }
  return [head, ...kept, fold, ...(isOpen ? folded : [])]
}

/** Cuts the lines below an agent into its sub-agents, each with everyone who works for it. */
function branchesOf(rows: AgentRow[], depth: number) {
  const branches: AgentRow[][] = []
  for (const row of rows) {
    if (row.depth === depth) branches.push([row])
    else branches.at(-1)!.push(row)
  }
  return branches
}

function isFoldedAway(
  rows: AgentRow[],
  after: number,
  isOpen: boolean,
  { now, selected }: BoardView,
) {
  // In an open fold, the selected agent stays where it is.
  if (!isOpen && rows.some(({ agent }) => agent.key === selected)) return false
  return rows.every(({ agent }) => isOfflineFor(agent, after, now))
}

function addSquad(
  squads: Squad[],
  squad: string | null,
  families: AgentRow[][],
) {
  if (families.length === 0) return
  const agents = families.flat().map(({ agent }) => agent)
  squads.push({ row: squadRow(squad, agents), families })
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
      row: squadRow(squad, members),
      families: familiesOf(members),
    }))
}

function squadRow(squad: string | null, members: Agent[]): SquadRow {
  return {
    kind: 'squad',
    squad,
    agents: members.length,
    attention: members.filter(({ state }) => needsAttention(state)).length,
  }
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

function offlineLast<Row extends BoardRow>(groups: Row[][]): Row[][] {
  const isOffline = (rows: Row[]) =>
    rows.every((row) => row.kind !== 'agent' || row.agent.state === 'offline')
  return [
    ...groups.filter((rows) => !isOffline(rows)),
    ...groups.filter(isOffline),
  ]
}
