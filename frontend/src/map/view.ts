import { useLayoutEffect, useState, type RefObject } from 'react'

/** Drawn above and below what can be seen, in rem, so that scrolling shows no gaps. */
const SPARE = 20
/** The part changes only after this much scrolling, because each change draws the map again. */
const STEP = 10

export interface View {
  /** The room for the map. */
  width: number
  /** The part of the map to draw. */
  top: number
  bottom: number
}

/** Which part of a map can be seen, in rem. */
export function useView(scroller: RefObject<HTMLElement | null>) {
  const [view, setView] = useState<View>({ width: 0, top: 0, bottom: SPARE })

  useLayoutEffect(() => {
    const element = scroller.current!

    function measure() {
      const size = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      )
      const rem = size || 16
      const top = Math.floor(element.scrollTop / rem / STEP) * STEP
      const next = {
        width: element.clientWidth / rem,
        top: top - SPARE,
        bottom: top + STEP + element.clientHeight / rem + SPARE,
      }
      setView((old) =>
        old.width === next.width &&
        old.top === next.top &&
        old.bottom === next.bottom
          ? old
          : next,
      )
    }

    measure()
    const resizes = new ResizeObserver(measure)
    resizes.observe(element)
    element.addEventListener('scroll', measure, { passive: true })
    return () => {
      resizes.disconnect()
      element.removeEventListener('scroll', measure)
    }
  }, [scroller])

  return view
}
