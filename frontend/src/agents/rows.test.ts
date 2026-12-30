import { describe, expect, it } from 'vitest'
import type { Agent } from '../api/types.ts'
import { agent } from '../test/agent.ts'
import { boardRows, EARLIER_SESSIONS } from './rows.ts'

/** The agents of these tests changed their state at 10:00. */
const at = (time: string) => Date.parse(`2026-12-28T${time}Z`)

/** The board as text, with two spaces for each step to the right. */
function boardAt(
  time: string,
  agents: Agent[],
  { selected = null as string | null, opened = [] as string[] } = {},
) {
  const view = { now: at(time), selected, opened: new Set(opened) }
  return boardRows(agents, view).map((row) => {
    if (row.kind === 'squad') {
      return `[${row.squad}] ${row.agents}, ${row.attention} open`
    }
    const text =
      row.kind === 'fold'
        ? `${row.isOpen ? '-' : '+'} ${row.text}`
        : row.agent.key
    return '  '.repeat(row.depth) + text
  })
}

const board = (...agents: Agent[]) => boardAt('10:01:00', agents)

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

describe('finished sub-agents', () => {
  const finished = {
    state: 'offline',
    last_event_type: 'agent.stopped',
    parent_key: 'a',
  } as const
  const family = [
    agent('a'),
    agent('b', finished),
    agent('c', { parent_key: 'a' }),
    agent('d', finished),
  ]

  it('are folded into one line below the others after 5 minutes', () => {
    expect(boardAt('10:05:00', family)).toEqual([
      '[null] 4, 0 open',
      'a',
      '  b',
      '  c',
      '  d',
    ])
    expect(boardAt('10:05:01', family)).toEqual([
      '[null] 4, 0 open',
      'a',
      '  c',
      '  + 2 finished',
    ])
  })

  it('stand below that line when it is open', () => {
    expect(boardAt('10:06:00', family, { opened: ['a'] })).toEqual([
      '[null] 4, 0 open',
      'a',
      '  c',
      '  - 2 finished',
      '  b',
      '  d',
    ])
  })

  it('stay in sight while they are selected', () => {
    expect(boardAt('10:06:00', family, { selected: 'b' })).toEqual([
      '[null] 4, 0 open',
      'a',
      '  b',
      '  c',
      '  + 1 finished',
    ])
    // In an open fold, a click on one must not move it.
    expect(
      boardAt('10:06:00', family, { selected: 'b', opened: ['a'] }),
    ).toEqual(boardAt('10:06:00', family, { opened: ['a'] }))
  })

  it('are not called finished when one only went silent', () => {
    const silent = agent('e', { ...finished, last_event_type: 'tool.started' })
    expect(boardAt('10:06:00', [...family, silent])).toContain('  + 3 offline')
  })

  it('wait for the agents that work for them', () => {
    const busy = agent('e', { parent_key: 'b' })
    expect(boardAt('10:06:00', [...family, busy])).toEqual([
      '[null] 5, 0 open',
      'a',
      '  b',
      '    e',
      '  c',
      '  + 1 finished',
    ])
  })
})

describe('earlier sessions', () => {
  const closed = { state: 'offline', last_event_type: 'agent.stopped' } as const
  const web = { squad: 'web' }
  const fleet = [
    agent('a', { ...closed, squad: 'app' }),
    agent('b', { ...closed, ...web }),
    agent('b1', { ...closed, ...web, parent_key: 'b' }),
    agent('c', web),
  ]

  it('are folded into one line at the end after an hour', () => {
    expect(boardAt('11:00:00', fleet)).toEqual([
      '[web] 3, 0 open',
      'c',
      'b',
      '  + 1 finished',
      '[app] 1, 0 open',
      'a',
    ])
    expect(boardAt('11:00:01', fleet)).toEqual([
      '[web] 1, 0 open',
      'c',
      '+ 2 earlier sessions',
    ])
  })

  it('stand below that line by squad when it is open', () => {
    expect(boardAt('12:00:00', fleet, { opened: [EARLIER_SESSIONS] })).toEqual([
      '[web] 1, 0 open',
      'c',
      '- 2 earlier sessions',
      '[app] 1, 0 open',
      'a',
      '[web] 2, 0 open',
      'b',
      '  + 1 finished',
    ])
  })

  it('stay in sight while they are selected', () => {
    expect(boardAt('12:00:00', fleet, { selected: 'a' })).toEqual([
      '[web] 1, 0 open',
      'c',
      '[app] 1, 0 open',
      'a',
      '+ 1 earlier session',
    ])
  })

  it('stay in sight while a sub-agent still works', () => {
    const busy = agent('b2', { ...web, parent_key: 'b' })
    expect(boardAt('12:00:00', [...fleet, busy])).toEqual([
      '[web] 4, 0 open',
      'b',
      '  b2',
      '  + 1 finished',
      'c',
      '+ 1 earlier session',
    ])
  })
})
