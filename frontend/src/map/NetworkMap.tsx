import {
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { squadsOf, type SquadRow } from '../agents/rows.ts'
import { inspectAgent, selectAgent, useSelection } from '../agents/selection.ts'
import { STATES } from '../agents/states.ts'
import { StateSign } from '../agents/StateSign.tsx'
import type { Agent } from '../api/types.ts'
import { useLive } from '../live/store.ts'
import { useNow } from '../time/now.ts'
import { drawnAgents } from './drawn.ts'
import { layoutMap, TITLE_HEIGHT, type Place, type Region } from './layout.ts'
import { moveOnMap } from './move.ts'
import styles from './NetworkMap.module.css'
import { useView, type View } from './view.ts'

/** Every agent as a sign on a grid, next to its squad, with a line to the agent it works for. */
export function NetworkMap() {
  const agents = useLive((live) => live.agents)
  const isLive = useLive((live) => live.connection === 'live')
  const selected = useSelection((selection) => selection.selected)
  // Once a minute is often enough to notice who has been offline for an hour.
  const minute = Math.floor(useNow() / 60_000)
  const drawn = useMemo(
    () => drawnAgents(agents, selected, minute * 60_000),
    [agents, selected, minute],
  )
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
  return <Map drawn={drawn} selected={selected} left={left} />
}

interface MapProps {
  drawn: Agent[]
  selected: string | null
  /** How many agents are not drawn. */
  left: number
}

function Map({ drawn, selected, left }: MapProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const view = useView(scroller)
  const layout = useMemo(
    () => layoutMap(squadsOf(drawn), view.width),
    [drawn, view.width],
  )
  const places = layout.regions.flatMap((region) => region.places)
  const byKey = Object.fromEntries(drawn.map((agent) => [agent.key, agent]))
  const placeOf = Object.fromEntries(places.map((place) => [place.key, place]))
  const target = selected === null ? undefined : placeOf[selected]
  // Tab stops once at the whole map. This agent is always drawn, even out of sight, because the
  // keyboard would lose its place with it.
  const tabStop = target ?? places[0]

  // Another panel can select an agent too. The map then shows where it is.
  const showSelected = useEffectEvent(() => {
    const element = scroller.current!
    if (!target || element.contains(document.activeElement)) return
    const node = element.querySelector<HTMLElement>('[aria-current]')!
    const top = node.offsetTop
    const room = element.clientHeight - node.offsetHeight
    if (top < element.scrollTop || top > element.scrollTop + room) {
      element.scrollTop = top - room / 2
    }
  })
  useLayoutEffect(() => showSelected(), [selected, view.width])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const from = (event.target as HTMLElement).closest('li')?.dataset.agent
    const next = moveOnMap(places, from, event.key)
    if (!next) return

    event.preventDefault()
    // The agent has to be drawn before it can get the focus.
    flushSync(() => selectAgent(next.key))
    const node = scroller.current!.querySelector('[aria-current]')!
    node.querySelector('button')!.focus({ preventScroll: true })
    node.scrollIntoView({ block: 'nearest' })
  }

  const size = {
    '--cell-width': `${layout.cellWidth}rem`,
    '--title-height': `${TITLE_HEIGHT}rem`,
    height: `${layout.height}rem`,
  } as CSSProperties

  return (
    <div ref={scroller} data-surface="map" className={styles.scroller}>
      <div className={styles.map} style={size}>
        {layout.regions
          .filter(({ y, height }) => isVisible(view, y, y + height))
          .map((region) => (
            <RegionFrame key={region.row.squad ?? ''} region={region} />
          ))}
        <svg aria-hidden="true" className={styles.links}>
          {drawn.map(({ key, parent_key, state }) => {
            const from = placeOf[parent_key ?? '']
            const to = placeOf[key]
            if (!from || from === to) return null
            const [top, bottom] = [from.y, to.y].sort((a, b) => a - b)
            if (!isVisible(view, top, bottom)) return null
            return (
              <line
                key={key}
                data-state={state}
                data-selected={from === target || to === target || undefined}
                x1={onPixel(from.x)}
                y1={onPixel(from.y)}
                x2={onPixel(to.x)}
                y2={onPixel(to.y)}
              />
            )
          })}
        </svg>
        <ul aria-label="Agents on the map" onKeyDown={onKeyDown}>
          {places.map((place) => {
            if (place !== tabStop && !isVisible(view, place.y, place.y)) {
              return null
            }
            const agent = byKey[place.key]
            return (
              <Node
                key={place.key}
                place={place}
                agent={agent}
                parent={byKey[agent.parent_key ?? '']}
                isSelected={place === target}
                isTabStop={place === tabStop}
              />
            )
          })}
        </ul>
      </div>
      {left > 0 && (
        <p className={styles.left}>
          {left === 1
            ? '1 agent is not drawn, because it has'
            : `${left} agents are not drawn, because they have`}{' '}
          been offline for more than an hour.
        </p>
      )}
    </div>
  )
}

const isVisible = (view: View, top: number, bottom: number) =>
  bottom >= view.top && top <= view.bottom

function RegionFrame({ region }: { region: Region }) {
  const { row, x, y, width, height } = region
  return (
    <div
      className={styles.region}
      style={{
        left: `${x}rem`,
        top: `${y}rem`,
        width: `${width}rem`,
        height: `${height}rem`,
      }}
    >
      <p className={styles.title}>
        <span className={styles.squad}>{row.squad ?? 'No squad'}</span>
        <RegionCount row={row} />
      </p>
    </div>
  )
}

function RegionCount({ row: { agents, attention } }: { row: SquadRow }) {
  if (attention > 0) {
    return (
      <span className={styles.attention}>
        {attention} need{attention === 1 && 's'} attention
      </span>
    )
  }
  return (
    <span className={styles.count}>
      {agents} agent{agents !== 1 && 's'}
    </span>
  )
}

interface NodeProps {
  place: Place
  agent: Agent
  parent: Agent | undefined
  isSelected: boolean
  isTabStop: boolean
}

function Node({ place, agent, parent, isSelected, isTabStop }: NodeProps) {
  const { label } = STATES[agent.state]
  const relation = parent ? `, works for ${parent.name}` : ''
  const squad = agent.squad ? `, in ${agent.squad}` : ''

  return (
    <li
      data-agent={agent.key}
      data-state={agent.state}
      data-leads={place.leads || undefined}
      aria-current={isSelected || undefined}
      className={styles.node}
      style={{ left: onPixel(place.x), top: onPixel(place.y) }}
    >
      <button
        type="button"
        tabIndex={isTabStop ? 0 : -1}
        aria-label={`${agent.name}, ${label}${relation}${squad}`}
        title={`${agent.name}, ${label}`}
        onClick={() => inspectAgent(agent.key)}
      >
        {isSelected && (
          <svg
            aria-hidden="true"
            viewBox="0 0 44 44"
            className={styles.reticle}
          >
            <path d="M1 12V1H12 M32 1H43V12 M43 32V43H32 M12 43H1V32" />
          </svg>
        )}
        <span aria-hidden="true" className={styles.sign}>
          <StateSign state={agent.state} />
        </span>
        <span className={styles.name}>{agent.name}</span>
      </button>
    </li>
  )
}

/** Rounds to a sixteenth of a rem, usually a whole pixel. Between pixels, a sign looks off center. */
function onPixel(rem: number): string {
  return `${Math.round(rem * 16) / 16}rem`
}
