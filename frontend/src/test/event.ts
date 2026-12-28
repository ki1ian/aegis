import type { StoredEvent } from '../api/types.ts'

/** An event of agent "a". */
export function event(
  id: number,
  changes: Partial<StoredEvent> = {},
): StoredEvent {
  return {
    id,
    event_id: `event-${id}`,
    occurred_at: '2026-12-28T10:00:00Z',
    received_at: '2026-12-28T10:00:00Z',
    source: 'test',
    agent_key: 'a',
    type: 'task.started',
    payload: {},
    ...changes,
  }
}
