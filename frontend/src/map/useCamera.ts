import {
  useEffectEvent,
  useLayoutEffect,
  useState,
  type RefObject,
} from 'react'
import {
  flight,
  limit,
  wholeFleet,
  type Box,
  type Camera,
  type Point,
  type Size,
} from './camera.ts'

type Draw = (
  context: CanvasRenderingContext2D,
  camera: Camera,
  size: Size,
) => void

/**
 * Moves a camera over a map and draws again when something changed. It does not go through React
 * for this, because a flight has 60 pictures a second.
 *
 * @param canvas where to draw
 * @param box everything on the map
 * @param draw called at most once per picture of the screen
 */
export function useCamera(
  canvas: RefObject<HTMLCanvasElement | null>,
  box: Box,
  draw: Draw,
) {
  const [camera] = useState(() => new MovingCamera(box))
  const onDraw = useEffectEvent(draw)

  useLayoutEffect(() => {
    camera.setBox(box)
  })
  useLayoutEffect(
    () => camera.start(canvas.current!, (...picture) => onDraw(...picture)),
    [canvas, camera],
  )
  return camera
}

const FLIGHT_MS = 900

export class MovingCamera {
  size: Size = { width: 0, height: 0 }
  /** How much larger than usual the user wants texts. The map grows with them. */
  rem = 1
  view: Camera

  private canvas: HTMLCanvasElement | null = null
  private draw: Draw = () => {}
  private box: Box
  private flying: { at: (progress: number) => Camera; since: number } | null =
    null
  private flightMs = FLIGHT_MS
  private picture: number | null = null

  constructor(box: Box) {
    this.box = box
    this.view = this.whole
  }

  get whole() {
    return wholeFleet(this.box, this.size)
  }

  /** Whether there is nothing more to see further out. */
  get isWhole() {
    return this.view.scale <= this.whole.scale * 1.001
  }

  /** Follows the size of the canvas and the theme, until the returned function is called. */
  start(canvas: HTMLCanvasElement, draw: Draw) {
    this.canvas = canvas
    this.draw = draw
    this.measure()

    const resizes = new ResizeObserver(() => this.measure())
    resizes.observe(canvas)
    // The colors come from the theme, and the fonts can arrive late.
    const redraw = () => this.redraw()
    const themes = new MutationObserver(redraw)
    themes.observe(document.documentElement, {
      attributeFilter: ['data-theme'],
    })
    document.fonts?.addEventListener('loadingdone', redraw)

    return () => {
      resizes.disconnect()
      themes.disconnect()
      document.fonts?.removeEventListener('loadingdone', redraw)
      if (this.picture !== null) cancelAnimationFrame(this.picture)
      this.picture = null
      this.flying = null
    }
  }

  setBox(box: Box) {
    this.change(() => (this.box = box))
  }

  private measure() {
    const root = getComputedStyle(document.documentElement)
    this.rem = (parseFloat(root.fontSize) || 16) / 16
    const { clientWidth, clientHeight } = this.canvas!
    this.change(
      () =>
        (this.size = {
          width: clientWidth / this.rem,
          height: clientHeight / this.rem,
        }),
    )
  }

  /** Someone who looks at the whole fleet still does so after the map or the window changed. */
  private change(apply: () => void) {
    const wasWhole = this.isWhole
    apply()
    this.view = wasWhole ? this.whole : limit(this.view, this.box, this.size)
    this.redraw()
  }

  moveTo(view: Camera) {
    this.flying = null
    this.view = limit(view, this.box, this.size)
    this.redraw()
  }

  /** Stays where it is on the screen, although the map under it moved. */
  shift({ x, y }: Point) {
    if (this.isWhole) return
    this.moveTo({ ...this.view, x: this.view.x + x, y: this.view.y + y })
  }

  flyTo(view: Camera, ms = FLIGHT_MS) {
    const target = limit(view, this.box, this.size)
    if (
      this.size.width === 0 ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      this.moveTo(target)
      return
    }
    this.flying = {
      at: flight(this.view, target, this.size),
      since: performance.now(),
    }
    this.flightMs = ms
    this.redraw()
  }

  redraw() {
    this.picture ??= requestAnimationFrame((time) => {
      this.picture = null
      if (this.flying) {
        const { at, since } = this.flying
        const progress = Math.max(0, (time - since) / this.flightMs)
        this.view = limit(at(progress), this.box, this.size)
        if (progress >= 1) this.flying = null
        else this.redraw()
      }
      this.paint()
    })
  }

  private paint() {
    const { canvas, size, view } = this
    const context = canvas?.getContext('2d')
    if (!canvas || !context || size.width === 0 || size.height === 0) return

    // A screen can have several pixels for each one that a page counts.
    const sharpness = devicePixelRatio * this.rem
    const width = Math.round(size.width * sharpness)
    const height = Math.round(size.height * sharpness)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    context.setTransform(sharpness, 0, 0, sharpness, 0, 0)
    this.draw(context, view, size)
  }
}
