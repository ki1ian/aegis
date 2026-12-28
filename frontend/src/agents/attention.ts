import type { Agent } from '../api/types.ts'
import { needsAttention } from './states.ts'

/**
 * Who needs a person, most urgent first. An agent that waits goes on as soon as it gets its answer,
 * so these come first, the longest wait on top. Below are faults and lost signals, the newest on
 * top, because an old one stays here for hours if nobody gives the agent something new to do.
 */
export function attentionList(agents: Agent[]): Agent[] {
  const since = new Map(
    agents
      .filter(({ state }) => needsAttention(state))
      .map((agent) => [agent, Date.parse(agent.state_since)]),
  )
  return [...since.keys()].sort((a, b) => {
    const aWaits = a.state === 'waiting'
    if (aWaits !== (b.state === 'waiting')) return aWaits ? -1 : 1
    const older = since.get(a)! - since.get(b)!
    return aWaits ? older : -older
  })
}

/** What happened to an agent on the list, in words. */
export function attentionReason({ state, waiting_tool }: Agent) {
  if (state === 'fault') return 'Its task failed'
  if (state === 'lost_signal') return 'Went silent during a task'
  return waiting_tool ? `Wants to use ${waiting_tool}` : 'Needs an answer'
}
