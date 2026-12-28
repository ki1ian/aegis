import type { ReactNode } from 'react'
import { StatusBoard } from '../agents/StatusBoard.tsx'
import type { ModuleId } from './layouts.ts'
import { Planned } from './Planned.tsx'

interface Module {
  title: string
  /** A shorter title, so that all tabs fit on a phone. */
  tab: string
  content: ReactNode
}

/** What each module is called and shows. Most of them are only announced so far. */
export const MODULES: Record<ModuleId, Module> = {
  attention: {
    title: 'Needs attention',
    tab: 'Attention',
    content: (
      <Planned>
        Agents that wait for you, failed or went silent will be listed here.
      </Planned>
    ),
  },
  board: { title: 'Status board', tab: 'Board', content: <StatusBoard /> },
  feed: {
    title: 'Operations feed',
    tab: 'Feed',
    content: <Planned>The newest events will appear here.</Planned>,
  },
  map: {
    title: 'Network map',
    tab: 'Map',
    content: (
      <Planned>Agents and their connections will be drawn here.</Planned>
    ),
  },
  profile: {
    title: 'Agent profile',
    tab: 'Profile',
    content: (
      <Planned>Details about the selected agent will be shown here.</Planned>
    ),
  },
  telemetry: {
    title: 'Telemetry',
    tab: 'Telemetry',
    content: (
      <Planned>Charts of the last 15 minutes will be drawn here.</Planned>
    ),
  },
}
