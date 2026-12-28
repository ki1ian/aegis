/** A place on the map. One unit is about the room that one agent needs. */
export interface Point {
  x: number
  y: number
}

/** What the map looks at: the place in the middle, and how many pixels one unit gets. */
export interface Camera extends Point {
  scale: number
}

/** The window onto the map, in pixels. */
export interface Size {
  width: number
  height: number
}

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

const MAX_SCALE = 150
/** With few agents, the whole fleet would otherwise fill the window with a few huge signs. */
const MAX_WHOLE_SCALE = 110
/** Free space around the whole fleet, in pixels. The names of the squads stand above them. */
const MARGIN = { side: 12, top: 48, bottom: 12 }

/** Shows the whole fleet. */
export function wholeFleet(box: Box, { width, height }: Size): Camera {
  const { side, top, bottom } = MARGIN
  const scale = Math.min(
    MAX_WHOLE_SCALE,
    Math.max(1, width - 2 * side) / (box.right - box.left),
    Math.max(1, height - top - bottom) / (box.bottom - box.top),
  )
  return {
    x: (box.left + box.right) / 2,
    y: (box.top + box.bottom) / 2 - (top - bottom) / 2 / scale,
    scale,
  }
}

/**
 * The closest allowed view. Nobody can zoom out further than the whole fleet or move away from it,
 * so the map never gets lost.
 */
export function limit(camera: Camera, box: Box, size: Size): Camera {
  const whole = wholeFleet(box, size)
  const scale = clamp(camera.scale, whole.scale, MAX_SCALE)
  const [spareX, spareY] = [size.width, size.height].map(
    (length) => (length / 2) * (1 / whole.scale - 1 / scale),
  )
  return {
    x: clamp(camera.x, whole.x - spareX, whole.x + spareX),
    y: clamp(camera.y, whole.y - spareY, whole.y + spareY),
    scale,
  }
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value))

export function toScreen(point: Point, camera: Camera, size: Size): Point {
  return {
    x: (point.x - camera.x) * camera.scale + size.width / 2,
    y: (point.y - camera.y) * camera.scale + size.height / 2,
  }
}

export function toMap(pixel: Point, camera: Camera, size: Size): Point {
  return {
    x: (pixel.x - size.width / 2) / camera.scale + camera.x,
    y: (pixel.y - size.height / 2) / camera.scale + camera.y,
  }
}

/** Zooms in or out, while the place under the pointer stays under it. */
export function zoomAt(
  pixel: Point,
  factor: number,
  camera: Camera,
  size: Size,
): Camera {
  const scale = Math.min(MAX_SCALE, camera.scale * factor)
  const place = toMap(pixel, camera, size)
  const moved = toMap(pixel, { ...camera, scale }, size)
  return {
    x: camera.x + place.x - moved.x,
    y: camera.y + place.y - moved.y,
    scale,
  }
}

/**
 * The way from one view to another, for a progress from 0 to 1. A long way goes up first and then
 * down again, so that people see where they are going.
 */
export function flight(from: Camera, to: Camera, size: Size) {
  const distance =
    (Math.hypot(to.x - from.x, to.y - from.y) *
      Math.min(from.scale, to.scale)) /
    Math.min(size.width, size.height)
  const climb = clamp(Math.log2(distance + 0.4), 0, 2.2)

  return (progress: number): Camera => {
    if (progress >= 1) return to
    // Starts and ends slowly
    const part =
      progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2
    const between = (a: number, b: number) => a + (b - a) * part
    return {
      x: between(from.x, to.x),
      y: between(from.y, to.y),
      scale: Math.exp(
        between(Math.log(from.scale), Math.log(to.scale)) -
          climb * 4 * part * (1 - part),
      ),
    }
  }
}
