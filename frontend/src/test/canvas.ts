import { act } from '@testing-library/react'
import { vi } from 'vitest'

/**
 * Stands in for the drawing surface that jsdom does not have. It remembers the words of the last
 * picture and where they were written.
 */
export function fakeCanvas({ width = 800, height = 400 } = {}) {
  let frames: FrameRequestCallback[] = []
  let words: { text: string; x: number; y: number }[] = []
  const nothing = () => {}

  const context = {
    clearRect: () => (words = []),
    fillText: (text: string, x: number, y: number) =>
      words.push({ text, x, y }),
    measureText: (text: string) => ({ width: text.length * 7 }),
    createRadialGradient: () => ({ addColorStop: nothing }),
  }
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    return new Proxy(context, {
      get: (known, name) =>
        name === 'canvas'
          ? this
          : (known[name as keyof typeof known] ?? nothing),
      set: () => true,
    })
  } as never
  vi.stubGlobal('Path2D', class {})
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) =>
    frames.push(frame),
  )
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(height)

  /** Lets the browser draw what has changed. */
  function draw() {
    act(() => {
      const now = frames
      frames = []
      now.forEach((frame) => frame(performance.now()))
    })
  }

  return {
    words() {
      draw()
      return words.map(({ text }) => text)
    },
    find(text: string) {
      draw()
      const word = words.find((one) => one.text === text)
      if (!word) throw new Error(`"${text}" is not on the picture`)
      return { clientX: word.x, clientY: word.y }
    },
  }
}
