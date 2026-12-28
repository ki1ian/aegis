import { memo, useRef, useState } from 'react'
import { inspectAgent, selectAgent, useSelection } from '../agents/selection.ts'
import type { StoredEvent } from '../api/types.ts'
import { useArrowKeys } from '../layout/useArrowKeys.ts'
import { useLive } from '../live/store.ts'
import styles from './Feed.module.css'
import { describeEvent } from './words.ts'

/** What the lines about these events stand out as. */
const TONES: Record<string, 'trouble' | 'waiting' | 'detail'> = {
  'task.failed': 'trouble',
  'system.signal_lost': 'trouble',
  'input.required': 'waiting',
  'tool.started': 'detail',
  'tool.finished': 'detail',
}

/** A sign of life says nothing new. The status board shows when an agent was last heard. */
const isNews = (event: StoredEvent) => event.type !== 'agent.heartbeat'

/** What happened last, newest first. It stands still while someone reads further down. */
export function Feed() {
  const live = useLive((state) => state.events)
  const isLive = useLive((state) => state.connection === 'live')
  const agents = useLive((state) => state.agents)
  const selected = useSelection((selection) => selection.selected)
  const scroller = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState<StoredEvent[] | null>(null)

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
          <Line
            key={event.id}
            event={event}
            name={agents[event.agent_key]?.name ?? event.agent_key}
            isSelected={event.agent_key === selected}
            isTabStop={String(event.id) === tabStop}
          />
        ))}
      </ol>
    </div>
  )
}

interface LineProps {
  event: StoredEvent
  name: string
  isSelected: boolean
  isTabStop: boolean
}

/** An event never changes, so its line is drawn once and not with every new event. */
const Line = memo(function Line(props: LineProps) {
  const { event, name, isSelected, isTabStop } = props

  return (
    <li
      data-line={event.id}
      data-tone={TONES[event.type]}
      aria-current={isSelected || undefined}
      className={styles.line}
      onClick={() => inspectAgent(event.agent_key)}
    >
      <time dateTime={event.received_at} className={styles.time}>
        {new Date(event.received_at).toLocaleTimeString()}
      </time>
      <button
        type="button"
        tabIndex={isTabStop ? 0 : -1}
        className={styles.name}
        title={name}
      >
        {name}
      </button>
      <span className={styles.text}>{describeEvent(event)}</span>
    </li>
  )
})
