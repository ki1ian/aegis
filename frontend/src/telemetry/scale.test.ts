import { expect, it } from 'vitest'
import { roundTop } from './scale.ts'

it.each([
  [0, 10],
  [10, 10],
  [11, 20],
  [41, 60],
  [100, 100],
  [101, 200],
  [950, 1000],
  [18_000, 20_000],
])('a chart up to %i ends at %i', (highest, top) => {
  expect(roundTop(highest)).toBe(top)
})
