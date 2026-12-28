import { useEffect, useRef, useState } from 'react'
import { fetchEvents } from '../../api/client.ts'
import type { StoredEvent } from '../../api/types.ts'
import { toQuery, type Filter } from './filter.ts'

/** Long enough that a word is not searched letter by letter. */
const WAIT_MS = 250

interface Search {
  /** Newest first. While a new search runs, these are still the ones of the search before. */
  events: StoredEvent[]
  status: 'searching' | 'done' | 'failed'
  /** Where older events begin, or null if there are none. */
  next: number | null
}

/** Searches the event log on the server, again after every change of the filter. */
export function useEventSearch(filter: Filter) {
  const [search, setSearch] = useState<Search>({
    events: [],
    status: 'searching',
    next: null,
  })
  const [attempt, setAttempt] = useState(0)
  const running = useRef<AbortController>(undefined)
  const query = useRef<URLSearchParams>(undefined)

  async function load(before: number | null) {
    running.current?.abort()
    const request = (running.current = new AbortController())
    const page = new URLSearchParams(query.current)
    if (before !== null) page.set('before', String(before))

    setSearch((old) => ({ ...old, status: 'searching' }))
    try {
      const { events, next_before } = await fetchEvents(page, request.signal)
      setSearch((old) => ({
        events: before === null ? events : [...old.events, ...events],
        status: 'done',
        next: next_before,
      }))
    } catch {
      if (!request.signal.aborted) {
        setSearch((old) => ({ ...old, status: 'failed' }))
      }
    }
  }

  const { text, kind, time, from, to } = filter
  useEffect(() => {
    const wait = setTimeout(() => {
      // "The last hour" is counted from now on, also for the older pages of this search.
      query.current = toQuery({ text, kind, time, from, to }, Date.now())
      void load(null)
    }, WAIT_MS)
    return () => {
      clearTimeout(wait)
      running.current?.abort()
    }
  }, [text, kind, time, from, to, attempt])

  return {
    ...search,
    searchAgain: () => setAttempt((count) => count + 1),
    loadOlder: () => void load(search.next),
  }
}
