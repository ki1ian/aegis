import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { expect, type APIRequestContext } from '@playwright/test'

const FILE = new URL('../../.env', import.meta.url)

/** The key that the running server accepts, from the same file that the server reads. */
const apiKey =
  process.env.API_KEY ??
  (existsSync(FILE) ? parseEnv(readFileSync(FILE, 'utf8')).API_KEY : undefined)

/**
 * A made-up agent that reports to the real server, as Claude Code or Codex would. Its name is never
 * the same, because agents of an earlier run may still be on the board.
 */
export function newAgent(request: APIRequestContext) {
  const id = randomUUID()
  const key = `browser-test:${id}`
  const name = `AGENT ${id.slice(0, 8)}`

  return {
    name,
    report: async (type: string, payload: object = {}) => {
      const answer = await request.post('/api/v1/events', {
        headers: { 'X-Aegis-Key': apiKey ?? '' },
        data: {
          schema_version: 1,
          event_id: randomUUID(),
          occurred_at: new Date().toISOString(),
          source: 'browser-test',
          agent: { key, name, squad: 'browser tests' },
          type,
          payload,
        },
      })
      expect(answer.status(), await answer.text()).toBe(201)
    },
  }
}
