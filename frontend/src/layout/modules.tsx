import type { ReactNode } from 'react'
import { AttentionList } from '../agents/AttentionList.tsx'
import { StatusBoard } from '../agents/StatusBoard.tsx'
import { Feed } from '../events/Feed.tsx'
import { openEventLog } from '../events/log/open.ts'
import { NetworkMap } from '../map/NetworkMap.tsx'
import { AgentProfile } from '../profile/AgentProfile.tsx'
import { TelemetryPanel } from '../telemetry/TelemetryPanel.tsx'
import type { ModuleId } from './layouts.ts'
import { openLargeMap } from './visit.ts'

interface Module {
  title: string
  tab: string
  content: ReactNode
  action?: ReactNode
}

export const MODULES: Record<ModuleId, Module> = {
  attention: {
    title: 'Needs attention',
    tab: 'Attention',
    content: <AttentionList />,
  },
  board: { title: 'Status board', tab: 'Board', content: <StatusBoard /> },
  feed: {
    title: 'Operations feed',
    tab: 'Feed',
    content: <Feed />,
    action: (
      <button type="button" onClick={() => openEventLog()}>
        Search all events
      </button>
    ),
  },
  map: {
    title: 'Network map',
    tab: 'Map',
    content: <NetworkMap />,
    action: (
      <button type="button" onClick={openLargeMap}>
        Open large
      </button>
    ),
  },
  profile: {
    title: 'Agent profile',
    tab: 'Profile',
    content: <AgentProfile />,
  },
  telemetry: {
    title: 'Telemetry',
    tab: 'Telemetry',
    content: <TelemetryPanel />,
  },
}
