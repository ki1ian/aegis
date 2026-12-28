import { describe, expect, it } from 'vitest'
import { describeMinute, describeToolTime } from './words.ts'

describe('describeToolTime', () => {
  it.each([
    [null, '–'],
    [0, '0 ms'],
    [999, '999 ms'],
    [1000, '1.0 s'],
    [9949, '9.9 s'],
    [9950, '10 s'],
    [59_499, '59 s'],
    [59_500, '1 min 00 s'],
    [185_000, '3 min 05 s'],
  ])('says %s ms as "%s"', (ms, text) => {
    expect(describeToolTime(ms)).toBe(text)
  })
})

describe('describeMinute', () => {
  it('names the current minute and those before', () => {
    expect(describeMinute(1)).toBe('Last minute')
    expect(describeMinute(15)).toBe('15 to 14 min ago')
  })
})
