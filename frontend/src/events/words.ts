import type { Agent, StoredEvent } from '../api/types.ts'

const WORDS: Record<string, string> = {
  'agent.started': 'Session started',
  'agent.heartbeat': 'Sign of life',
  'agent.stopped': 'Session closed',
  'task.started': 'Task started',
  'task.completed': 'Task completed',
  'task.failed': 'Task failed',
  'task.interrupted': 'Task interrupted',
  'tool.started': 'Tool started',
  'tool.finished': 'Tool finished',
  'input.required': 'Needs an answer',
  'input.resolved': 'Got an answer',
  'system.signal_lost': 'Went silent',
  'system.offline': 'Silent for too long',
}

/** Every type this page knows. */
export const EVENT_TYPES = Object.keys(WORDS)

/** What an agent did last, in words. A type from a newer server is shown as it is. */
export function lastEvent({ last_event_type, waiting_tool }: Agent) {
  return waiting_tool
    ? `Wants to use ${waiting_tool}`
    : (WORDS[last_event_type] ?? last_event_type)
}

/** What happened, in words, with the details that the event carries. */
export function describeEvent({ type, payload }: StoredEvent) {
  const { tool, outcome, duration_ms, reason } = payload
  const words = WORDS[type] ?? type

  if (type === 'input.required' && tool) return `Wants to use ${tool}`
  if (type === 'tool.started' && tool) return `${tool} started`
  if (type === 'tool.finished') {
    const time =
      typeof duration_ms === 'number' ? ` after ${inSeconds(duration_ms)}` : ''
    return `${tool ?? 'Tool'} ${outcome === 'error' ? 'failed' : 'finished'}${time}`
  }
  if (type === 'task.failed' && reason) {
    return `${words}: ${String(reason).replaceAll('_', ' ')}`
  }
  if (type === 'task.interrupted' && reason === 'permission_denied') {
    return 'Permission refused'
  }
  if (type === 'system.offline' && reason === 'parent_stopped') {
    return 'Ended with its session'
  }
  return words
}

function inSeconds(ms: number) {
  const seconds = ms / 1000
  // The space does not break, so that the unit stays with its number.
  return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}\u00a0s`
}
