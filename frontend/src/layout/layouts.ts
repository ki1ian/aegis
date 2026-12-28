import { useSyncExternalStore } from 'react'

/** All modules, the most important first. */
export const MODULE_IDS = [
  'attention',
  'board',
  'feed',
  'map',
  'profile',
  'telemetry',
] as const
export type ModuleId = (typeof MODULE_IDS)[number]

export interface Layout {
  name: 'full' | 'columns' | 'stack' | 'phone'
  /** The narrowest window that gets this layout, in CSS pixels. */
  minWidth: number
  /** What has a place of its own, in reading order. The keyboard goes through them like this. */
  places: (ModuleId | 'tabs')[]
  /** The modules that share the place called tabs, one tab each. */
  tabs: ModuleId[]
}

/**
 * How the page is arranged, from the widest window to the narrowest. The less space there is, the
 * more modules move into the tabs. What needs a person's attention never does.
 */
export const LAYOUTS: Layout[] = [
  {
    name: 'full',
    minWidth: 1440,
    places: ['board', 'map', 'profile', 'feed', 'attention', 'telemetry'],
    tabs: [],
  },
  {
    name: 'columns',
    minWidth: 1024,
    places: ['board', 'map', 'tabs', 'feed', 'attention'],
    tabs: ['profile', 'telemetry'],
  },
  {
    name: 'stack',
    minWidth: 640,
    places: ['attention', 'board', 'feed', 'tabs'],
    tabs: ['map', 'profile', 'telemetry'],
  },
  {
    name: 'phone',
    minWidth: 0,
    places: ['attention', 'board', 'tabs'],
    tabs: ['feed', 'map', 'profile', 'telemetry'],
  },
]

const query = ({ minWidth }: Layout) => matchMedia(`(min-width: ${minWidth}px)`)

function currentLayout() {
  return LAYOUTS.find((layout) => query(layout).matches) ?? LAYOUTS.at(-1)!
}

function onLayoutChange(callback: () => void) {
  const queries = LAYOUTS.map(query)
  queries.forEach((list) => list.addEventListener('change', callback))
  return () =>
    queries.forEach((list) => list.removeEventListener('change', callback))
}

/** The layout for the current window width. Changes when the window does. */
export function useLayout() {
  return useSyncExternalStore(onLayoutChange, currentLayout)
}
