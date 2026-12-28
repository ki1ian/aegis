import { describe, expect, it } from 'vitest'
import type { Agent } from '../api/types.ts'
import { agent } from '../test/agent.ts'
import { drawnAgents } from './drawn.ts'

const NOW = Date.parse('2026-12-28T12:00:00Z')

const offline = (key: string, since: string, changes: Partial<Agent> = {}) =>
  agent(key, { state: 'offline', state_since: since, ...changes })

function drawn(agents: Agent[], selected: string | null = null) {
  const byKey = Object.fromEntries(agents.map((one) => [one.key, one]))
  return drawnAgents(byKey, selected, NOW).map(({ key }) => key)
}

describe('drawnAgents', () => {
  it('leaves out who has been offline for more than an hour', () => {
    expect(
      drawn([
        agent('works'),
        offline('just-left', '2026-12-28T11:30:00Z'),
        offline('gone', '2026-12-28T10:30:00Z'),
      ]),
    ).toEqual(['works', 'just-left'])
  })

  it('keeps the selected agent', () => {
    expect(drawn([offline('gone', '2026-12-27T10:00:00Z')], 'gone')).toEqual([
      'gone',
    ])
  })

  it('keeps everyone that a drawn agent works for, in the order given', () => {
    const long = '2026-12-27T10:00:00Z'
    expect(
      drawn([
        offline('top', long),
        offline('middle', long, { parent_key: 'top' }),
        offline('other', long, { parent_key: 'top' }),
        agent('sub', { parent_key: 'middle' }),
      ]),
    ).toEqual(['top', 'middle', 'sub'])
  })

  it('can handle agents that name each other or nobody known as parent', () => {
    expect(
      drawn([
        agent('a', { parent_key: 'b' }),
        agent('b', { parent_key: 'a' }),
        agent('c', { parent_key: 'unknown' }),
      ]),
    ).toEqual(['a', 'b', 'c'])
  })
})
