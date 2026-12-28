import { create } from 'zustand'

interface Selection {
  /** The key of the selected agent. All panels share it. */
  selected: string | null
}

export const useSelection = create<Selection>()(() => ({ selected: null }))

export function selectAgent(key: string) {
  useSelection.setState({ selected: key })
}
