import { describe, expect, it } from 'vitest'
import { flight, limit, toMap, toScreen, wholeFleet, zoomAt } from './camera.ts'

const SIZE = { width: 800, height: 400 }
const BOX = { left: -40, right: 40, top: -10, bottom: 10 }
const whole = wholeFleet(BOX, SIZE)

describe('camera', () => {
  it('shows the whole fleet with room for the names above', () => {
    for (const size of [SIZE, { width: 300, height: 900 }, SIZE]) {
      const camera = wholeFleet(BOX, size)
      const top = toScreen({ x: 0, y: BOX.top }, camera, size).y
      const bottom = toScreen({ x: 0, y: BOX.bottom }, camera, size).y
      expect(top).toBeGreaterThan(40)
      expect(bottom).toBeLessThan(size.height)
    }
    expect(toScreen({ x: BOX.left, y: 0 }, whole, SIZE).x).toBeCloseTo(12)
    expect(toScreen({ x: BOX.right, y: 0 }, whole, SIZE).x).toBeCloseTo(788)
  })

  it('does not blow up a single agent', () => {
    const box = { left: -1, right: 1, top: -1, bottom: 1 }
    expect(wholeFleet(box, SIZE).scale).toBeLessThanOrEqual(110)
  })

  it('works before the window has a size', () => {
    const camera = wholeFleet(BOX, { width: 0, height: 0 })
    expect(camera.scale).toBeGreaterThan(0)
  })

  it('translates between the map and the screen', () => {
    const camera = { x: 3, y: -2, scale: 20 }
    const place = { x: 7, y: 1 }
    const pixel = toScreen(place, camera, SIZE)
    expect(pixel).toEqual({ x: 480, y: 260 })
    expect(toMap(pixel, camera, SIZE)).toEqual(place)
  })

  it('keeps the place under the pointer when it zooms', () => {
    const pixel = { x: 100, y: 300 }
    const camera = { x: 3, y: -2, scale: 20 }
    const closer = zoomAt(pixel, 1.5, camera, SIZE)
    expect(closer.scale).toBe(30)
    const [before, after] = [camera, closer].map((c) => toMap(pixel, c, SIZE))
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)

    const closest = zoomAt(pixel, 1000, camera, SIZE)
    expect(toMap(pixel, closest, SIZE).x).toBeCloseTo(before.x)
  })

  it('never goes further out than the whole fleet, or away from it', () => {
    expect(limit({ x: 30, y: 9, scale: 0.1 }, BOX, SIZE)).toEqual(whole)

    // At most up to the edges of what the whole fleet shows
    const far = limit({ x: 999, y: -999, scale: 40 }, BOX, SIZE)
    const corner = { x: SIZE.width, y: 0 }
    const [end, wholeEnd] = [far, whole].map((c) => toMap(corner, c, SIZE))
    expect(end.x).toBeCloseTo(wholeEnd.x)
    expect(end.y).toBeCloseTo(wholeEnd.y)

    const inside = { x: 5, y: 1, scale: 40 }
    expect(limit(inside, BOX, SIZE)).toEqual(inside)
  })

  it('flies from one view to another, over a long way with a look from above', () => {
    const [from, to] = [
      { x: -30, y: 0, scale: 50 },
      { x: 30, y: 5, scale: 60 },
    ]
    const at = flight(from, to, SIZE)
    expect(at(0).x).toBeCloseTo(from.x)
    expect(at(0).scale).toBeCloseTo(from.scale)
    expect(at(1)).toEqual(to)
    expect(at(0.5).x).toBeCloseTo(0)
    expect(at(0.5).scale).toBeLessThan(25)

    const near = flight(from, { ...from, x: -29, scale: 55 }, SIZE)
    expect(near(0.5).scale).toBeGreaterThan(50)
  })
})
