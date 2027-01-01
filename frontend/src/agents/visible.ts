import { useLayoutEffect, useState, type RefObject } from 'react'

/** Lines that are drawn above and below the visible ones, so that scrolling shows no gaps. */
const SPARE = 8

/**
 * The first and the last index of the visible lines. Drawing only these keeps long lists fast.
 *
 * @param scroller the element that scrolls
 * @param lineHeight the height of every line in rem
 */
export function useVisibleLines(
  scroller: RefObject<HTMLElement | null>,
  lineHeight: number,
) {
  const [lines, setLines] = useState({ first: 0, last: SPARE })

  useLayoutEffect(() => {
    const element = scroller.current!

    function measure() {
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      )
      const line = lineHeight * (rem || 16)
      const first = Math.floor(element.scrollTop / line) - SPARE
      const last =
        Math.ceil((element.scrollTop + element.clientHeight) / line) + SPARE
      setLines((old) =>
        old.first === first && old.last === last ? old : { first, last },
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
  }, [scroller, lineHeight])

  return lines
}
