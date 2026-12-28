import { useEffect, useEffectEvent, useRef, type RefObject } from 'react'
import { zoomAt, type Point } from './camera.ts'
import type { MovingCamera } from './useCamera.ts'

interface Handlers {
  /** The mouse points here, or nowhere on the map any more. */
  onHover: (pixel: Point | undefined) => void
  onClick: (pixel: Point) => void
}

/** A hand is never completely still. Less than this many pixels is a click, not a drag. */
const STILL = 6

/** Lets people move the map with a mouse or with their fingers. */
export function useGestures(
  surface: RefObject<HTMLElement | null>,
  camera: MovingCamera,
  handlers: Handlers,
) {
  const fingers = useRef(new Map<number, Point>())
  const moved = useRef(0)

  const onWheel = useEffectEvent((event: WheelEvent) => {
    const { view, size } = camera
    // With nothing left to see further out, the wheel scrolls the page as usual.
    if (event.deltaY > 0 && camera.isWhole) return
    event.preventDefault()
    // Browsers count in lines or pixels. Two fingers on a touchpad arrive as a wheel with Ctrl.
    const speed = event.deltaMode ? 0.05 : event.ctrlKey ? 0.01 : 0.0016
    const factor = Math.exp(-event.deltaY * speed)
    camera.moveTo(zoomAt(pixelOf(event), factor, view, size))
  })

  const onDown = useEffectEvent((event: PointerEvent) => {
    if (event.button !== 0) return
    fingers.current.set(event.pointerId, pixelOf(event))
    if (fingers.current.size === 1) moved.current = 0
  })

  const onMove = useEffectEvent((event: PointerEvent) => {
    const now = pixelOf(event)
    const old = fingers.current.get(event.pointerId)
    if (!old) {
      if (event.pointerType !== 'touch') handlers.onHover(now)
      return
    }
    fingers.current.set(event.pointerId, now)
    moved.current += Math.hypot(now.x - old.x, now.y - old.y)
    if (moved.current < STILL) return

    // From now on, the map gets every movement, also outside of it.
    surface.current!.setPointerCapture(event.pointerId)
    const { view, size } = camera
    const count = fingers.current.size
    let next = {
      ...view,
      x: view.x - (now.x - old.x) / view.scale / count,
      y: view.y - (now.y - old.y) / view.scale / count,
    }
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)
    if (other) {
      const [, still] = other
      const gap = ({ x, y }: Point) =>
        Math.max(1, Math.hypot(x - still.x, y - still.y))
      const middle = { x: (now.x + still.x) / 2, y: (now.y + still.y) / 2 }
      next = zoomAt(middle, gap(now) / gap(old), next, size)
    }
    camera.moveTo(next)
  })

  const onUp = useEffectEvent((event: PointerEvent) => {
    fingers.current.delete(event.pointerId)
  })

  const onClick = useEffectEvent((event: MouseEvent) => {
    if (moved.current < STILL) handlers.onClick(pixelOf(event))
  })

  const onLeave = useEffectEvent(() => handlers.onHover(undefined))

  /** The place on the map's window, in the pixels that the camera counts. */
  function pixelOf(event: MouseEvent): Point {
    const { left, top } = surface.current!.getBoundingClientRect()
    return {
      x: (event.clientX - left) / camera.rem,
      y: (event.clientY - top) / camera.rem,
    }
  }

  useEffect(() => {
    const element = surface.current!
    const all = new AbortController()
    const { signal } = all
    // React would listen passively, and then the page scrolls along.
    element.addEventListener('wheel', (event) => onWheel(event), {
      signal,
      passive: false,
    })
    element.addEventListener('pointerdown', (event) => onDown(event), {
      signal,
    })
    element.addEventListener('pointermove', (event) => onMove(event), {
      signal,
    })
    element.addEventListener('pointerleave', () => onLeave(), { signal })
    element.addEventListener('click', (event) => onClick(event), { signal })
    // A finger can leave the map and go up elsewhere.
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (event) => onUp(event), { signal })
    }
    return () => all.abort()
  }, [surface])
}
