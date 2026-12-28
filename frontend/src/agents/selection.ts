import { create } from 'zustand'
import { showPanel } from '../layout/visit.ts'

interface Selection {
  /** The key of the selected agent. All panels share it. */
  selected: string | null
}

export const NOTHING_SELECTED: Selection = { selected: null }

export const useSelection = create<Selection>()(() => NOTHING_SELECTED)

/** Marks an agent in all panels, for example while the arrow keys move past it. */
export function selectAgent(key: string) {
  useSelection.setState({ selected: key })
}

export function clearSelection() {
  useSelection.setState(NOTHING_SELECTED)
}

/** Selects an agent and brings its profile into view, also when that is behind a tab. */
export function inspectAgent(key: string) {
  selectAgent(key)
  showPanel('profile')
}
