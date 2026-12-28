import { expect, it } from 'vitest'
import { timeSince } from './duration.ts'

it.each([
  ['10:00:00', '0 s'],
  ['10:00:59', '59 s'],
  ['10:01:00', '1 min'],
  ['10:59:59', '59 min'],
  ['12:05:00', '2 h 05 min'],
  ['09:59:58', '0 s'],
])('at %s, it is %s since 10:00:00', (now, expected) => {
  expect(
    timeSince('2026-12-28T10:00:00Z', Date.parse(`2026-12-28T${now}Z`)),
  ).toBe(expected)
})

it('counts days', () => {
  expect(
    timeSince('2026-12-28T10:00:00Z', Date.parse('2026-12-31T14:30:00Z')),
  ).toBe('3 d 4 h')
})
