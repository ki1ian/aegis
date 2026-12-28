import { create } from 'zustand'

interface Selection {
  /** The key of the selected agent. All panels share it. */
  selected: string | null
  /** Goes up each time someone asks to see the details of an agent. */
  inspections: number
}

export const NOTHING_SELECTED: Selection = { selected: null, inspections: 0 }

export const useSelection = create<Selection>()(() => NOTHING_SELECTED)

/** Marks an agent in all panels, for example while the arrow keys move past it. */
export function selectAgent(key: string) {
  useSelection.setState({ selected: key })
}

/** Selects an agent and brings its profile into view, also when that is behind a tab. */
export function inspectAgent(key: string) {
  useSelection.setState(({ inspections }) => ({
    selected: key,
    inspections: inspections + 1,
  }))
}
