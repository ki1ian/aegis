import { create } from 'zustand'
import type { Agent, LiveMessage, StoredEvent } from '../api/types.ts'

/** The newest events that are kept in memory. Older ones can be read from the server. */
const MAX_EVENTS = 200

export type Connection = 'connecting' | 'live' | 'lost'

interface LiveData {
  connection: Connection
  /** By key. */
  agents: Record<string, Agent>
  /** Newest first. */
  events: StoredEvent[]
}

export const EMPTY: LiveData = {
  connection: 'connecting',
  agents: {},
  events: [],
}

/** What the dashboard knows right now. Only the stream changes it. */
export const useLive = create<LiveData>()(() => EMPTY)

/** Forgets everything known so far, because the snapshot is complete. */
export function applySnapshot({ agents, events }: LiveMessage) {
  useLive.setState({ connection: 'live', agents: byKey(agents), events })
}

export function applyUpdate({ agents, events }: LiveMessage) {
  useLive.setState((known) => ({
    agents: { ...known.agents, ...byKey(agents) },
    events:
      events.length > 0
        ? [...events, ...known.events].slice(0, MAX_EVENTS)
        : known.events,
  }))
}

/** These agents were deleted, and everything they reported with them. */
export function forgetAgents(keys: string[]) {
  const gone = new Set(keys)
  useLive.setState(({ agents, events }) => ({
    agents: byKey(Object.values(agents).filter(({ key }) => !gone.has(key))),
    events: events.filter((event) => !gone.has(event.agent_key)),
  }))
}

/** Keeps showing the last known data, but marks it as old. */
export function connectionLost() {
  useLive.setState({ connection: 'lost' })
}

function byKey(agents: Agent[]): Record<string, Agent> {
  return Object.fromEntries(agents.map((agent) => [agent.key, agent]))
}
