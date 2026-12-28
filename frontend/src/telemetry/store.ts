import { useEffect } from 'react'
import { create } from 'zustand'
import { fetchTelemetry } from '../api/client.ts'
import type { AgentNumbers, Telemetry } from '../api/types.ts'
import { useLive } from '../live/store.ts'

const ASK_EVERY_MS = 5000

interface TelemetryData {
  /** The latest answer, or null before the first one. */
  telemetry: Telemetry | null
  /** By key. Agents that were quiet are missing. */
  agents: Record<string, AgentNumbers>
  /** Whether the last request went wrong. The numbers of the one before are kept. */
  failed: boolean
}

export const NO_TELEMETRY: TelemetryData = {
  telemetry: null,
  agents: {},
  failed: false,
}

/** How busy the agents are. The status board and the telemetry panel share one answer. */
export const useTelemetry = create<TelemetryData>()(() => NO_TELEMETRY)

/** The numbers of an agent that the server does not mention, because there is nothing to count. */
const QUIET = { events_per_minute: 0, tool_time_ms: null, load_percent: 0 }

/** How busy one agent is, or null while that is not known yet. */
export function useNumbersOf(key: string): Omit<AgentNumbers, 'key'> | null {
  return useTelemetry((data) => data.telemetry && (data.agents[key] ?? QUIET))
}

/** Keeps asking the server for the numbers, except while the connection is lost. */
export function useTelemetryUpdates() {
  const isLive = useLive((live) => live.connection === 'live')
  useEffect(() => (isLive ? keepAsking() : undefined), [isLive])
}

function keepAsking() {
  const stopped = new AbortController()
  let timer: ReturnType<typeof setTimeout>

  async function ask() {
    try {
      const telemetry = await fetchTelemetry(stopped.signal)
      useTelemetry.setState({
        telemetry,
        agents: Object.fromEntries(
          telemetry.agents.map((agent) => [agent.key, agent]),
        ),
        failed: false,
      })
    } catch {
      if (stopped.signal.aborted) return
      useTelemetry.setState({ failed: true })
    }
    // Only now, so that a slow server never has two requests to answer.
    if (!stopped.signal.aborted) timer = setTimeout(ask, ASK_EVERY_MS)
  }

  void ask()
  return () => {
    stopped.abort()
    clearTimeout(timer)
  }
}
