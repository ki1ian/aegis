import { expect, it } from 'vitest'
import { agent } from '../test/agent.ts'
import { findAgents, matches } from './search.ts'

const agents = [
  agent('1', { name: 'KESTREL-10', squad: 'search' }),
  agent('2', { name: 'KESTREL-2', squad: 'web-shop', role: 'reviewer' }),
  agent('3', { name: 'KESTREL', squad: 'web-shop', state: 'offline' }),
  agent('4', { name: 'OLD-KESTREL' }),
  agent('5', { name: 'HERON', squad: 'web-shop' }),
]
const byKey = Object.fromEntries(agents.map((one) => [one.key, one]))
const find = (typed: string) => findAgents(byKey, typed).map(({ name }) => name)

it('finds agents by name, the best fit first and offline ones last', () => {
  expect(find('kes')).toEqual([
    'KESTREL-2',
    'KESTREL-10',
    'OLD-KESTREL',
    'KESTREL',
  ])
})

it('finds agents by squad, role and key', () => {
  expect(find('web-shop')).toEqual(['HERON', 'KESTREL-2', 'KESTREL'])
  expect(find('reviewer')).toEqual(['KESTREL-2'])
  expect(find('5')).toEqual(['HERON'])
})

it('finds a sub-agent by the name of the agent it works for', () => {
  const family = {
    a: agent('a', { name: 'FALCON' }),
    b: agent('b', { name: 'Explore 2', parent_key: 'a' }),
    c: agent('c', { name: 'Explore 2' }),
  }
  const keys = (typed: string) =>
    findAgents(family, typed).map(({ key }) => key)
  expect(keys('falcon')).toEqual(['a', 'b'])
  expect(keys('falcon explore')).toEqual(['b'])
})

it('needs every word, in any order', () => {
  expect(find('web kes')).toEqual(['KESTREL-2', 'KESTREL'])
  expect(find('web osprey')).toEqual([])
  expect(matches('Use the Dark theme', 'theme dark')).toBe(true)
})

it('finds no agents before something is typed', () => {
  expect(find('')).toEqual([])
  expect(find('  ')).toEqual([])
})
