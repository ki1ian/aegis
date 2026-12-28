import type { AgentState } from '../api/types.ts'

interface Sign {
  /** Drawn on a square of 16 by 16, with the middle of the sign exactly in the middle. */
  path: string
  filled?: boolean
}

const circle = (radius: number) =>
  `M${8 - radius} 8a${radius} ${radius} 0 1 1 ${2 * radius} 0a${radius} ${radius} 0 1 1 ${-2 * radius} 0Z`

/**
 * The signs of the states as drawings. A letter sits a little off the middle, differently in each
 * font, which shows as soon as there is a circle around it.
 */
export const SIGNS: Record<AgentState, Sign> = {
  active: { path: circle(4.5), filled: true },
  idle: { path: 'M8 2.75 13.25 8 8 13.25 2.75 8Z' },
  waiting: { path: 'M8 2.75 13 11.25H3Z', filled: true },
  fault: { path: 'M4 4 12 12M12 4 4 12' },
  lost_signal: { path: `${circle(5.5)}M5.5 5.5 10.5 10.5M10.5 5.5 5.5 10.5` },
  offline: { path: circle(4.5) },
}

/** How thick the lines of a sign are, on the same square. */
export const SIGN_LINE = 1.75
