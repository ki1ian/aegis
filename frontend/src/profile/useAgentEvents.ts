import { useEffect, useState } from 'react'
import { fetchEventsOf } from '../api/client.ts'
import type { StoredEvent } from '../api/types.ts'
import { useLive } from '../live/store.ts'

const LIMIT = 20

interface AgentEvents {
  key: string
  /** Newest first. */
  events: StoredEvent[]
  /** Whether the server has answered, or cannot. Until then, only new events are known. */
  history: 'loading' | 'loaded' | 'failed'
}

/** The latest events of one agent: first what the server remembers, then what happens live. */
export function useAgentEvents(key: string): AgentEvents {
  const isLive = useLive((live) => live.connection === 'live')
  const [known, setKnown] = useState<AgentEvents>()

  useEffect(() => {
    // While the connection is lost, the last known events stay. A new one may have missed some.
    if (!isLive) return
    const loading = new AbortController()

    function add(
      found: StoredEvent[],
      history: AgentEvents['history'] = 'loading',
    ) {
      setKnown((old) => {
        const before = old?.key === key ? old : undefined
        return {
          key,
          events: merge(found, before?.events ?? []),
          history:
            history === 'loading' ? (before?.history ?? history) : history,
        }
      })
    }

    const ofAgent = (events: StoredEvent[]) =>
      events.filter((event) => event.agent_key === key)

    add(ofAgent(useLive.getState().events))
    const stopListening = useLive.subscribe((now, before) => {
      if (now.events === before.events) return
      const found = ofAgent(now.events)
      if (found.length > 0) add(found)
    })
    fetchEventsOf(key, LIMIT, loading.signal).then(
      (page) => add(page.events, 'loaded'),
      () => {
        if (!loading.signal.aborted) add([], 'failed')
      },
    )
    return () => {
      loading.abort()
      stopListening()
    }
  }, [key, isLive])

  return known?.key === key ? known : { key, events: [], history: 'loading' }
}

/** The two sources overlap, so each event is kept only once. */
function merge(some: StoredEvent[], others: StoredEvent[]) {
  const byId = new Map([...others, ...some].map((event) => [event.id, event]))
  return [...byId.values()].sort((a, b) => b.id - a.id).slice(0, LIMIT)
}
