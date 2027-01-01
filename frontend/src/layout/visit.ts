import { useEffect, useEffectEvent } from 'react'
import { create } from 'zustand'
import { currentLayout, type ModuleId } from './layouts.ts'
import { openPage } from './page.ts'

interface Visit {
  panel: ModuleId | null
  /** Whether the keyboard goes there too, or stays where it is. */
  moveFocus: boolean
}

const useVisit = create<Visit>()(() => ({ panel: null, moveFocus: false }))

/** Brings a panel into view, also when it is behind a tab. Does nothing where there is no such panel. */
export function showPanel(panel: ModuleId) {
  useVisit.setState({ panel, moveFocus: false })
}

/** Brings a panel into view and moves the keyboard into it. Only the map is on both pages. */
export function goToPanel(panel: ModuleId) {
  if (panel !== 'map' && currentLayout().name !== 'phone') openPage('dashboard')
  useVisit.setState({ panel, moveFocus: true })
}

export function openLargeMap() {
  openPage('map')
  goToPanel('map')
}

/** Back to the dashboard, to the place where the map was opened. */
export function closeLargeMap() {
  openPage('dashboard')
  goToPanel('map')
}

/** Tells the place that has one of these panels when someone wants to see it. */
export function useVisits(
  ids: ModuleId[],
  onVisit: (panel: ModuleId, moveFocus: boolean) => void,
) {
  const visit = useEffectEvent(({ panel, moveFocus }: Visit) => {
    if (panel && ids.includes(panel)) onVisit(panel, moveFocus)
  })
  useEffect(() => useVisit.subscribe((now) => visit(now)), [])
}

/** Moves the keyboard to the list in a panel, or to the panel itself if it has none. */
export function focusInside(panel: HTMLElement) {
  const list = panel.querySelector<HTMLElement>('[tabindex="0"]')
  if (list) {
    list.focus()
    return
  }
  // Temporary, because with a permanent tabindex every click into the panel would move the focus.
  panel.tabIndex = -1
  panel.focus()
  panel.addEventListener('blur', () => panel.removeAttribute('tabindex'), {
    once: true,
  })
}
