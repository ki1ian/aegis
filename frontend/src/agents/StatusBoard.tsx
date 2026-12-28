import {
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { lastEvent } from '../events/words.ts'
import type { AgentNumbers } from '../api/types.ts'
import { useLive } from '../live/store.ts'
import { useTelemetry } from '../telemetry/store.ts'
import { describeToolTime } from '../telemetry/words.ts'
import { timeSince } from '../time/duration.ts'
import { useNow } from '../time/now.ts'
import lineStyles from './AgentLine.module.css'
import {
  boardRows,
  type AgentRow,
  type BoardRow,
  type SquadRow,
} from './rows.ts'
import { inspectAgent, selectAgent, useSelection } from './selection.ts'
import { StateLabel } from './StateLabel.tsx'
import { isTrouble } from './states.ts'
import styles from './StatusBoard.module.css'
import { useVisibleLines } from './visible.ts'

/** The height of a line in rem. All lines are equally high, so that their place can be computed. */
const LINE = 2.75

/** The numbers of an agent that the server does not mention, because there is nothing to count. */
const QUIET = { events_per_minute: 0, tool_time_ms: null, load_percent: 0 }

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
  const telemetry = useTelemetry((data) => data.telemetry)
  const numbers = useTelemetry((data) => data.agents)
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

  // Another panel can select an agent too. The board then shows where it is, but leaves the page
  // where it is.
  const showSelected = useEffectEvent(() => {
    const element = scroller.current!
    if (selectedIndex < 0 || element.contains(document.activeElement)) return

    const line = element.querySelector<HTMLElement>('[aria-current]')!
    const top = line.offsetTop
    const room = element.clientHeight - 2 * line.offsetHeight
    if (top < element.scrollTop || top > element.scrollTop + room) {
      element.scrollTop = top - room / 2
    }
  })
  useLayoutEffect(() => showSelected(), [selected])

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
            <span
              role="columnheader"
              className={styles.load}
              title="Share of the last 15 minutes in which the agent was active"
            >
              Load
            </span>
            <span
              role="columnheader"
              className={styles.number}
              title="Events in the last 60 seconds"
            >
              Events/min
            </span>
            <span
              role="columnheader"
              className={styles.number}
              title="Typical (median) time a tool ran in the last 15 minutes"
            >
              Tool time
            </span>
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
                className={`${lineStyles.line} ${styles.agent} ${styles.columns}`}
                data-key={row.agent.key}
                data-state={row.agent.state}
                data-surface={isTrouble(row.agent.state) ? 'alarm' : undefined}
                aria-current={index === selectedIndex || undefined}
                onClick={({ currentTarget }) => {
                  currentTarget.querySelector('button')!.focus()
                  inspectAgent(row.agent.key)
                }}
              >
                <AgentLine
                  row={row}
                  numbers={telemetry && (numbers[row.agent.key] ?? QUIET)}
                  now={now}
                  isTabStop={index === tabStop}
                />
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
  /** Null while they are not known yet. */
  numbers: Omit<AgentNumbers, 'key'> | null
  now: number
  isTabStop: boolean
}

function AgentLine({ row, numbers, now, isTabStop }: AgentLineProps) {
  const { agent, parent, depth } = row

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
          className={lineStyles.name}
          title={agent.name}
          aria-label={parent ? `${agent.name}, works for ${parent}` : undefined}
        >
          {agent.name}
        </button>
        {agent.role && <span className={styles.detail}>{agent.role}</span>}
      </span>
      <span role="cell">
        <StateLabel state={agent.state} />
      </span>
      <span role="cell">{timeSince(agent.state_since, now)}</span>
      <span
        role="cell"
        className={styles.load}
        style={{ '--load': `${numbers?.load_percent ?? 0}%` } as CSSProperties}
      >
        {numbers ? `${numbers.load_percent}%` : '–'}
      </span>
      <span role="cell" className={styles.number}>
        {numbers?.events_per_minute ?? '–'}
      </span>
      <span role="cell" className={styles.number}>
        {describeToolTime(numbers?.tool_time_ms ?? null)}
      </span>
      <span role="cell" className={styles.last}>
        <span className={styles.cut}>{lastEvent(agent)}</span>
        <span className={styles.detail}>
          heard {timeSince(agent.last_event_at, now)} ago
        </span>
      </span>
    </>
  )
}
