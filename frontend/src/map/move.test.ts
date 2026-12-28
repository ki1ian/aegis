import { expect, it } from 'vitest'
import type { Star } from './galaxy.ts'
import { moveOnMap } from './move.ts'

/*
 * a  b  c
 *    d     e
 *          f
 */
const PLACES: Star[] = [
  ['a', 0, 0],
  ['b', 6, 0],
  ['c', 12, 0],
  ['d', 6, 4],
  ['e', 18, 4],
  ['f', 18, 8],
].map(([key, x, y]) => ({ key, x, y, parent: null, size: 1 }) as Star)

it.each([
  ['a', 'ArrowRight', 'b'],
  ['c', 'ArrowRight', 'd'],
  ['f', 'ArrowRight', 'f'],
  ['d', 'ArrowLeft', 'c'],
  ['a', 'ArrowLeft', 'a'],
  ['b', 'ArrowDown', 'd'],
  ['a', 'ArrowDown', 'd'],
  ['f', 'ArrowUp', 'e'],
  ['e', 'ArrowUp', 'c'],
  ['a', 'ArrowUp', 'a'],
  ['f', 'ArrowDown', 'f'],
  ['d', 'Home', 'a'],
  ['d', 'End', 'f'],
])('leads from %s with %s to %s', (from, key, to) => {
  expect(moveOnMap(PLACES, from, key)?.key).toBe(to)
})

it('leaves other keys alone', () => {
  expect(moveOnMap(PLACES, 'a', 'Enter')).toBeUndefined()
})
