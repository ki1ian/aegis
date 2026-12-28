import { describe, expect, it } from 'vitest'
import type { Agent } from '../api/types.ts'
import { agent } from '../test/agent.ts'
import { galaxyOf } from './galaxy.ts'

/** Agents that appeared one after the other. */
function fleet(...squads: [name: string | null, count: number][]) {
  let second = 0
  return squads.flatMap(([squad, count]) =>
    Array.from({ length: count }, (_, i) =>
      agent(`${squad}${i}`, { squad, first_seen_at: at(second++) }),
    ),
  )
}

const at = (second: number) =>
  new Date(Date.UTC(2026, 11, 28, 10, 0, second)).toISOString()

const helpers = (count: number, parent: string, squad: string | null = null) =>
  Array.from({ length: count }, (_, i) =>
    agent(`${parent}-${i}`, { squad, parent_key: parent }),
  )

const galaxy = (agents: Agent[]) => galaxyOf(agents, agents)
const starsOf = (agents: Agent[]) =>
  galaxy(agents).clusters.flatMap(({ stars }) => stars)
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y)

describe('galaxyOf', () => {
  it.each([
    ['one agent', fleet([null, 1])],
    [
      'squads of different sizes',
      fleet(['app', 1], ['web', 40], ['docs', 5], [null, 90], ['api', 3]),
    ],
    [
      'large families',
      [
        ...fleet(['web', 6]),
        ...helpers(12, 'web2', 'web'),
        ...helpers(3, 'web2-4', 'web'),
        ...helpers(2, 'web3', 'web'),
      ],
    ],
    [
      '125 squads',
      fleet(
        ...Array.from(
          { length: 125 },
          (_, i) => [`s${i}`, 8] as [string, number],
        ),
      ),
    ],
  ])('gives everyone room: %s', (_, agents) => {
    const { clusters, box } = galaxy(agents)
    const stars = clusters.flatMap((cluster) => cluster.stars)
    expect(stars.map(({ key }) => key).sort()).toEqual(
      agents.map(({ key }) => key).sort(),
    )

    for (const cluster of clusters) {
      const { x, y, radius } = cluster
      expect(x - radius).toBeGreaterThanOrEqual(box.left)
      expect(y + radius).toBeLessThanOrEqual(box.bottom)
      cluster.stars.forEach((star, i) => {
        // The sign of an agent is less than half a unit wide.
        expect(distance(star, cluster)).toBeLessThan(radius - 0.5)
        for (const other of cluster.stars.slice(i + 1)) {
          expect(distance(star, other)).toBeGreaterThan(1.9)
        }
      })
    }
    clusters.forEach((one, i) =>
      clusters.slice(i + 1).forEach((other) => {
        expect(distance(one, other)).toBeGreaterThan(one.radius + other.radius)
      }),
    )
  })

  it('puts sub-agents on a ring around the agent they work for', () => {
    const [boss, ...others] = starsOf([
      agent('boss'),
      ...helpers(4, 'boss'),
      agent('boss-1-0', { parent_key: 'boss-1' }),
    ])
    expect(boss).toMatchObject({ key: 'boss', parent: null, size: 1.25 })

    const direct = others.filter(({ parent }) => parent === 'boss')
    expect(direct).toHaveLength(4)
    // boss-1 stands a little to the side, because it shares its spot with its own sub-agent.
    for (const star of direct.filter(({ key }) => key !== 'boss-1')) {
      expect(distance(star, boss)).toBeCloseTo(distance(direct[0], boss))
      expect(star.size).toBeLessThan(boss.size)
    }

    const deep = others.find(({ key }) => key === 'boss-1-0')!
    const parent = others.find(({ key }) => key === 'boss-1')!
    expect(distance(deep, parent)).toBeLessThan(distance(deep, boss))
  })

  it('moves nobody when a state changes', () => {
    const before = [...fleet(['web', 9], ['app', 4]), ...helpers(3, 'web1')]
    const after = before.map((one) => ({ ...one, state: 'offline' as const }))
    expect(galaxy(after)).toEqual(galaxy(before))
    expect(galaxy(before.toReversed())).toEqual(galaxy(before))
  })

  it('moves nobody when a new squad appears', () => {
    const before = fleet(['web', 9], ['app', 4], ['docs', 6])
    // Its name comes first, but it is new.
    const after = [
      ...before,
      agent('new', { squad: 'admin', first_seen_at: at(500) }),
    ]
    const { clusters } = galaxy(after)
    expect(clusters.map(({ squad }) => squad)).toEqual([
      'web',
      'app',
      'docs',
      'admin',
    ])
    expect(clusters.slice(0, 3)).toEqual(galaxy(before).clusters)
  })

  it('keeps the order of the squads when the oldest agent is not drawn', () => {
    const all = fleet(['web', 2], ['app', 2])
    const drawn = [
      ...all.slice(1),
      agent('late', { squad: 'web', first_seen_at: at(500) }),
    ].filter(({ key }) => key !== 'web1')
    expect(galaxyOf(drawn, all).clusters.map(({ squad }) => squad)).toEqual([
      'web',
      'app',
    ])
  })
})
