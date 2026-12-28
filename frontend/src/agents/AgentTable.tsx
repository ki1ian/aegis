import { useLive } from '../live/store.ts'
import styles from './AgentTable.module.css'
import { STATES } from './states.ts'

/** A first plain list. The status board replaces it later. */
export function AgentTable() {
  const agents = useLive((live) => live.agents)

  return (
    <section data-surface="panel" aria-labelledby="agents-title">
      <h2 id="agents-title" className={styles.title}>
        Agents
      </h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Status</th>
            <th scope="col">Squad</th>
            <th scope="col">Since</th>
          </tr>
        </thead>
        <tbody>
          {Object.values(agents).map((agent) => {
            const { glyph, label } = STATES[agent.state]
            return (
              <tr key={agent.key}>
                <td className={styles.name}>{agent.name}</td>
                <td className={styles.state} data-state={agent.state}>
                  <span aria-hidden="true">{glyph}</span> {label}
                </td>
                <td>{agent.squad}</td>
                <td>{new Date(agent.state_since).toLocaleTimeString()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
