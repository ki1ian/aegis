import { squadsOf, type AgentRow } from '../agents/rows.ts'
import type { Agent } from '../api/types.ts'
import type { Box, Point } from './camera.ts'

/** The place of an agent. */
export interface Star extends Point {
  key: string
  /** The agent it works for. */
  parent: string | null
  /** An agent with sub-agents is a little larger, and a sub-agent a little smaller. */
  size: number
}

/** A squad, as a cluster of its agents. */
export interface Cluster extends Point {
  squad: string | null
  radius: number
  stars: Star[]
}

export interface Galaxy {
  clusters: Cluster[]
  /** Everything together. */
  box: Box
}

interface Circle extends Point {
  radius: number
}

/** The angle that spreads points around a middle most evenly. Sunflowers use it for their seeds. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
/** Free space between two agents and between two squads. */
const AGENT_GAP = 0.35
const SQUAD_GAP = 0.8
/** How far apart the spots for agents are. More spots fill the squad better, but take longer. */
const SPREAD = 0.75
/** Most screens are wider than high, and so is the galaxy. */
const STRETCH = 1.45

/**
 * Gives every agent a place on the map. The same agents always get the same places, a change of
 * state moves nobody, and a new squad goes to the end of an arm.
 *
 * @param drawn the agents to draw
 * @param all every known agent. The oldest one of a squad decides its place, even if it is not drawn
 */
export function galaxyOf(drawn: Agent[], all: Agent[]): Galaxy {
  const since = new Map<string | null, string>()
  for (const { squad, first_seen_at } of all) {
    const known = since.get(squad)
    if (!known || first_seen_at < known) since.set(squad, first_seen_at)
  }
  const inOrder = drawn.toSorted((a, b) =>
    compare(a.first_seen_at + a.key, b.first_seen_at + b.key),
  )
  const squads = squadsOf(inOrder).sort((a, b) =>
    compare(since.get(a.row.squad) ?? '', since.get(b.row.squad) ?? ''),
  )

  const clusters = squads.map(({ row, families }, index) =>
    clusterOf(row.squad, families, index),
  )
  const places = alongTwoArms(clusters.map(({ radius }) => radius))
  const placed = clusters.map((cluster, i) => ({
    ...cluster,
    ...places[i],
    stars: cluster.stars.map((star) => moved(star, places[i])),
  }))

  return {
    clusters: placed,
    box: {
      left: Math.min(...placed.map(({ x, radius }) => x - radius)),
      right: Math.max(...placed.map(({ x, radius }) => x + radius)),
      top: Math.min(...placed.map(({ y, radius }) => y - radius)),
      bottom: Math.max(...placed.map(({ y, radius }) => y + radius)),
    },
  }
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

const moved = <T extends Point>(thing: T, by: Point): T => ({
  ...thing,
  x: thing.x + by.x,
  y: thing.y + by.y,
})

function clusterOf(squad: string | null, families: AgentRow[][], turn: number) {
  const groups = families.map((rows, i) => familyOf(rows, turn + i))
  const places = aroundTheMiddle(groups.map(({ radius }) => radius))
  const stars = groups.flatMap((group, i) =>
    group.stars.map((star) => moved(star, places[i])),
  )
  const reach = Math.max(...stars.map(({ x, y }) => Math.hypot(x, y)))
  // Rounded up, so that not every new agent moves the squads around it.
  return { squad, radius: Math.ceil(reach + 0.75), stars }
}

/**
 * An agent with everyone who works for it on a ring around it, and theirs around them.
 *
 * @param turn where the ring starts, so that neighbors do not all look the same
 */
function familyOf(
  [head, ...others]: AgentRow[],
  turn: number,
): { radius: number; stars: Star[] } {
  const { key, parent_key } = head.agent
  const star = { key, parent: parent_key, x: 0, y: 0 }

  const branches: AgentRow[][] = []
  for (const row of others) {
    if (row.depth === head.depth + 1) branches.push([row])
    else branches.at(-1)!.push(row)
  }
  if (branches.length === 0) return { radius: 1, stars: [{ ...star, size: 1 }] }

  const children = branches.map((rows, i) => familyOf(rows, turn + i))
  const widest = Math.max(...children.map(({ radius }) => radius))
  // On a ring with few children, the straight way between two of them is shorter than the arc.
  const ring = Math.max(
    widest + 1.2,
    children.length > 1 ? widest / Math.sin(Math.PI / children.length) : 0,
  )
  const stars = [
    { ...star, size: 1.25 },
    ...children.flatMap((child, i) => {
      const place = onRing(
        ring,
        turn * 1.7 + (2 * Math.PI * i) / children.length,
      )
      return child.stars.map((one) => ({
        ...moved(one, place),
        size: one.size * 0.85,
      }))
    }),
  ]
  if (children.length > 1) return { radius: ring + widest, stars }

  // The middle of a pair is between the two, which takes much less room.
  const middle = onRing((1 - ring - widest) / 2, turn * 1.7)
  return {
    radius: (1 + ring + widest) / 2,
    stars: stars.map((one) => moved(one, middle)),
  }
}

const onRing = (radius: number, angle: number): Point => ({
  x: radius * Math.cos(angle),
  y: radius * Math.sin(angle),
})

/** Puts circles around the middle, each on the first free spot of a sunflower. */
function aroundTheMiddle(radii: number[]): Circle[] {
  const placed: Circle[] = []
  let from = 0
  for (const radius of radii) {
    let spot: Circle
    let i = placed.length === 0 ? 0 : from
    do {
      const distance = SPREAD * Math.sqrt(i)
      spot = { ...onRing(distance, i * GOLDEN_ANGLE), radius }
      i++
    } while (!isFree(spot, placed, AGENT_GAP))
    // The spots further inside are nearly all taken now.
    from = Math.max(0, i - 60)
    placed.push(spot)
  }
  return placed
}

/**
 * Puts circles along two arms that wind around the middle, in turns. Each place depends only on the
 * circles before it, so another one at the end moves nobody.
 */
function alongTwoArms(radii: number[]): Circle[] {
  const placed: Circle[] = []
  // The arms start so that the first three squads stand side by side.
  const arms = [-1.5, Math.PI - 1.5].map((angle) => ({ angle, distance: 1 }))
  let sum = 0

  radii.forEach((radius, i) => {
    sum += radius
    const arm = arms[i % 2]
    // With each half turn, an arm gets this much further out, so that the other one fits between.
    const width = 2.6 * (sum / (i + 1))
    let spot = { x: 0, y: 0, radius }
    while (!isFree(spot, placed, SQUAD_GAP)) {
      // About the same step everywhere, although the way around gets longer.
      const step = 0.25 / arm.distance
      arm.angle += step
      arm.distance += (width * step) / Math.PI
      spot = {
        x: STRETCH * arm.distance * Math.cos(arm.angle),
        y: arm.distance * Math.sin(arm.angle),
        radius,
      }
    }
    placed.push(spot)
  })
  return placed
}

function isFree(spot: Circle, placed: Circle[], gap: number) {
  // What stands in the way was usually placed just before.
  return !placed.findLast(({ x, y, radius }) => {
    const [dx, dy] = [x - spot.x, y - spot.y]
    return dx * dx + dy * dy < (radius + spot.radius + gap) ** 2
  })
}
