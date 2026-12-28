import { attentionReason } from '../agents/attention.ts'
import { clearSelection } from '../agents/selection.ts'
import { StateLabel } from '../agents/StateLabel.tsx'
import { needsAttention } from '../agents/states.ts'
import type { Agent } from '../api/types.ts'
import { goToPanel } from '../layout/visit.ts'
import { connectionsOf } from '../profile/connections.ts'
import { timeSince } from '../time/duration.ts'
import { useNow } from '../time/now.ts'
import styles from './MapCard.module.css'

interface MapCardProps {
  agent: Agent
  agents: Record<string, Agent>
}

/** The most important facts about the selected agent. Its name leads to the whole profile. */
export function MapCard({ agent, agents }: MapCardProps) {
  const now = useNow()
  const { parent, subAgents } = connectionsOf(agent, agents)
  const facts = [
    ['Status for', timeSince(agent.state_since, now)],
    ['Squad', agent.squad ?? 'None'],
    ['Works for', parent?.name],
    ['Sub-agents', subAgents.length],
  ].filter(([, value]) => value)

  return (
    <aside aria-label="Selected agent" className={styles.card}>
      <button
        type="button"
        className={styles.name}
        onClick={() => goToPanel('profile')}
      >
        <strong>{agent.name}</strong>
        <span>Open profile ›</span>
      </button>
      <button
        type="button"
        aria-label="Close"
        className={styles.close}
        onClick={clearSelection}
      >
        ×
      </button>
      <p className={styles.state}>
        <StateLabel state={agent.state} />
        {needsAttention(agent.state) && <span>{attentionReason(agent)}</span>}
      </p>
      <dl className={styles.facts}>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}
