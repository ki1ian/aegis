import { useLive } from '../live/store.ts'
import styles from './AgentTable.module.css'
import { STATES } from './states.ts'

/** A first plain list. The status board replaces it later. */
export function AgentTable() {
  const agentsByKey = useLive((live) => live.agents)
  const isLive = useLive((live) => live.connection === 'live')
  const agents = Object.values(agentsByKey)

  if (agents.length === 0) {
    return isLive && <p className={styles.empty}>No agent has reported yet.</p>
  }

  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Status</th>
          <th scope="col" className={styles.squad}>
            Squad
          </th>
          <th scope="col">Since</th>
        </tr>
      </thead>
      <tbody>
        {agents.map((agent) => {
          const { glyph, label } = STATES[agent.state]
          return (
            <tr key={agent.key}>
              <td className={styles.name}>{agent.name}</td>
              <td className={styles.state} data-state={agent.state}>
                <span aria-hidden="true">{glyph}</span> {label}
              </td>
              <td className={styles.squad}>{agent.squad}</td>
              <td className={styles.since}>
                {new Date(agent.state_since).toLocaleTimeString()}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
