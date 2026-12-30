#!/usr/bin/env node
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readServer } from '../server.mjs'
import { HOOKS } from './claude-code.mjs'
import { connect, disconnect, isConnected } from './settings.mjs'

const HELP = `Connects Claude Code to Aegis, for all projects on this computer.

  node tools/forwarder/setup.mjs            Connect
  node tools/forwarder/setup.mjs --remove   Disconnect

It adds hooks to Claude Code's settings file and keeps a copy of the file as it was before.`

const FORWARDER = fileURLToPath(new URL('./forward.mjs', import.meta.url))

const [option, ...more] = process.argv.slice(2)
if (more.length > 0 || ![undefined, '--remove', '--help'].includes(option)) {
  fail(HELP)
}
if (option === '--help') {
  console.log(HELP)
} else {
  const isRemoving = option === '--remove'
  changeSettings((settings) =>
    isRemoving ? disconnect(settings) : connect(settings, HOOKS, FORWARDER),
  )
  console.log(
    isRemoving
      ? 'Claude Code no longer reports to Aegis. This counts for sessions you start from now on.'
      : 'Claude Code now reports to Aegis. This counts for sessions you start from now on.',
  )
  if (!isRemoving) console.log(await checkServer())
}

function changeSettings(change) {
  const folder = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')
  const file = join(folder, 'settings.json')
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

  mkdirSync(folder, { recursive: true })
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
  return 'Aegis is running and accepts the key.'
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
