import type { Agent } from '../api/types.ts'

/** An agent at work, named after its key. */
export function agent(key: string, changes: Partial<Agent> = {}): Agent {
  return {
    key,
    name: key.toUpperCase(),
    renamed: false,
    source: 'test',
    squad: null,
    role: null,
    parent_key: null,
    state: 'active',
    state_since: '2026-12-28T10:00:00Z',
    first_seen_at: '2026-12-28T10:00:00Z',
    last_event_at: '2026-12-28T10:00:00Z',
    last_event_type: 'task.started',
    waiting_tool: null,
    ...changes,
  }
}
