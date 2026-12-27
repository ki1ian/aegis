/**
 * Random choices that can be repeated: the same seed always gives the same choices.
 * (JavaScript's own Math.random cannot do that. This is the well-known "mulberry32".)
 */
export function createRandom(seed) {
  let state = seed

  function next() {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }

  return {
    chance: (probability) => next() < probability,
    between: (low, high) => low + next() * (high - low),
    pick: (list) => list[Math.floor(next() * list.length)],
  }
}
