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
  /** The modules with a place of their own, in reading order. */
  panels: ModuleId[]
  /** The modules that share the last place, one tab each. */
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
    panels: ['board', 'map', 'attention', 'feed', 'profile', 'telemetry'],
    tabs: [],
  },
  {
    name: 'columns',
    minWidth: 1024,
    panels: ['board', 'map', 'attention', 'feed'],
    tabs: ['profile', 'telemetry'],
  },
  {
    name: 'stack',
    minWidth: 640,
    panels: ['attention', 'board', 'feed'],
    tabs: ['map', 'profile', 'telemetry'],
  },
  {
    name: 'phone',
    minWidth: 0,
    panels: ['attention', 'board'],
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
