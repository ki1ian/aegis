import { useRef } from 'react'
import { attentionReason } from '../agents/attention.ts'
import { inspectAgent, useSelection } from '../agents/selection.ts'
import { StateLabel } from '../agents/StateLabel.tsx'
import { needsAttention } from '../agents/states.ts'
import { toolOf } from '../agents/tools.ts'
import { ToolSign } from '../agents/ToolSign.tsx'
import type { Agent } from '../api/types.ts'
import { describeEvent } from '../events/words.ts'
import { useLive } from '../live/store.ts'
import { useNumbersOf } from '../telemetry/store.ts'
import { describeToolTime } from '../telemetry/words.ts'
import { timeSince } from '../time/duration.ts'
import { useNow } from '../time/now.ts'
import { AgentName } from './AgentName.tsx'
import styles from './AgentProfile.module.css'
import { ConnectionArc } from './ConnectionArc.tsx'
import { allSubAgentsOf, connectionsOf } from './connections.ts'
import { useAgentEvents } from './useAgentEvents.ts'

/** Everything about the selected agent. */
export function AgentProfile() {
  const selected = useSelection((selection) => selection.selected)
  const agent = useLive((live) =>
    selected === null ? undefined : live.agents[selected],
  )

  if (!agent) {
    return (
      <p className={styles.empty}>Select an agent to see its details here.</p>
    )
  }
  return <Profile agent={agent} />
}

function Profile({ agent }: { agent: Agent }) {
  const agents = useLive((live) => live.agents)
  const numbers = useNumbersOf(agent.key)
  const now = useNow()
  const profile = useRef<HTMLDivElement>(null)
  const connections = connectionsOf(agent, agents)

  const facts = [
    ['Status for', timeSince(agent.state_since, now)],
    // On a narrow board, this is the only place for the agent's numbers.
    ['Load, 15 min', numbers ? `${numbers.load_percent}%` : '–'],
    [
      'Events per minute',
      numbers ? numbers.events_per_minute.toLocaleString('en') : '–',
    ],
    [
      'Typical tool time, 15 min',
      describeToolTime(numbers?.tool_time_ms ?? null),
    ],
    ['Last heard', `${timeSince(agent.last_event_at, now)} ago`],
    ['Squad', agent.squad ?? 'None'],
    ['Role', agent.role],
    ['Works for', connections.parent?.name],
    ['Sub-agents', connections.subAgents.length || 'None'],
    [
      'First seen',
      new Date(agent.first_seen_at).toLocaleString([], {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    ],
  ].filter(([, value]) => value)

  return (
    <div ref={profile} tabIndex={-1} className={styles.profile}>
      <AgentName
        key={agent.key}
        agent={agent}
        subAgents={allSubAgentsOf(agent, agents)}
      />
      <p className={styles.state}>
        <StateLabel state={agent.state} />
        {needsAttention(agent.state) && <span>{attentionReason(agent)}</span>}
      </p>
      <div className={styles.about}>
        <dl className={styles.facts}>
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt>Reported by</dt>
            <dd className={styles.tool}>
              <span aria-hidden="true">
                <ToolSign source={agent.source} />
              </span>
              {toolOf(agent.source).label}
            </dd>
          </div>
        </dl>
        <ConnectionArc
          agent={agent}
          connections={connections}
          onChoose={(key) => {
            inspectAgent(key)
            // The button that was pressed is gone now.
            profile.current!.focus()
          }}
        />
      </div>
      <LatestEvents agentKey={agent.key} />
    </div>
  )
}

function LatestEvents({ agentKey }: { agentKey: string }) {
  const { events, history } = useAgentEvents(agentKey)

  return (
    <section>
      <h4 className={styles.heading}>Latest events</h4>
      {history === 'failed' && (
        <p className={styles.note}>Earlier events could not be loaded.</p>
      )}
      <ol className={styles.events}>
        {events.map((event) => (
          <li key={event.id}>
            <time dateTime={event.received_at}>
              {new Date(event.received_at).toLocaleTimeString()}
            </time>
            <span>{describeEvent(event)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
