import { describe, expect, it } from 'vitest'
import type { Agent } from '../api/types.ts'
import { agent } from '../test/agent.ts'
import { boardRows } from './rows.ts'

/** The board as text, with two spaces for each step to the right. */
function board(...agents: Agent[]) {
  return boardRows(agents).map((row) =>
    row.kind === 'squad'
      ? `[${row.squad}] ${row.agents}, ${row.attention} open`
      : '  '.repeat(row.depth) + row.agent.key,
  )
}

describe('boardRows', () => {
  it('sorts squads by name and agents without one to the end', () => {
    expect(
      board(
        agent('a'),
        agent('b', { squad: 'web' }),
        agent('c', { squad: 'app', state: 'waiting' }),
        agent('d', { squad: 'web', state: 'fault' }),
      ),
    ).toEqual([
      '[app] 1, 1 open',
      'c',
      '[web] 2, 1 open',
      'b',
      'd',
      '[null] 1, 0 open',
      'a',
    ])
  })

  it('puts sub-agents under their parent', () => {
    expect(
      board(
        agent('grandchild', { parent_key: 'child' }),
        agent('a'),
        agent('b'),
        agent('child', { parent_key: 'a' }),
      ),
    ).toEqual(['[null] 4, 0 open', 'a', '  child', '    grandchild', 'b'])
  })

  it('shows a sub-agent on its own when its parent is somewhere else', () => {
    expect(
      board(
        agent('a', { squad: 'app' }),
        agent('b', { squad: 'web', parent_key: 'a' }),
        agent('c', { squad: 'web', parent_key: 'unknown' }),
      ),
    ).toEqual(['[app] 1, 0 open', 'a', '[web] 2, 0 open', 'b', 'c'])
  })

  it('loses nobody when agents name each other or themselves as parent', () => {
    expect(
      board(
        agent('a', { parent_key: 'b' }),
        agent('b', { parent_key: 'a' }),
        agent('c', { parent_key: 'c' }),
      ),
    ).toEqual(['[null] 3, 0 open', 'a', '  b', 'c'])
  })

  it('puts what is entirely offline last, but not a parent with a busy sub-agent', () => {
    const offline = { state: 'offline' } as const
    expect(
      board(
        agent('closed', { squad: 'app', ...offline }),
        agent('a', { squad: 'web', ...offline }),
        agent('b', { squad: 'web', ...offline }),
        agent('child', { squad: 'web', parent_key: 'b' }),
        agent('c', { squad: 'web' }),
      ),
    ).toEqual([
      '[web] 4, 0 open',
      'b',
      '  child',
      'c',
      'a',
      '[app] 1, 0 open',
      'closed',
    ])
  })
})
