import { useMemo } from 'react'
import { useSelection } from '../agents/selection.ts'
import type { Agent } from '../api/types.ts'
import { useLive } from '../live/store.ts'
import { useNow } from '../time/now.ts'
import { drawnAgents } from './drawn.ts'
import { galaxyOf } from './galaxy.ts'
import styles from './NetworkMap.module.css'
import { StarMap } from './StarMap.tsx'

/**
 * Every agent as a star, next to its squad, with a line to the agent it works for.
 *
 * @param isLarge whether the map has a page of its own
 */
export function NetworkMap({ isLarge = false }) {
  const agents = useLive((live) => live.agents)
  const isLive = useLive((live) => live.connection === 'live')
  const selected = useSelection((selection) => selection.selected)
  // Once a minute is often enough to notice who has been offline for an hour.
  const minute = Math.floor(useNow() / 60_000)
  const drawn = useMemo(
    () => drawnAgents(agents, selected, minute * 60_000),
    [agents, selected, minute],
  )
  const galaxy = useGalaxy(drawn, agents)
  const left = Object.keys(agents).length - drawn.length

  if (drawn.length === 0) {
    return (
      isLive && (
        <p className={styles.empty}>
          {left > 0
            ? 'Every agent has been offline for more than an hour.'
            : 'Agents appear here once they report.'}
        </p>
      )
    )
  }
  return (
    <StarMap galaxy={galaxy} agents={agents} left={left} isLarge={isLarge} />
  )
}

/** Changes only when somebody comes, leaves or moves to another squad, not with every event. */
function useGalaxy(drawn: Agent[], agents: Record<string, Agent>) {
  const members = JSON.stringify(
    drawn.map(({ key, squad, parent_key }) => [key, squad, parent_key]),
  )
  // eslint-disable-next-line react-hooks/exhaustive-deps -- "members" stands for both
  return useMemo(() => galaxyOf(drawn, Object.values(agents)), [members])
}
