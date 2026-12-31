#!/usr/bin/env node
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readServer } from '../server.mjs'
import { AGENT_TOOLS } from './agent-tools.mjs'
import { connect, disconnect, isConnected } from './settings.mjs'

const HELP = `Connects an agent tool to Aegis, for all projects on this computer.

  node tools/forwarder/setup.mjs                  Connect Claude Code
  node tools/forwarder/setup.mjs codex            Connect Codex
  node tools/forwarder/setup.mjs codex --remove   Disconnect it. Without "codex": Claude Code

It adds hooks to the tool's own settings and keeps a copy of the file as it was before.`

const FORWARDER = fileURLToPath(new URL('./forward.mjs', import.meta.url))

const words = process.argv.slice(2)
const options = words.filter((word) => word.startsWith('--'))
const [toolName = 'claude-code', ...more] = words.filter(
  (word) => !word.startsWith('--'),
)
if (
  more.length > 0 ||
  !Object.hasOwn(AGENT_TOOLS, toolName) ||
  options.some((option) => !['--remove', '--help'].includes(option))
) {
  fail(HELP)
}
const { NAME, hooks, settingsFile } = AGENT_TOOLS[toolName]

if (options.includes('--help')) {
  console.log(HELP)
} else if (options.includes('--remove')) {
  changeSettings(disconnect)
  console.log(
    `${NAME} no longer reports to Aegis. This counts for sessions you start from now on.`,
  )
} else {
  changeSettings((settings) => connect(settings, hooks(FORWARDER)))
  console.log(
    `${NAME} now reports to Aegis. This counts for sessions you start from now on.`,
  )
  if (toolName === 'codex') {
    console.log(
      'But first, Codex asks you to review the new hooks when you start it. Nothing arrives until you trust them.',
    )
  }
  console.log(await checkServer())
}

function changeSettings(change) {
  const file = settingsFile(process.env)
  const before = existsSync(file) ? readFileSync(file, 'utf8') : ''

  let changed
  let wasConnected
  try {
    const settings = before.trim() === '' ? {} : JSON.parse(before)
    wasConnected = isConnected(settings)
    changed = change(settings)
  } catch (error) {
    fail(
      `${file} could not be read, so nothing was changed. Correct it first.\n${error.message}`,
    )
  }
  const after = `${JSON.stringify(changed, null, 2)}\n`
  if (after === before) return

  mkdirSync(dirname(file), { recursive: true })
  // Only the file from before the first time is worth keeping.
  if (before && !wasConnected) {
    copyFileSync(file, `${file}.before-aegis`)
    console.log(`The file as it was: ${file}.before-aegis`)
  }
  writeFileSync(file, after)
  console.log(`Changed: ${file}`)
}

/** Sends an empty event. The server refuses it, and how it does so tells whether the key is right. */
async function checkServer() {
  let server
  try {
    server = readServer()
  } catch (error) {
    return error.message
  }
  const answer = await fetch(server.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Aegis-Key': server.apiKey,
    },
    body: '{}',
    signal: AbortSignal.timeout(5000),
  }).catch(() => null)

  if (!answer) {
    return 'Aegis is not running right now. Start it to see your agents.'
  }
  if (answer.status === 401) {
    return 'Aegis is running but does not accept the key. Restart it after a change to API_KEY in .env.'
  }
  if (answer.status === 403) {
    return `Aegis is running but does not answer under the name ${new URL(server.url).hostname}. Add it to ALLOWED_HOSTS in .env and restart Aegis.`
  }
  return 'Aegis is running and accepts the key.'
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
