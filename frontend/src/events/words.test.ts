import { expect, it } from 'vitest'
import { event } from '../test/event.ts'
import { describeEvent } from './words.ts'

it.each([
  ['task.completed', {}, 'Task completed'],
  ['task.failed', {}, 'Task failed'],
  ['task.failed', { reason: 'rate_limit' }, 'Task failed: rate limit'],
  ['task.interrupted', { reason: 'stop' }, 'Task interrupted'],
  ['task.interrupted', { reason: 'permission_denied' }, 'Permission refused'],
  ['tool.started', { tool: 'Bash' }, 'Bash started'],
  ['tool.started', {}, 'Tool started'],
  [
    'tool.finished',
    { tool: 'Bash', outcome: 'ok', duration_ms: 2345 },
    'Bash finished after 2.3 s',
  ],
  [
    'tool.finished',
    { tool: 'Bash', outcome: 'error', duration_ms: 61_400 },
    'Bash failed after 61 s',
  ],
  ['tool.finished', {}, 'Tool finished'],
  ['input.required', { kind: 'approval', tool: 'Bash' }, 'Wants to use Bash'],
  ['input.required', { kind: 'question' }, 'Needs an answer'],
  ['system.signal_lost', {}, 'Went silent'],
  ['system.offline', {}, 'Silent for too long'],
  ['system.offline', { reason: 'parent_stopped' }, 'Ended with its session'],
  ['agent.promoted', { reason: 'merit' }, 'agent.promoted'],
])('describes %s with %j as "%s"', (type, payload, expected) => {
  const words = describeEvent(event(1, { type, payload }))
  expect(words.replaceAll('\u00a0', ' ')).toBe(expected)
})
