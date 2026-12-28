import { useShallow } from 'zustand/react/shallow'
import { needsAttention } from '../agents/states.ts'
import { useLive } from '../live/store.ts'
import styles from './Counts.module.css'

/** How the whole fleet is doing, in four numbers. */
export function Counts() {
  const counts = useLive(
    useShallow(({ agents }) => {
      const states = Object.values(agents).map((agent) => agent.state)
      const offline = states.filter((state) => state === 'offline').length
      return {
        connected: states.length - offline,
        active: states.filter((state) => state === 'active').length,
        attention: states.filter(needsAttention).length,
        offline,
      }
    }),
  )

  return (
    <dl className={styles.counts} aria-label="Agents">
      {Object.entries(counts).map(([name, count]) => (
        <div
          key={name}
          className={styles.count}
          data-count={name}
          data-zero={count === 0 || undefined}
        >
          <dt className={styles.name}>{name}</dt>
          <dd className={styles.number}>{count.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  )
}
