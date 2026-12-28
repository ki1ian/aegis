import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { attentionList } from '../agents/attention.ts'
import { inspectAgent, selectAgent, useSelection } from '../agents/selection.ts'
import { STATES } from '../agents/states.ts'
import type { Agent } from '../api/types.ts'
import { goToPanel } from '../layout/visit.ts'
import { useNow } from '../time/now.ts'
import { toMap, toScreen, zoomAt, type Camera, type Point } from './camera.ts'
import type { Cluster, Galaxy, Star } from './galaxy.ts'
import { MapCard } from './MapCard.tsx'
import { moveOnMap } from './move.ts'
import styles from './NetworkMap.module.css'
import { NAMES_FROM, paint, squadName } from './paint.ts'
import { useCamera } from './useCamera.ts'
import { useGestures } from './useGestures.ts'

interface StarMapProps {
  galaxy: Galaxy
  agents: Record<string, Agent>
  /** How many agents are not drawn. */
  left: number
  isLarge: boolean
}

/** A drawing of all agents that people can zoom, from the whole fleet down to a single agent. */
export function StarMap({ galaxy, agents, left, isLarge }: StarMapProps) {
  const selected = useSelection((selection) => selection.selected)
  const now = useNow()
  const [hovered, setHovered] = useState<Cluster>()
  const [pointed, setPointed] = useState<string>()
  /** The squad in the middle, or null in between. Undefined while everything can be seen. */
  const [place, setPlace] = useState<string | null>()

  const { clusters } = galaxy
  const list = useMemo(() => clusters.flatMap(({ stars }) => stars), [clusters])
  const stars = useMemo(
    () => new Map(list.map((star) => [star.key, star])),
    [list],
  )
  const star = selected === null ? undefined : stars.get(selected)

  const canvas = useRef<HTMLCanvasElement>(null)
  const camera = useCamera(canvas, galaxy.box, (context, view, size) => {
    // The way back to the whole fleet lies on the map as soon as there is one.
    const top = camera.isWhole ? 4 : 60
    paint(
      context,
      { clusters, stars, agents, selected, hovered, pointed, now, top },
      view,
      size,
    )
    const middle = clusterAt(clusters, view)
    setPlace(camera.isWhole ? undefined : middle ? squadName(middle) : null)
  })

  /** Shows a squad, or the agent in the middle if the squad would be too small to read. */
  function viewOf(cluster: Cluster, middle: Point): Camera {
    const { width, height } = camera.size
    const scale = Math.min(
      100,
      (Math.min(width, height) * 0.8) / (2 * cluster.radius),
    )
    if (scale >= NAMES_FROM) return { x: cluster.x, y: cluster.y, scale }
    return { x: middle.x, y: middle.y, scale: 2 * NAMES_FROM }
  }

  // Another panel can select an agent too, and so can the arrow keys. The map then shows it.
  const showSelected = useEffectEvent(() => {
    if (star) show(star)
  })
  useEffect(() => showSelected(), [selected])

  function show(star: Star) {
    const { view, size } = camera
    const { x, y } = toScreen(star, view, size)
    const edge = 32
    const isSeen =
      x > edge && x < size.width - edge && y > edge && y < size.height - edge
    if (isSeen && view.scale >= NAMES_FROM) return

    const cluster = clusters.find((one) => one.stars.includes(star))!
    const target = viewOf(cluster, star)
    camera.flyTo(
      view.scale > target.scale ? { ...star, scale: view.scale } : target,
    )
  }

  // When the squads move, the one that someone looks at stays in place.
  const before = useRef(clusters)
  useLayoutEffect(() => {
    const old = clusterAt(before.current, camera.view)
    const same = old && clusters.find(({ squad }) => squad === old.squad)
    if (same) camera.shift({ x: same.x - old.x, y: same.y - old.y })
    before.current = clusters
  }, [clusters, camera])

  const surface = useRef<HTMLDivElement>(null)
  useGestures(surface, camera, {
    onHover(pixel) {
      const under = pixel && underPointer(pixel)
      setHovered(under?.cluster)
      setPointed(under?.star?.key)
    },
    onClick(pixel) {
      const { cluster, star, at } = underPointer(pixel)
      if (star) choose(star.key)
      else if (cluster) camera.flyTo(viewOf(cluster, at))
    },
  })

  /** Far out, an agent is too small to point at, so there is only its squad. */
  function underPointer(pixel: Point) {
    const { view, size } = camera
    const at = toMap(pixel, view, size)
    const cluster = clusterAt(clusters, at)
    if (!cluster || view.scale < NAMES_FROM) return { cluster, at }

    const [distance, star] = cluster.stars
      .map((one) => [Math.hypot(one.x - at.x, one.y - at.y), one] as const)
      .reduce((best, one) => (one[0] < best[0] ? one : best))
    return { cluster, at, star: distance * view.scale < 30 ? star : undefined }
  }

  // The large map has a card for the agent, and only the dashboard has its profile.
  const choose = isLarge ? selectAgent : inspectAgent
  const open = isLarge ? () => goToPanel('profile') : inspectAgent

  function goTo(key: string) {
    // Selecting shows the agent, but not if it is selected already.
    if (key === selected && star) show(star)
    selectAgent(key)
  }

  function zoom(factor: number) {
    const { view, size } = camera
    const middle = { x: size.width / 2, y: size.height / 2 }
    camera.flyTo(zoomAt(middle, factor, view, size), 250)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const next = moveOnMap(list, star?.key, event.key)
    if (next) selectAgent(next.key)
    else if (event.key === 'Enter' && star) open(star.key)
    else if (event.key === '+' || event.key === '=') zoom(1.5)
    else if (event.key === '-') zoom(1 / 1.5)
    else if (event.key === '0') camera.flyTo(camera.whole)
    else return
    event.preventDefault()
  }

  const id = useId()
  const agent = star && agents[star.key]

  return (
    <div
      data-surface="map"
      data-large={isLarge || undefined}
      className={styles.map}
    >
      <div
        ref={surface}
        role="listbox"
        tabIndex={0}
        aria-label="Agents on the map"
        aria-activedescendant={agent && id}
        className={styles.sky}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {/* A drawing cannot be read aloud, so this says who is selected. */}
        {agent && (
          <div
            id={id}
            role="option"
            aria-selected="true"
            aria-setsize={list.length}
            aria-posinset={list.indexOf(star) + 1}
            className={styles.spoken}
          >
            {describe(agent, agents)}
          </div>
        )}
      </div>

      {place !== undefined && (
        <p className={styles.place}>
          <button type="button" onClick={() => camera.flyTo(camera.whole)}>
            Whole fleet
          </button>
          {place && <span>› {place}</span>}
        </p>
      )}
      <div className={styles.corner}>
        {left > 0 && (
          <p className={styles.left}>
            {left} offline for over an hour, not drawn
          </p>
        )}
        {isLarge && (
          <NextButton agents={agents} selected={selected} onChoose={goTo} />
        )}
      </div>
      <div role="group" aria-label="Zoom" className={styles.zoom}>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in (+)"
          onClick={() => zoom(1.8)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out (-)"
          onClick={() => zoom(1 / 1.8)}
        >
          −
        </button>
      </div>
      {isLarge && agent && <MapCard agent={agent} agents={agents} />}
    </div>
  )
}

const clusterAt = (clusters: Cluster[], { x, y }: Point) =>
  clusters.find((one) => Math.hypot(one.x - x, one.y - y) < one.radius)

function describe(agent: Agent, agents: Record<string, Agent>) {
  const parent = agents[agent.parent_key ?? '']
  return [
    agent.name,
    STATES[agent.state].label,
    parent && `works for ${parent.name}`,
    agent.squad && `in ${agent.squad}`,
  ]
    .filter(Boolean)
    .join(', ')
}

interface NextButtonProps {
  agents: Record<string, Agent>
  selected: string | null
  onChoose: (key: string) => void
}

/** Goes through everyone who needs a person, in the order of the attention list. */
function NextButton({ agents, selected, onChoose }: NextButtonProps) {
  const waiting = attentionList(Object.values(agents))
  if (waiting.length === 0) return null

  const at = waiting.findIndex(({ key }) => key === selected)
  const next = waiting[(at + 1) % waiting.length]
  return (
    <button
      type="button"
      className={styles.next}
      onClick={() => onChoose(next.key)}
    >
      Next that needs you ({waiting.length})
    </button>
  )
}
