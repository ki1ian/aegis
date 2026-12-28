import type { AgentState } from '../api/types.ts'

/** Every state has a sign and a word, so that nobody has to rely on colors. */
export const STATES: Record<AgentState, { glyph: string; label: string }> = {
  active: { glyph: '●', label: 'Active' },
  idle: { glyph: '◇', label: 'Idle' },
  waiting: { glyph: '▲', label: 'Waiting' },
  fault: { glyph: '✕', label: 'Fault' },
  lost_signal: { glyph: '⊗', label: 'Lost signal' },
  offline: { glyph: '○', label: 'Offline' },
}

/** Whether something went wrong. Waiting is normal, but a fault or silence is not. */
export function isTrouble(state: AgentState) {
  return state === 'fault' || state === 'lost_signal'
}

/** Whether the agent gets no further until a person looks after it. */
export function needsAttention(state: AgentState) {
  return state === 'waiting' || isTrouble(state)
}
