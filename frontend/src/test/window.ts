import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Stands in for the parts of a window that jsdom does not have, because it draws nothing. */
export function fakeWindow({ width = 1440, dark = false } = {}) {
  const listeners = new Set<() => void>()

  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      const minWidth = query.match(/^\(min-width: (\d+)px\)$/)
      if (minWidth) return width >= Number(minWidth[1])
      if (query === '(prefers-color-scheme: dark)') return dark
      // Reports reduced motion, so that tests do not wait for animations.
      if (query === '(prefers-reduced-motion: reduce)') return true
      throw new Error(`The fake window does not know ${query}`)
    },
    addEventListener: (_: 'change', listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: 'change', listener: () => void) =>
      listeners.delete(listener),
  }))

  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView = () => {}
  HTMLCanvasElement.prototype.getContext = () => null
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }

  return {
    resize(newWidth: number) {
      width = newWidth
      act(() => listeners.forEach((listener) => listener()))
    },
    listeners,
  }
}
