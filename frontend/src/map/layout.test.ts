import { describe, expect, it } from 'vitest'
import { squadsOf } from '../agents/rows.ts'
import type { Agent } from '../api/types.ts'
import { agent } from '../test/agent.ts'
import { layoutMap } from './layout.ts'

const WIDE = 60

const layout = (agents: Agent[], width = WIDE) =>
  layoutMap(squadsOf(agents), width)

/** The place of each agent, in columns and rows counted from the first agent. */
function cells(agents: Agent[], width = WIDE) {
  const { regions, cellWidth } = layout(agents, width)
  const places = regions.flatMap((region) => region.places)
  const [first] = places
  return Object.fromEntries(
    places.map(({ key, x, y }) => [
      key,
      [
        Number(((x - first.x) / cellWidth).toFixed(2)),
        Number(((y - first.y) / 4.25).toFixed(2)),
      ],
    ]),
  )
}

const agents = (count: number, changes: Partial<Agent> = {}) =>
  Array.from({ length: count }, (_, i) =>
    agent(`${changes.squad ?? changes.parent_key ?? 'x'}${i}`, changes),
  )

describe('layoutMap', () => {
  it('puts sub-agents below the agent they work for', () => {
    expect(
      cells([
        agent('boss'),
        ...agents(3, { parent_key: 'boss' }),
        agent('deep', { parent_key: 'boss1' }),
      ]),
    ).toEqual({
      boss: [0, 0],
      boss0: [-1, 1],
      boss2: [0, 1],
      // Last, because it has a sub-agent of its own
      boss1: [1, 1],
      deep: [1, 2],
    })
  })

  it('continues in the next row when there are many sub-agents', () => {
    const places = cells([agent('boss'), ...agents(7, { parent_key: 'boss' })])
    expect(places.boss4).toEqual([2, 1])
    // Between two agents above, so that no link seems to lead through somebody
    expect(places.boss5).toEqual([-0.5, 2])
    expect(places.boss6).toEqual([0.5, 2])
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])(
    'leads no link behind another sub-agent, with %i of them',
    (count) => {
      for (const width of [14, 20, 60]) {
        const all = [agent('boss'), ...agents(count, { parent_key: 'boss' })]
        const [{ places }] = layout(all, width).regions
        if (count > 2 * Math.floor(width / 6.5) - 1) continue
        const [boss, ...others] = places
        for (const to of others) {
          for (const { x, y } of others.filter((other) => other.y < to.y)) {
            const passes =
              boss.x + ((to.x - boss.x) * (y - boss.y)) / (to.y - boss.y)
            expect(Math.abs(passes - x)).toBeGreaterThan(1)
          }
        }
      }
    },
  )

  it('moves nobody when a state changes', () => {
    const before = [...agents(9), ...agents(4, { squad: 'web' })]
    const after = before.map((one) => ({ ...one, state: 'offline' as const }))
    expect(cells(after)).toEqual(cells(before))
  })

  it.each([10, 22, 43, 60])(
    'never puts two agents or regions on top of each other, %i rem wide',
    (width) => {
      const { regions, cellWidth, height } = layout(
        [
          ...agents(1, { squad: 'app' }),
          ...agents(9, { squad: 'web' }),
          ...agents(12, { squad: 'web', parent_key: 'web2' }),
          ...agents(3, { squad: 'docs' }),
          ...agents(20),
        ],
        width,
      )
      const places = regions.flatMap((region) => region.places)
      expect(places).toHaveLength(45)

      places.forEach((a, i) =>
        places.slice(i + 1).forEach((b) => {
          const isApart =
            Math.abs(a.x - b.x) > cellWidth - 0.01 || Math.abs(a.y - b.y) > 4.24
          expect(isApart, `${a.key} and ${b.key}`).toBe(true)
        }),
      )
      regions.forEach((a, i) => {
        expect(a.x + a.width).toBeLessThanOrEqual(Math.max(width, 13))
        expect(a.y + a.height).toBeLessThanOrEqual(height)
        for (const { x, y } of a.places) {
          expect(x).toBeGreaterThan(a.x)
          expect(x).toBeLessThan(a.x + a.width)
          expect(y).toBeGreaterThan(a.y)
          expect(y).toBeLessThan(a.y + a.height)
        }
        regions.slice(i + 1).forEach((b) => {
          const isApart =
            a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y
          expect(isApart).toBe(true)
        })
      })
    },
  )

  it('puts squads side by side when there is room', () => {
    const squads = [
      ...agents(3, { squad: 'app' }),
      ...agents(3, { squad: 'web' }),
    ]
    const [app, web] = layout(squads, 60).regions
    expect(web.y).toBe(app.y)

    const [above, below] = layout(squads, 20).regions
    expect(below.y).toBeGreaterThan(above.y)
  })

  it('has nothing to draw without agents', () => {
    expect(layout([])).toMatchObject({ regions: [], height: 0 })
  })
})
