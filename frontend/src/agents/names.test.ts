import { expect, it } from 'vitest'
import type { Agent } from '../api/types.ts'
import { agent } from '../test/agent.ts'
import { keepNumbers, nameOf, roleBeside } from './names.ts'

const byKey = (...agents: Agent[]) =>
  Object.fromEntries(agents.map((one) => [one.key, one]))

it('puts the names of all agents above in front of a sub-agent', () => {
  const agents = byKey(
    agent('falcon'),
    agent('a', { name: 'Explore 2', parent_key: 'falcon' }),
    agent('b', { name: 'Plan 1', parent_key: 'a' }),
    agent('c', { name: 'Plan 1', parent_key: 'unknown' }),
  )
  expect(nameOf('falcon', agents)).toBe('FALCON')
  expect(nameOf('a', agents)).toBe('FALCON / Explore 2')
  expect(nameOf('b', agents)).toBe('FALCON / Explore 2 / Plan 1')
  expect(nameOf('c', agents)).toBe('Plan 1')
  expect(nameOf('deleted', agents)).toBe('deleted')
})

it('can handle agents that name each other as parent', () => {
  const agents = byKey(
    agent('a', { parent_key: 'b' }),
    agent('b', { parent_key: 'a' }),
  )
  expect(nameOf('a', agents)).toBe('B / A')
})

it('keeps numbers with their word', () => {
  expect(keepNumbers('FALCON / Explore 2 / Plan 1')).toBe(
    'FALCON / Explore\u00a02 / Plan\u00a01',
  )
  expect(keepNumbers('Code 7 reviewer')).toBe('Code 7 reviewer')
})

it('leaves out a role that the name already says', () => {
  expect(roleBeside(agent('a', { name: 'Explore 2', role: 'Explore' }))).toBe(
    null,
  )
  expect(roleBeside(agent('a', { name: 'FINCH', role: 'Explore' }))).toBe(
    'Explore',
  )
})
