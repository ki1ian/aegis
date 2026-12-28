import { useState, type FocusEvent, type KeyboardEvent } from 'react'

const idOf = (element: Element) =>
  element.closest<HTMLElement>('[data-line]')?.dataset.line

/**
 * Lets the arrow keys, Home and End move through a list with one button in each line. Tab stops only
 * once at the whole list.
 *
 * @param ids the ids of the lines, which each line also has as `data-line`
 * @param onMove gets the id of the line where the keys arrive
 * @returns the line whose button gets `tabIndex={0}`, and the handlers for the list
 */
export function useArrowKeys(ids: string[], onMove: (id: string) => void) {
  const [last, setLast] = useState<string>()
  const tabStop = last !== undefined && ids.includes(last) ? last : ids[0]

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const buttons = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        '[data-line] button',
      ),
    ]
    const at = buttons.indexOf(event.target as HTMLElement)
    const next = {
      ArrowDown: Math.min(at + 1, buttons.length - 1),
      ArrowUp: Math.max(at - 1, 0),
      Home: 0,
      End: buttons.length - 1,
    }[event.key]
    if (at < 0 || next === undefined) return

    event.preventDefault()
    buttons[next].focus({ preventScroll: true })
    buttons[next].closest('[data-line]')!.scrollIntoView({ block: 'nearest' })
    onMove(idOf(buttons[next])!)
  }

  return {
    tabStop,
    handlers: {
      onKeyDown,
      onFocus: (event: FocusEvent) => setLast(idOf(event.target)),
    },
  }
}
