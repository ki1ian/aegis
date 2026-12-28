import type { Place } from './layout.ts'

/**
 * Where a key leads on the map. Left and right go through all agents one after the other, so that
 * everyone can be reached. Up and down go to whoever is closest in that direction.
 */
export function moveOnMap(
  places: Place[],
  from: string | undefined,
  key: string,
): Place | undefined {
  const at = places.findIndex((place) => place.key === from)
  switch (key) {
    case 'ArrowRight':
      return places[Math.min(at + 1, places.length - 1)]
    case 'ArrowLeft':
      return places[Math.max(at - 1, 0)]
    case 'Home':
      return places[0]
    case 'End':
      return places.at(-1)
    case 'ArrowUp':
    case 'ArrowDown':
      return at < 0 ? places[0] : closest(places, places[at], key)
  }
}

function closest(places: Place[], from: Place, key: 'ArrowUp' | 'ArrowDown') {
  const direction = key === 'ArrowDown' ? 1 : -1
  // Someone a little to the side is further off than someone straight ahead.
  const distance = ({ x, y }: Place) =>
    direction * (y - from.y) + 2 * Math.abs(x - from.x)

  return places
    .filter(({ y }) => direction * (y - from.y) > 0)
    .reduce(
      (best, place) =>
        best === from || distance(place) < distance(best) ? place : best,
      from,
    )
}
