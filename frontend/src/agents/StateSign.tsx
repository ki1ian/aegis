import type { ReactNode } from 'react'
import type { AgentState } from '../api/types.ts'
import styles from './StateSign.module.css'

/**
 * The signs of the states as drawings. A letter sits a little off the middle, differently in each
 * font, which shows as soon as there is a circle around it.
 */
const SHAPES: Record<AgentState, ReactNode> = {
  active: <circle cx="8" cy="8" r="4.5" fill="currentColor" />,
  idle: <path d="M8 2.75 13.25 8 8 13.25 2.75 8Z" />,
  waiting: (
    <path d="M8 2.75 13 11.25H3Z" fill="currentColor" strokeLinejoin="round" />
  ),
  fault: <path d="M4 4 12 12M12 4 4 12" />,
  lost_signal: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M5.5 5.5 10.5 10.5M10.5 5.5 5.5 10.5" />
    </>
  ),
  offline: <circle cx="8" cy="8" r="4.5" />,
}

/** The sign of a state, exactly in the middle of whatever is around it. */
export function StateSign({ state }: { state: AgentState }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={styles.sign}>
      {SHAPES[state]}
    </svg>
  )
}
