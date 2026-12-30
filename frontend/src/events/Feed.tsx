import { useRef, useState } from 'react'
import { nameOf } from '../agents/names.ts'
import { selectAgent, useSelection } from '../agents/selection.ts'
import type { StoredEvent } from '../api/types.ts'
import { useArrowKeys } from '../layout/useArrowKeys.ts'
import { useLive } from '../live/store.ts'
import { EventLine } from './EventLine.tsx'
import styles from './Feed.module.css'

/** What happened last, newest first. It stands still while someone reads further down. */
export function Feed() {
  const live = useLive((state) => state.events)
  const isLive = useLive((state) => state.connection === 'live')
  const agents = useLive((state) => state.agents)
  const selected = useSelection((selection) => selection.selected)
  const scroller = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState<StoredEvent[] | null>(null)

  // A sign of life says nothing new: the status board shows when an agent was last heard. And a session
  // that ended before it did anything has an event, but is no agent on the board.
  const isNews = ({ type, agent_key }: StoredEvent) =>
    type !== 'agent.heartbeat' && agents[agent_key] !== undefined

  const events = (held ?? live).filter(isNews)
  const newest = held?.[0]?.id ?? 0
  const missed = held ? live.filter(({ id }) => id > newest).filter(isNews) : []
  // Only the latest events are kept, so there may have been more.
  const more = live.length > 0 && live.at(-1)!.id > newest ? '+' : ''
  const { tabStop, handlers } = useArrowKeys(
    events.map(({ id }) => String(id)),
    (id) => {
      const event = events.find((event) => String(event.id) === id)
      if (event) selectAgent(event.agent_key)
    },
  )

  function onScroll() {
    const isAtTop = scroller.current!.scrollTop < 4
    setHeld((old) => (isAtTop ? null : (old ?? live)))
  }

  function backToTop() {
    setHeld(null)
    scroller.current!.scrollTop = 0
  }

  if (events.length === 0) {
    return isLive && <p className={styles.empty}>Nothing has happened yet.</p>
  }

  return (
    <div ref={scroller} className={styles.scroller} onScroll={onScroll}>
      {missed.length > 0 && (
        <div className={styles.missed}>
          <button type="button" onClick={backToTop}>
            {missed.length}
            {more} new event{missed.length !== 1 && 's'}
          </button>
        </div>
      )}
      <ol aria-label="Events" className={styles.list} {...handlers}>
        {events.map((event) => (
          <EventLine
            key={event.id}
            event={event}
            name={nameOf(event.agent_key, agents)}
            isSelected={event.agent_key === selected}
            isTabStop={String(event.id) === tabStop}
          />
        ))}
      </ol>
    </div>
  )
}
