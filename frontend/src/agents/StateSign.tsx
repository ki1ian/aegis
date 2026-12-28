import type { AgentState } from '../api/types.ts'
import { SIGN_LINE, SIGNS } from './signs.ts'
import styles from './StateSign.module.css'

/** The sign of a state, exactly in the middle of whatever is around it. */
export function StateSign({ state }: { state: AgentState }) {
  const { path, filled } = SIGNS[state]
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={styles.sign}>
      <path
        d={path}
        fill={filled ? 'currentColor' : 'none'}
        strokeWidth={SIGN_LINE}
      />
    </svg>
  )
}
