import { memo } from 'react'
import { keepNumbers } from '../agents/names.ts'
import { inspectAgent } from '../agents/selection.ts'
import type { StoredEvent } from '../api/types.ts'
import styles from './EventLine.module.css'
import { describeEvent } from './words.ts'

/** What the lines about these events stand out as. */
const TONES: Record<string, 'trouble' | 'waiting' | 'detail'> = {
  'task.failed': 'trouble',
  'system.signal_lost': 'trouble',
  'input.required': 'waiting',
  'tool.started': 'detail',
  'tool.finished': 'detail',
}

interface EventLineProps {
  event: StoredEvent
  /** The name of the agent. */
  name: string
  isSelected: boolean
  isTabStop: boolean
  /** Shows the date too, for events that may be older than today. */
  withDate?: boolean
  /** What a click does. It opens the profile of the agent if nothing else is given. */
  inspect?: (key: string) => void
}

/** An event never changes, so its line is drawn once and not with every new event. */
export const EventLine = memo(function EventLine(props: EventLineProps) {
  const { event, name, isSelected, isTabStop, withDate } = props
  const { inspect = inspectAgent } = props
  const time = new Date(event.received_at)

  return (
    <li
      data-line={event.id}
      data-tone={TONES[event.type]}
      data-dated={withDate || undefined}
      aria-current={isSelected || undefined}
      className={styles.line}
      onClick={() => inspect(event.agent_key)}
    >
      <time dateTime={event.received_at} className={styles.time}>
        {withDate
          ? time.toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' })
          : time.toLocaleTimeString()}
      </time>
      <button
        type="button"
        tabIndex={isTabStop ? 0 : -1}
        className={styles.name}
        title={name}
      >
        {keepNumbers(name)}
      </button>
      <span className={styles.text}>{describeEvent(event)}</span>
    </li>
  )
})
