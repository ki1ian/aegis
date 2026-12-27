import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createFleet, FLEETS, live } from './agents.mjs'

/** The first steps of an agent's story, with the time since it began, in seconds. */
function firstHours(hours, seed, habits) {
  const steps = []
  let time = 0
  for (const step of live(seed, habits)) {
    time += step.after
    if (time > hours * 3600) return steps
    steps.push({ ...step, time })
  }
}

/** Which payload fields each type may have, read from the table in the public documentation. */
function documentedTypes() {
  const text = readFileSync(
    new URL('../../docs/EVENTS.md', import.meta.url),
    'utf8',
  )
  const rows = text.matchAll(/^\| `(\w+\.\w+)` +\|[^|]+\|([^|]*)\|$/gm)
  return new Map(
    [...rows].map(([, type, fields]) => [type, fields.match(/\w+/g) ?? []]),
  )
}

test('only sends what the event format allows', () => {
  const allowed = documentedTypes()
  assert.ok(allowed.size >= 11, 'the table of types was not found')

  for (const { type, payload = {} } of firstHours(
    24,
    1,
    FLEETS.trouble.habits,
  )) {
    assert.ok(allowed.has(type), `${type} is not in docs/EVENTS.md`)
    for (const field of Object.keys(payload)) {
      assert.ok(
        allowed.get(type).includes(field),
        `${type} may not have ${field}`,
      )
    }
  }
})

test('the same seed tells the same story, another seed a different one', () => {
  const story = firstHours(1, 7, FLEETS.small.habits)

  assert.deepEqual(firstHours(1, 7, FLEETS.small.habits), story)
  assert.notDeepEqual(firstHours(1, 8, FLEETS.small.habits), story)
})

test('an ordinary agent is never silent long enough to look crashed', () => {
  const steps = firstHours(24, 1, FLEETS.small.habits)

  assert.ok(Math.max(...steps.map((step) => step.after)) < 5 * 60)
})

test('the trouble fleet soon shows every kind of problem', () => {
  const fleet = createFleet(FLEETS.trouble.agents)
  const steps = fleet.flatMap((_, i) =>
    firstHours(0.25, 100_000 + i, FLEETS.trouble.habits),
  )
  const types = new Set(steps.map((step) => step.type))

  for (const type of ['task.failed', 'task.interrupted', 'input.required']) {
    assert.ok(types.has(type), `${type} is missing`)
  }
  assert.ok(steps.some((step) => step.payload?.outcome === 'error'))

  // A crash is an agent that starts again without having stopped.
  const crashes = fleet.filter((_, i) => {
    const lives = firstHours(2, 100_000 + i, FLEETS.trouble.habits)
      .map((step) => step.type)
      .filter((type) => type.startsWith('agent.'))
    return lives.some(
      (type, n) => type === 'agent.started' && lives[n - 1] === 'agent.started',
    )
  })
  assert.ok(crashes.length > 0, 'nobody crashed')
})

test('every agent has its own key, and sub-agents know their parent', () => {
  const fleet = createFleet(1000)
  const keys = new Set(fleet.map((agent) => agent.key))

  assert.equal(keys.size, 1000)
  const subAgents = fleet.filter((agent) => agent.parent_key)
  assert.equal(subAgents.length, 250)
  for (const { key, parent_key } of subAgents) {
    assert.ok(keys.has(parent_key))
    assert.notEqual(parent_key, key)
  }
})
