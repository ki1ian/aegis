import type { CSSProperties } from 'react'
import { STATES } from '../agents/states.ts'
import { StateSign } from '../agents/StateSign.tsx'
import type { Agent } from '../api/types.ts'
import styles from './ConnectionArc.module.css'
import type { Connections } from './connections.ts'

/** More than this would not fit. The status board shows them all. */
const MOST = 5

// The drawing, in units of a tenth of a rem
const ROW = 20
const RADIUS = 52
const CENTER = 14

interface ConnectionArcProps {
  agent: Agent
  connections: Connections
  onChoose: (key: string) => void
}

/** The agent on the left, and on an arc around it whoever it works with. */
export function ConnectionArc(props: ConnectionArcProps) {
  const { agent, connections, onChoose } = props
  const { parent, subAgents } = connections
  const all = parent ? [parent, ...subAgents] : subAgents
  if (all.length === 0) return null

  const shown = all.slice(0, all.length > MOST ? MOST - 1 : MOST)
  const hidden = all.length - shown.length
  const lines = shown.length + (hidden > 0 ? 1 : 0)
  const height = Math.max(lines, 3) * ROW
  const middle = height / 2

  const places = Array.from({ length: lines }, (_, index) => {
    const y = middle + (index - (lines - 1) / 2) * ROW
    return { x: CENTER + Math.sqrt(RADIUS ** 2 - (y - middle) ** 2), y }
  })
  const at = ({ x, y }: { x: number; y: number }): CSSProperties => ({
    left: `${x / 10}rem`,
    top: `${y / 10}rem`,
  })

  return (
    <div className={styles.arc} style={{ height: `${height / 10}rem` }}>
      <svg
        aria-hidden="true"
        className={styles.lines}
        viewBox={`0 0 ${CENTER + RADIUS + 10} ${height}`}
        style={{
          width: `${(CENTER + RADIUS + 10) / 10}rem`,
          height: `${height / 10}rem`,
        }}
      >
        {[RADIUS, RADIUS - 20].map((radius) => (
          <path
            key={radius}
            d={`M${CENTER} ${middle - radius} a${radius} ${radius} 0 0 1 0 ${2 * radius}`}
          />
        ))}
        {places.map(({ x, y }) => (
          <line key={y} x1={CENTER} y1={middle} x2={x} y2={y} />
        ))}
      </svg>
      <span
        aria-hidden="true"
        className={styles.center}
        data-state={agent.state}
        style={at({ x: CENTER, y: middle })}
      >
        <StateSign state={agent.state} />
      </span>
      <ul aria-label="Connections">
        {shown.map((other, index) => {
          const { label } = STATES[other.state]
          const relation =
            other === parent ? 'this agent works for it' : 'sub-agent'
          return (
            <li key={other.key} style={at(places[index])}>
              <button
                type="button"
                className={styles.node}
                data-state={other.state}
                aria-label={`${other.name}, ${relation}, ${label}`}
                title={other.name}
                onClick={() => onChoose(other.key)}
              >
                <span aria-hidden="true" className={styles.sign}>
                  <StateSign state={other.state} />
                </span>
                <span className={styles.name}>{other.name}</span>
              </button>
            </li>
          )
        })}
        {hidden > 0 && (
          <li className={styles.more} style={at(places.at(-1)!)}>
            and {hidden} more
          </li>
        )}
      </ul>
    </div>
  )
}
