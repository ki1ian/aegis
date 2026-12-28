import type { Agent } from '../api/types.ts'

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

/** What an agent did last, in words. A type from a newer server is shown as it is. */
export function lastEvent({ last_event_type, waiting_tool }: Agent) {
  return waiting_tool
    ? `Wants to use ${waiting_tool}`
    : (WORDS[last_event_type] ?? last_event_type)
}
