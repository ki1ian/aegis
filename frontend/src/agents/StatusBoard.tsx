import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { lastEvent } from '../events/words.ts'
import { useLive } from '../live/store.ts'
import { timeSince } from '../time/duration.ts'
import { useNow } from '../time/now.ts'
import {
  boardRows,
  type AgentRow,
  type BoardRow,
  type SquadRow,
} from './rows.ts'
import { selectAgent, useSelection } from './selection.ts'
import { isTrouble, STATES } from './states.ts'
import styles from './StatusBoard.module.css'
import { useVisibleLines } from './visible.ts'

/** The height of a line in rem. All lines are equally high, so that their place can be computed. */
const LINE = 2.75

/** All agents by squad, with what they are doing. */
export function StatusBoard() {
  const agentsByKey = useLive((live) => live.agents)
  const isLive = useLive((live) => live.connection === 'live')
  const rows = useMemo(
    () => boardRows(Object.values(agentsByKey)),
    [agentsByKey],
  )

  if (rows.length === 0) {
    return isLive && <p className={styles.empty}>No agent has reported yet.</p>
  }
  return <Board rows={rows} />
}

function Board({ rows }: { rows: BoardRow[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const { first, last } = useVisibleLines(scroller, LINE)
  const selected = useSelection((selection) => selection.selected)
  const now = useNow()

  const indexOf = (key: string | null) =>
    rows.findIndex((row) => row.kind === 'agent' && row.agent.key === key)
  // Tab stops once at the whole board; the arrow keys move inside it. This line is always drawn,
  // even out of sight, because the keyboard would lose its place with it.
  const selectedIndex = indexOf(selected)
  const tabStop =
    selectedIndex >= 0
      ? selectedIndex
      : rows.findIndex((row) => row.kind === 'agent')

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const agents = rows.filter((row) => row.kind === 'agent')
    const focused = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-key]',
    )?.dataset.key
    const at = agents.findIndex(({ agent }) => agent.key === focused)
    const next = {
      ArrowDown: Math.min(at + 1, agents.length - 1),
      ArrowUp: Math.max(at - 1, 0),
      Home: 0,
      End: agents.length - 1,
    }[event.key]
    if (next === undefined) return

    event.preventDefault()
    // The line has to be drawn before it can get the focus.
    flushSync(() => selectAgent(agents[next].agent.key))
    const line = scroller.current!.querySelector('[aria-current]')!
    line.querySelector('button')!.focus({ preventScroll: true })
    line.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div ref={scroller} className={styles.scroller}>
      <div
        role="table"
        aria-label="Agents"
        aria-rowcount={rows.length + 1}
        style={{ '--line-height': `${LINE}rem` } as CSSProperties}
      >
        <div role="rowgroup" className={styles.head}>
          <div role="row" aria-rowindex={1} className={styles.columns}>
            <span role="columnheader">Callsign</span>
            <span role="columnheader">Status</span>
            <span role="columnheader">For</span>
            <span role="columnheader" className={styles.last}>
              Last event
            </span>
          </div>
        </div>
        <div
          role="rowgroup"
          className={styles.lines}
          style={{ height: `${rows.length * LINE}rem` }}
          onKeyDown={onKeyDown}
        >
          {rows.map((row, index) => {
            if ((index < first || index > last) && index !== tabStop) {
              return null
            }
            const line = {
              role: 'row',
              'aria-rowindex': index + 2,
              style: { top: `${index * LINE}rem` },
            }
            return row.kind === 'squad' ? (
              <div
                key={`squad ${row.squad}`}
                {...line}
                className={styles.squad}
              >
                <SquadLine row={row} />
              </div>
            ) : (
              <div
                key={row.agent.key}
                {...line}
                className={`${styles.agent} ${styles.columns}`}
                data-key={row.agent.key}
                data-state={row.agent.state}
                data-surface={isTrouble(row.agent.state) ? 'alarm' : undefined}
                aria-current={index === selectedIndex || undefined}
                onClick={({ currentTarget }) => {
                  selectAgent(row.agent.key)
                  currentTarget.querySelector('button')!.focus()
                }}
              >
                <AgentLine row={row} now={now} isTabStop={index === tabStop} />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function SquadLine({ row: { squad, agents, attention } }: { row: SquadRow }) {
  return (
    <>
      <span role="cell" className={styles.squadName}>
        {squad ?? 'No squad'}
      </span>
      <span role="cell">
        {attention > 0 && (
          <span className={styles.attention}>
            {attention} need{attention === 1 && 's'} attention
          </span>
        )}
        {agents} agent{agents !== 1 && 's'}
      </span>
    </>
  )
}

interface AgentLineProps {
  row: AgentRow
  now: number
  isTabStop: boolean
}

function AgentLine({ row, now, isTabStop }: AgentLineProps) {
  const { agent, parent, depth } = row
  const { glyph, label } = STATES[agent.state]

  return (
    <>
      <span
        role="cell"
        className={styles.callsign}
        style={{ '--depth': Math.min(depth, 3) } as CSSProperties}
        data-sub={depth > 0 || undefined}
      >
        <button
          type="button"
          tabIndex={isTabStop ? 0 : -1}
          className={styles.name}
          title={agent.name}
          aria-label={parent ? `${agent.name}, works for ${parent}` : undefined}
        >
          {agent.name}
        </button>
        {agent.role && <span className={styles.detail}>{agent.role}</span>}
      </span>
      <span role="cell" className={styles.state}>
        <span aria-hidden="true">{glyph}</span> {label}
      </span>
      <span role="cell">{timeSince(agent.state_since, now)}</span>
      <span role="cell" className={styles.last}>
        <span className={styles.cut}>{lastEvent(agent)}</span>
        <span className={styles.detail}>
          heard {timeSince(agent.last_event_at, now)} ago
        </span>
      </span>
    </>
  )
}
