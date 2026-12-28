import type { AgentState } from '../api/types.ts'
import styles from './StateLabel.module.css'
import { STATES } from './states.ts'

export function StateLabel({ state }: { state: AgentState }) {
  const { glyph, label } = STATES[state]

  return (
    <span className={styles.state} data-state={state}>
      <span aria-hidden="true">{glyph}</span> {label}
    </span>
  )
}
