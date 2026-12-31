import { memo, useMemo } from 'react'
import type { Agent } from '../api/types.ts'
import { useArrowKeys } from '../layout/useArrowKeys.ts'
import { useLive } from '../live/store.ts'
import { timeSince } from '../time/duration.ts'
import { useNow } from '../time/now.ts'
import lineStyles from './AgentLine.module.css'
import { attentionList, attentionReason } from './attention.ts'
import styles from './AttentionList.module.css'
import { fullName, keepNumbers } from './names.ts'
import { inspectAgent, selectAgent, useSelection } from './selection.ts'
import { StateLabel } from './StateLabel.tsx'
import { isTrouble } from './states.ts'
import { ToolSign } from './ToolSign.tsx'

/** The agents that get no further without a person, most urgent first. */
export function AttentionList() {
  const agentsByKey = useLive((live) => live.agents)
  const isLive = useLive((live) => live.connection === 'live')
  const agents = useMemo(
    () => attentionList(Object.values(agentsByKey)),
    [agentsByKey],
  )
  const selected = useSelection((selection) => selection.selected)
  const now = useNow()
  const { tabStop, handlers } = useArrowKeys(
    agents.map(({ key }) => key),
    selectAgent,
  )

  if (agents.length === 0) {
    return (
      isLive && <p className={styles.empty}>Nothing needs you right now.</p>
    )
  }

  return (
    <ul aria-label="Needs attention" className={styles.list} {...handlers}>
      {agents.map((agent) => (
        <Line
          key={agent.key}
          agent={agent}
          name={fullName(agent, agentsByKey)}
          since={timeSince(agent.state_since, now)}
          isSelected={agent.key === selected}
          isTabStop={agent.key === tabStop}
        />
      ))}
    </ul>
  )
}

interface LineProps {
  agent: Agent
  name: string
  since: string
  isSelected: boolean
  isTabStop: boolean
}

/** Drawn again only when something in it changes, because after an outage the list can be long. */
const Line = memo(function Line(props: LineProps) {
  const { agent, name, since, isSelected, isTabStop } = props

  return (
    <li
      data-line={agent.key}
      data-state={agent.state}
      data-surface={isTrouble(agent.state) ? 'alarm' : undefined}
      aria-current={isSelected || undefined}
      className={`${lineStyles.line} ${styles.line}`}
      onClick={() => inspectAgent(agent.key)}
    >
      <span className={styles.who}>
        <ToolSign source={agent.source} />
        <button
          type="button"
          tabIndex={isTabStop ? 0 : -1}
          className={`${lineStyles.name} ${styles.name}`}
          title={name}
        >
          {keepNumbers(name)}
        </button>
      </span>
      <span className={styles.state}>
        <StateLabel state={agent.state} />
      </span>
      <span className={styles.reason}>{attentionReason(agent)}</span>
      <span className={styles.since}>{since}</span>
    </li>
  )
})
