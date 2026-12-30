// Checks that a running Aegis works from end to end: it delivers the page with its files, takes an
// event, and knows the agent afterwards. Leaves one offline agent behind, which is why it is meant
// for CI and not for an Aegis in use.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readServer } from './server.mjs'

const { url, apiKey } = readServer()
const get = async (path) => {
  const response = await fetch(new URL(path, url))
  assert.equal(response.status, 200, `GET ${path} answers ${response.status}`)
  return response
}

const page = await (await get('/')).text()
assert.match(page, /<div id="root">/, 'the page is not at /')
const files = [...page.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1])
assert.ok(
  files.some((file) => file.endsWith('.js')),
  'the page has no script',
)
for (const file of files) await get(file)

const key = `smoke-test:${randomUUID()}`
for (const type of ['agent.started', 'agent.stopped']) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'X-Aegis-Key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schema_version: 1,
      event_id: randomUUID(),
      occurred_at: new Date().toISOString(),
      source: 'smoke-test',
      agent: { key },
      type,
    }),
  })
  assert.equal(response.status, 201, `${type}: ${await response.text()}`)
}

const { agents } = await (await get('/api/v1/agents')).json()
assert.equal(agents.find((agent) => agent.key === key)?.state, 'offline')

console.log(`Aegis works: the page with ${files.length} files, and an event.`)
