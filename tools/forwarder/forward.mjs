#!/usr/bin/env node
/**
 * Tells Aegis what an agent tool is doing. The tool starts this program each time something happens
 * and hands it a message. See docs/CONNECT.md.
 *
 * The tool waits for this program and shows what it prints. So it is quick, prints nothing, and never
 * reports a failure, even when Aegis is not running. To find out why nothing arrives, use setup.mjs.
 */
import { randomUUID } from 'node:crypto'
import { text } from 'node:stream/consumers'
import { readServer } from '../server.mjs'
import { AGENT_TOOLS } from './agent-tools.mjs'

const LONGEST_WAIT_MS = 500

// Codex is named at the end of the command, see codex.mjs. Without a name it is Claude Code.
const { translate } =
  AGENT_TOOLS[process.argv.at(-1)] ?? AGENT_TOOLS['claude-code']

try {
  const message = JSON.parse(await text(process.stdin))
  const event = translate(message, process.env.CLAUDE_PROJECT_DIR)
  if (event) {
    await send({
      schema_version: 1,
      event_id: randomUUID(),
      occurred_at: new Date().toISOString(),
      ...event,
    })
  }
} catch {
  // Failures are ignored on purpose: Aegis must never disturb the agent.
}

async function send(event) {
  const { url, apiKey } = readServer()
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Aegis-Key': apiKey },
    body: JSON.stringify(event),
    signal: AbortSignal.timeout(LONGEST_WAIT_MS),
  })
}
