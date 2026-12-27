#!/usr/bin/env node
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs, parseEnv } from 'node:util'
import { createFleet, FLEETS, live } from './agents.mjs'

const HELP = `Plays a fleet of made-up agents, so there is something to see without real ones.

  node tools/simulator/simulator.mjs [fleet] [options]

Fleets
  small     8 agents with an ordinary day (default)
  large     1000 agents
  trouble   12 agents that fail, ask and crash a lot

Options
  --agents <number>   Use this many agents instead
  --speed <number>    2 is twice as fast. Default: 1
  --seed <number>     Another number gives another story, the same one every time. Default: 1

It reads API_KEY and SERVER_PORT from .env. Stop it with Ctrl+C.`

const { fleetName, agents, speed, seed } = readOptions()
const { url, apiKey } = readSettings()

const showEveryEvent = agents <= 20
let sent = 0
let waitingForServer = false

const fleet = createFleet(agents)
console.log(
  `Playing ${agents} agents (${fleetName}) for ${url}. Stop with Ctrl+C.`,
)
if (!showEveryEvent) {
  reportProgress()
}
await Promise.all(
  fleet.map((agent, i) =>
    play(agent, live(seed * 100_000 + i, FLEETS[fleetName].habits)),
  ),
)

async function play(agent, story) {
  for (const { after, type, payload } of story) {
    await sleep((after * 1000) / speed)
    await send({
      schema_version: 1,
      event_id: randomUUID(),
      occurred_at: new Date().toISOString(),
      source: 'simulator',
      agent,
      type,
      payload,
    })
    if (showEveryEvent) {
      console.log(
        `${agent.key.padEnd(14)} ${type.padEnd(17)} ${describe(payload)}`,
      )
    }
  }
}

/** Keeps trying until the server has the event. Sending it twice is harmless. */
async function send(event) {
  const body = JSON.stringify(event)
  while (true) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Aegis-Key': apiKey },
      body,
    }).catch(() => null)
    const answer = await response?.text().catch(() => null)

    if (response?.ok) {
      waitingForServer = false
      sent++
      return
    }
    if (response?.status === 401) {
      fail(
        'The server does not accept the key. Is API_KEY the same as when it was started?',
      )
    }
    if (response && response.status < 500 && response.status !== 429) {
      fail(`The server refused an event: ${answer}`)
    }
    if (!response && !waitingForServer) {
      waitingForServer = true
      console.log('The server does not answer. Trying again until it does.')
    }
    await sleep(2000)
  }
}

function describe(payload = {}) {
  const { tool, outcome, kind, reason } = payload
  return [kind, tool, outcome, reason].filter(Boolean).join(' ')
}

async function reportProgress() {
  const seconds = 5
  while (true) {
    const before = sent
    await sleep(seconds * 1000)
    console.log(
      `${sent} events sent, ${Math.round((sent - before) / seconds)} per second`,
    )
  }
}

function readOptions() {
  let parsed
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        agents: { type: 'string' },
        speed: { type: 'string', default: '1' },
        seed: { type: 'string', default: '1' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    fail(`${error.message}\n\n${HELP}`)
  }
  const { values, positionals } = parsed
  if (values.help) {
    console.log(HELP)
    process.exit()
  }
  const fleetName = positionals[0] ?? 'small'
  if (!Object.hasOwn(FLEETS, fleetName)) {
    fail(`There is no fleet named ${fleetName}.\n\n${HELP}`)
  }
  const agents = Number(values.agents ?? FLEETS[fleetName].agents)
  const speed = Number(values.speed)
  const seed = Number(values.seed)
  if (!Number.isInteger(agents) || agents < 1)
    fail('--agents must be a whole number from 1.')
  if (!(speed > 0)) fail('--speed must be a number above 0.')
  if (!Number.isInteger(seed)) fail('--seed must be a whole number.')
  return { fleetName, agents, speed, seed }
}

/** Real environment variables win over .env, as they do for the server. */
function readSettings() {
  const file = new URL('../../.env', import.meta.url)
  const settings = {
    ...(existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}),
    ...process.env,
  }
  if (!settings.API_KEY) {
    fail('There is no API_KEY. Copy .env.example to .env and fill it in.')
  }
  const server =
    settings.AEGIS_URL ?? `http://localhost:${settings.SERVER_PORT || 8080}`
  return { url: `${server}/api/v1/events`, apiKey: settings.API_KEY }
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
