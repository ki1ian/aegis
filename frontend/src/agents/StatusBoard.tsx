import {
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { lastEvent } from '../events/words.ts'
import { useLive } from '../live/store.ts'
import { useNumbersOf } from '../telemetry/store.ts'
import { describeToolTime } from '../telemetry/words.ts'
import { timeSince } from '../time/duration.ts'
import { useNow } from '../time/now.ts'
import lineStyles from './AgentLine.module.css'
import { roleBeside } from './names.ts'
import {
  boardRows,
  EARLIER_SESSIONS,
  type AgentRow,
  type BoardRow,
  type FoldRow,
  type SquadRow,
} from './rows.ts'
import { inspectAgent, selectAgent, useSelection } from './selection.ts'
import { StateLabel } from './StateLabel.tsx'
import { isTrouble } from './states.ts'
import styles from './StatusBoard.module.css'
import { ToolSign } from './ToolSign.tsx'
import { useVisibleLines } from './visible.ts'

/** The height of a line in rem. All lines are equally high, so that their place can be computed. */
const LINE = 2.75

/** How often to look for agents that can be folded away, in milliseconds. */
const FOLD_EVERY = 10_000

/** All agents by squad, with what they are doing. */
export function StatusBoard() {
  const agentsByKey = useLive((live) => live.agents)
  const isLive = useLive((live) => live.connection === 'live')
  const selected = useSelection((selection) => selection.selected)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const now = Math.floor(useNow() / FOLD_EVERY) * FOLD_EVERY
  const rows = useMemo(
    () => boardRows(Object.values(agentsByKey), { now, selected, opened }),
    [agentsByKey, now, selected, opened],
  )

  function toggle(id: string) {
    const changed = new Set(opened)
    if (!changed.delete(id)) changed.add(id)
    setOpened(changed)
  }

  if (rows.length === 0) {
    return isLive && <p className={styles.empty}>No agent has reported yet.</p>
  }
  return <Board rows={rows} toggle={toggle} />
}

interface BoardProps {
  rows: BoardRow[]
  /** Folds or unfolds the agents behind a line. */
  toggle: (id: string) => void
}

function Board({ rows, toggle }: BoardProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const { first, last } = useVisibleLines(scroller, LINE)
  const selected = useSelection((selection) => selection.selected)
  const now = useNow()
  // The fold that the keyboard is at. It is left as soon as an agent is selected.
  const [visit, setVisit] = useState<{ id: string; selected: string | null }>()
  const visitedFold = visit?.selected === selected ? visit?.id : undefined

  const selectedIndex = rows.findIndex(
    (row) => row.kind === 'agent' && row.agent.key === selected,
  )
  const earlierFrom = rows.findIndex(
    (row) => row.kind === 'fold' && row.id === EARLIER_SESSIONS,
  )
  // Tab stops once at the whole board; the arrow keys move inside it. This line is always drawn,
  // even out of sight, because the keyboard would lose its place with it.
  const tabStop = [
    rows.findIndex((row) => row.kind === 'fold' && row.id === visitedFold),
    selectedIndex,
    rows.findIndex((row) => row.kind !== 'squad'),
  ].find((index) => index >= 0)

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
    const stops = rows.filter((row) => row.kind !== 'squad')
    const focused = (event.target as HTMLElement).closest('[role=row]')
    const row = rows[Number(focused?.getAttribute('aria-rowindex')) - 2]
    const at = row ? stops.indexOf(row as AgentRow | FoldRow) : -1
    const next = {
      ArrowDown: Math.min(at + 1, stops.length - 1),
      ArrowUp: Math.max(at - 1, 0),
      Home: 0,
      End: stops.length - 1,
    }[event.key]
    if (next === undefined) return

    event.preventDefault()
    const stop = stops[next]
    // The line has to be drawn before it can get the focus.
    flushSync(() => {
      if (stop.kind === 'fold') setVisit({ id: stop.id, selected })
      else goTo(stop.agent.key, selectAgent)
    })
    const line = scroller.current!.querySelector('[data-tab-stop]')!
    line.querySelector('button')!.focus({ preventScroll: true })
    line.scrollIntoView({ block: 'nearest' })
  }

  function goTo(key: string, select: (key: string) => void) {
    setVisit(undefined)
    select(key)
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
            const isTabStop = index === tabStop
            const isSelected = index === selectedIndex
            const isInSight = index >= first && index <= last
            if (!isInSight && !isTabStop && !isSelected) return null

            const line = {
              role: 'row',
              'aria-rowindex': index + 2,
              'data-tab-stop': isTabStop || undefined,
              style: { top: `${index * LINE}rem` },
            }
            if (row.kind === 'squad') {
              // A squad can be on the board twice, the second time among the earlier sessions.
              const isEarlier = earlierFrom >= 0 && index > earlierFrom
              return (
                <div
                  key={`squad ${isEarlier} ${row.squad}`}
                  {...line}
                  className={styles.squad}
                >
                  <SquadLine row={row} />
                </div>
              )
            }
            if (row.kind === 'fold') {
              return (
                <div
                  key={`fold ${row.id}`}
                  {...line}
                  className={styles.fold}
                  onClick={({ currentTarget }) => {
                    currentTarget.querySelector('button')!.focus()
                    setVisit({ id: row.id, selected })
                    toggle(row.id)
                  }}
                >
                  <FoldLine row={row} isTabStop={isTabStop} />
                </div>
              )
            }
            return (
              <div
                key={row.agent.key}
                {...line}
                className={`${lineStyles.line} ${styles.agent} ${styles.columns}`}
                data-key={row.agent.key}
                data-state={row.agent.state}
                data-surface={isTrouble(row.agent.state) ? 'alarm' : undefined}
                aria-current={isSelected || undefined}
                onClick={({ currentTarget }) => {
                  currentTarget.querySelector('button')!.focus()
                  goTo(row.agent.key, inspectAgent)
                }}
              >
                <AgentLine row={row} now={now} isTabStop={isTabStop} />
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

function FoldLine({ row, isTabStop }: { row: FoldRow; isTabStop: boolean }) {
  return (
    <span
      role="cell"
      className={styles.callsign}
      style={{ '--depth': Math.min(row.depth, 3) } as CSSProperties}
      data-sub={row.depth > 0 || undefined}
    >
      <button
        type="button"
        tabIndex={isTabStop ? 0 : -1}
        className={lineStyles.name}
        aria-expanded={row.isOpen}
        aria-label={
          row.parent ? `${row.text}, worked for ${row.parent}` : undefined
        }
      >
        <span aria-hidden="true" className={styles.arrow}>
          {row.isOpen ? '▾' : '▸'}
        </span>
        {row.text}
      </button>
    </span>
  )
}

interface AgentLineProps {
  row: AgentRow
  now: number
  isTabStop: boolean
}

function AgentLine({ row, now, isTabStop }: AgentLineProps) {
  const { agent, parent, depth } = row
  const numbers = useNumbersOf(agent.key)
  const role = roleBeside(agent)

  return (
    <>
      <span
        role="cell"
        className={`${styles.callsign} ${styles.named}`}
        style={{ '--depth': Math.min(depth, 3) } as CSSProperties}
        data-sub={depth > 0 || undefined}
      >
        <ToolSign source={agent.source} />
        <span>
          <button
            type="button"
            tabIndex={isTabStop ? 0 : -1}
            className={lineStyles.name}
            title={agent.name}
            aria-label={
              parent ? `${agent.name}, works for ${parent}` : undefined
            }
          >
            {agent.name}
          </button>
          {role && <span className={styles.detail}>{role}</span>}
        </span>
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
