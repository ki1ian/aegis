import { SIGN_LINE, SIGNS } from '../agents/signs.ts'
import { attentionReason } from '../agents/attention.ts'
import { isTrouble, needsAttention, STATES } from '../agents/states.ts'
import type { Agent, AgentState } from '../api/types.ts'
import { timeSince } from '../time/duration.ts'
import { toScreen, type Camera, type Point, type Size } from './camera.ts'
import type { Cluster, Star } from './galaxy.ts'

/** From this scale on, agents have signs and names. Further out they are dots. */
export const NAMES_FROM = 11
/** From this scale on, there is room for what an agent is doing. */
const DETAILS_FROM = 85
/** A squad that is at least this many pixels wide has a larger name. */
const LARGE_SQUAD = 120

export interface Scene {
  clusters: Cluster[]
  stars: Map<string, Star>
  agents: Record<string, Agent>
  selected: string | null
  /** The squad and the agent under the pointer. */
  hovered: Cluster | undefined
  pointed: string | undefined
  /** Free space at the upper edge, where other things lie on the map. */
  top: number
  now: number
}

/** The colors and fonts of the theme. */
interface Look {
  text: string
  soft: string
  line: string
  background: string
  states: Record<AgentState, string>
  label: string
  data: string
}

function readLook(element: Element): Look {
  const style = getComputedStyle(element)
  const read = (name: string) => style.getPropertyValue(name).trim()
  return {
    text: read('--text'),
    soft: read('--text-soft'),
    line: read('--line'),
    background: read('--panel'),
    states: {
      active: read('--active'),
      idle: read('--idle'),
      waiting: read('--waiting'),
      fault: read('--fault'),
      lost_signal: read('--fault'),
      offline: read('--offline'),
    },
    label: read('--font-label'),
    data: read('--font-data'),
  }
}

/** Draws the part of the map that the camera sees. */
export function paint(
  context: CanvasRenderingContext2D,
  scene: Scene,
  camera: Camera,
  size: Size,
) {
  const { agents, selected, hovered, pointed } = scene
  const { scale } = camera
  const look = readLook(context.canvas)
  const at = (point: Point) => toScreen(point, camera, size)
  const isSeen = ({ x, y }: Point, reach: number) =>
    x > -reach &&
    x < size.width + reach &&
    y > -reach &&
    y < size.height + reach
  /** 0 where squads are glowing clusters, 1 where they are open. */
  const nearness = Math.min(1, Math.max(0, (scale - 9) / 14))

  context.clearRect(0, 0, size.width, size.height)
  paintDust(context, look, camera, size)

  const squads = scene.clusters
    .map((cluster) => ({
      cluster,
      ...at(cluster),
      radius: cluster.radius * scale,
      ...summary(cluster, agents),
    }))
    .filter((squad) => isSeen(squad, squad.radius * GLOW_REACH))

  for (const { cluster, x, y, radius, state } of squads) {
    context.globalAlpha = 1 - 0.85 * nearness
    paintGlow(context, look.states[state], x, y, radius * GLOW_REACH)

    const isHovered = cluster === hovered
    const isAlarm = isTrouble(state)
    context.globalAlpha = isHovered || isAlarm ? 1 : nearness
    context.strokeStyle = isHovered
      ? look.soft
      : isAlarm
        ? look.states[state]
        : look.line
    context.lineWidth = isAlarm ? 1.5 : 1
    ring(context, x, y, radius)
    context.stroke()
  }

  for (const { cluster } of squads) {
    for (const star of cluster.stars) {
      const parent = scene.stars.get(star.parent ?? '')
      if (!parent || parent === star) continue
      const { state } = agents[star.key]
      const isMine = star.key === selected || parent.key === selected
      const [from, to] = [at(parent), at(star)]
      context.globalAlpha = isMine ? 1 : 0.6
      context.strokeStyle = look.states[state]
      context.lineWidth = isMine ? 2.5 : Math.min(1.5, scale / 12)
      // Nothing comes through these any more.
      const isCut = state === 'lost_signal' || state === 'offline'
      context.setLineDash(isCut ? [3, 4] : [])
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
      context.stroke()
    }
  }
  context.setLineDash([])

  const write = writer(context, look, size)
  const named: { agent: Agent; x: number; y: number; reach: number }[] = []
  for (const { cluster } of squads) {
    for (const star of cluster.stars) {
      const agent = agents[star.key]
      const isSelected = star.key === selected
      const { x, y } = at(star)
      if (!isSeen({ x, y }, 90)) continue

      const hasSign = scale >= NAMES_FROM
      const radius =
        Math.min(17, Math.max(hasSign ? 5.5 : 1.3, scale * 0.36)) *
        Math.sqrt(star.size)
      const paintAgent = hasSign ? paintSign : paintDot
      paintAgent(context, look, agent.state, x, y, radius)
      if (isSelected) paintReticle(context, look, x, y, radius + 6)
      if (hasSign || isSelected) {
        const reach = radius + (isSelected ? 10 : 7)
        named.push({ agent, x, y, reach })
        write.keepFree(x, y, isSelected ? radius + 6 : radius)
      }
    }
  }
  context.globalAlpha = 1

  // Words never cover each other. The first ones get the space, so the most important come first.
  const isWanted = ({ key }: Agent) => key === selected || key === pointed
  named.sort(
    ({ agent: a }, { agent: b }) =>
      +isWanted(b) - +isWanted(a) ||
      +needsAttention(b.state) - +needsAttention(a.state),
  )
  named.filter(({ agent }) => isWanted(agent)).forEach(nameAgent)

  squads.sort(
    (a, b) =>
      +(b.cluster === hovered) - +(a.cluster === hovered) ||
      b.trouble - a.trouble ||
      b.waiting - a.waiting ||
      b.radius - a.radius,
  )
  // What needs a person must not get lost, so the numbers come before any name.
  const places = squads.map((squad) => {
    const isLarge = squad.radius * 2 > LARGE_SQUAD
    const height = isLarge ? 21 : 16
    const font = `600 ${isLarge ? 18 : 14}px ${look.label}`
    const count = [
      squad.trouble && `${STATES.fault.glyph} ${squad.trouble}`,
      squad.waiting && `${STATES.waiting.glyph} ${squad.waiting}`,
    ]
      .filter(Boolean)
      .join('  ')
    // Above the squad. If that is outside, the name comes in as far as the squad does.
    const above = squad.y - squad.radius - 4
    const bottom = Math.min(
      Math.max(above, scene.top + 2 * height),
      squad.y + squad.radius,
    )
    const line = {
      x: squad.x,
      y: bottom - height,
      font,
      height,
      color: count ? look.states[squad.state] : look.soft,
    }
    const isShown =
      count !== '' && squad.radius > 6
        ? write(count, line)
        : // Among the agents, a number that everyone can see anyway is only in the way.
          isLarge &&
          bottom === above &&
          write(
            squad.cluster.stars.length === 1
              ? '1 agent'
              : `${squad.cluster.stars.length} agents`,
            line,
          )
    return { squad, line: { ...line, y: line.y - (isShown ? height : 0) } }
  })
  for (const { squad, line } of places) {
    // Far out, a name on top of another squad would hide more than it says.
    const isInTheWay = squads.some(
      (other) =>
        other !== squad &&
        Math.abs(other.x - line.x) < other.radius + 20 &&
        Math.abs(other.y - line.y - line.height / 2) <
          other.radius * 0.6 + line.height / 2,
    )
    if (isInTheWay && scale < NAMES_FROM && squad.cluster !== hovered) continue
    write(squadName(squad.cluster), { ...line, color: look.text })
  }
  named.filter(({ agent }) => !isWanted(agent)).forEach(nameAgent)

  function nameAgent({ agent, x, y, reach }: (typeof named)[number]) {
    const hasDetails = scale >= DETAILS_FROM
    const height = hasDetails ? 19 : 15
    const name = {
      x,
      y: y + reach,
      font: `600 ${hasDetails ? 15 : 13}px ${look.data}`,
      height,
      color: agent.state === 'offline' ? look.states.offline : look.text,
    }
    if (!write(agent.name, name)) {
      const isAbove = write(agent.name, { ...name, y: y - reach - height })
      // Someone asked for this agent, so its name is more important than what it covers.
      if (!isAbove && isWanted(agent)) write.anyway(agent.name, name)
    } else if (hasDetails) {
      write(
        needsAttention(agent.state)
          ? attentionReason(agent)
          : `${STATES[agent.state].label} ${timeSince(agent.state_since, scene.now)}`,
        {
          x,
          y: y + reach + height,
          font: `500 13px ${look.data}`,
          height: 15,
          color: look.states[agent.state],
        },
      )
    }
  }
}

export const squadName = ({ squad }: Cluster) => squad ?? 'No squad'

/** What a squad looks like from far away: its worst state decides. */
function summary({ stars }: Cluster, agents: Record<string, Agent>) {
  const states = stars.map(({ key }) => agents[key].state)
  const trouble = states.filter(isTrouble).length
  const waiting = states.filter((state) => state === 'waiting').length
  const state: AgentState = trouble
    ? 'fault'
    : waiting
      ? 'waiting'
      : states.includes('active')
        ? 'active'
        : states.includes('idle')
          ? 'idle'
          : 'offline'
  return { trouble, waiting, state }
}

/** How much further than the squad itself its glow reaches. */
const GLOW_REACH = 1.7

const glows = new Map<string, HTMLCanvasElement>()

/** Drawing a stored picture is much faster than calculating the shades for every agent again. */
function paintGlow(
  context: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  radius: number,
) {
  let glow = glows.get(color)
  if (!glow) {
    glow = document.createElement('canvas')
    glow.width = glow.height = 128
    const brush = glow.getContext('2d')!
    const shades = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
    // The last two digits say how much of the color there is.
    shades.addColorStop(0, `${color}66`)
    shades.addColorStop(0.45, `${color}26`)
    shades.addColorStop(1, `${color}00`)
    brush.fillStyle = shades
    brush.fillRect(0, 0, 128, 128)
    glows.set(color, glow)
  }
  context.drawImage(glow, x - radius, y - radius, 2 * radius, 2 * radius)
}

/** Far away and always in the same places, so it moves less than the agents. This gives depth. */
const DUST = Array.from({ length: 260 }, (_, i) => ({
  x: (i * 0.754877) % 1,
  y: (i * 0.56984) % 1,
  light: 0.15 + ((i * 37) % 10) / 40,
}))

function paintDust(
  context: CanvasRenderingContext2D,
  look: Look,
  camera: Camera,
  { width, height }: Size,
) {
  const around = (value: number, length: number) =>
    ((value % length) + length) % length
  context.fillStyle = look.soft
  for (const { x, y, light } of DUST) {
    const shift = camera.scale * 0.24 * light
    context.globalAlpha = light
    context.fillRect(
      around(x * width - camera.x * shift, width),
      around(y * height - camera.y * shift, height),
      1.2,
      1.2,
    )
  }
}

function ring(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  context.beginPath()
  context.arc(x, y, radius, 0, 2 * Math.PI)
}

function paintDot(
  context: CanvasRenderingContext2D,
  look: Look,
  state: AgentState,
  x: number,
  y: number,
  radius: number,
) {
  context.globalAlpha = state === 'offline' ? 0.5 : 1
  context.fillStyle = look.states[state]
  ring(context, x, y, needsAttention(state) ? radius * 1.35 : radius)
  context.fill()
}

function paintSign(
  context: CanvasRenderingContext2D,
  look: Look,
  state: AgentState,
  x: number,
  y: number,
  radius: number,
) {
  const color = look.states[state]
  context.globalAlpha = state === 'active' || needsAttention(state) ? 0.9 : 0.25
  paintGlow(context, color, x, y, radius * 3)
  context.globalAlpha = 1
  context.fillStyle = look.background
  context.strokeStyle = color
  context.lineWidth = Math.max(1.2, radius / 8)
  if (state === 'offline') context.setLineDash([3, 3])
  ring(context, x, y, radius)
  context.fill()
  context.stroke()
  context.setLineDash([])

  const { path, filled } = SIGNS[state]
  // The signs are made for a square of 16, and fill a little more than half of the circle.
  const zoom = radius / 13
  context.save()
  context.translate(x - 8 * zoom, y - 8 * zoom)
  context.scale(zoom, zoom)
  context.lineWidth = SIGN_LINE
  context.lineJoin = 'round'
  context.fillStyle = color
  const shape = new Path2D(path)
  if (filled) context.fill(shape)
  context.stroke(shape)
  context.restore()
}

/** The four corners around the selected agent. */
function paintReticle(
  context: CanvasRenderingContext2D,
  look: Look,
  x: number,
  y: number,
  reach: number,
) {
  const length = Math.max(4, reach * 0.45)
  context.strokeStyle = look.text
  context.lineWidth = 2
  context.beginPath()
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    context.moveTo(x + i * reach, y + j * (reach - length))
    context.lineTo(x + i * reach, y + j * reach)
    context.lineTo(x + i * (reach - length), y + j * reach)
  }
  context.stroke()
}

interface Line {
  /** The middle of the line. */
  x: number
  /** Its upper edge. */
  y: number
  height: number
  font: string
  color: string
}

/** Writes words where nothing else is written yet, and says whether there was room. */
function writer(context: CanvasRenderingContext2D, look: Look, size: Size) {
  const taken: { left: number; right: number; top: number; bottom: number }[] =
    []
  context.textAlign = 'center'
  context.textBaseline = 'top'
  context.lineJoin = 'round'

  function boxOf(words: string, { x, y, height, font }: Line) {
    context.font = font
    const half = context.measureText(words).width / 2 + 3
    return { left: x - half, right: x + half, top: y, bottom: y + height }
  }

  function write(words: string, line: Line) {
    if (line.x < -100 || line.x > size.width + 100) return false
    const box = boxOf(words, line)
    const isTaken = taken.some(
      (other) =>
        box.left < other.right &&
        box.right > other.left &&
        box.top < other.bottom &&
        box.bottom > other.top,
    )
    if (!isTaken) write.anyway(words, line)
    return !isTaken
  }

  /** Writes also where something else is. */
  write.anyway = (words: string, line: Line) => {
    taken.push(boxOf(words, line))
    // An edge in the color of the background keeps the words readable above lines.
    context.strokeStyle = look.background
    context.lineWidth = 4
    context.strokeText(words, line.x, line.y)
    context.fillStyle = line.color
    context.fillText(words, line.x, line.y)
  }

  /** Makes sure that no words cover a sign. */
  write.keepFree = (x: number, y: number, radius: number) =>
    taken.push({
      left: x - radius,
      right: x + radius,
      top: y - radius,
      bottom: y + radius,
    })
  return write
}
