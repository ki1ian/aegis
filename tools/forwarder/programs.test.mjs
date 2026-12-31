/** Starts the two programs for real, against a stand-in for the server. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { json, text } from 'node:stream/consumers'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { hooks as claudeCodeHooks } from './claude-code.mjs'
import { hooks as codexHooks } from './codex.mjs'
import { isConnected } from './settings.mjs'

const KEY = 'test-key-0123456789'
const PROMPT = JSON.stringify({
  session_id: 's1',
  hook_event_name: 'UserPromptSubmit',
  prompt: 'PRIVATE',
})

let received
let answer
const server = createServer(async (request, response) => {
  received.push({ request, body: await json(request) })
  answer(response)
})
const answerWith = (status) => (response) => response.writeHead(status).end()

before(() => new Promise((ready) => server.listen(0, '127.0.0.1', ready)))
after(() => {
  server.closeAllConnections()
  server.close()
})
beforeEach(() => {
  received = []
  answer = answerWith(201)
})

/** Runs a program to its end. */
function run(program, { args = [], ...options } = {}) {
  const path = fileURLToPath(new URL(program, import.meta.url))
  return start(process.execPath, [path, ...args], options)
}

async function start(command, args, { shell = false, input = '', env = {} }) {
  const child = spawn(command, args, {
    shell,
    env: {
      ...process.env,
      API_KEY: KEY,
      AEGIS_URL: `http://127.0.0.1:${server.address().port}`,
      CLAUDE_PROJECT_DIR: '/home/me/shop',
      ...env,
    },
  })
  child.stdin.end(input)
  const exit = new Promise((done) => child.on('close', done))
  const [output, errors] = await Promise.all([
    text(child.stdout),
    text(child.stderr),
  ])
  return { output, errors, status: await exit }
}
const SILENT = { output: '', errors: '', status: 0 }

test('the forwarder sends one event with the key', async () => {
  assert.deepEqual(await run('forward.mjs', { input: PROMPT }), SILENT)

  assert.equal(received.length, 1)
  const [{ request, body }] = received
  assert.equal(request.url, '/api/v1/events')
  assert.equal(request.headers['x-aegis-key'], KEY)
  const { event_id, occurred_at, ...event } = body
  assert.match(event_id, /^[0-9a-f-]{36}$/)
  assert.ok(Math.abs(Date.now() - Date.parse(occurred_at)) < 60_000)
  assert.deepEqual(event, {
    schema_version: 1,
    source: 'claude-code',
    agent: { key: 'claude-code:s1', squad: 'shop' },
    type: 'task.started',
  })
})

test('the command for Codex works in a shell, wherever the folder is', async () => {
  const folder = join(
    mkdtempSync(join(tmpdir(), 'aegis-codex-')),
    "side projects (new) & 'old'",
  )
  cpSync(fileURLToPath(new URL('..', import.meta.url)), folder, {
    recursive: true,
  })
  const { command } = codexHooks(join(folder, 'forwarder', 'forward.mjs')).Stop
  const input = JSON.stringify({ ...JSON.parse(PROMPT), cwd: '/home/me/shop' })

  assert.deepEqual(await start(command, [], { shell: true, input }), SILENT)
  assert.deepEqual(received[0].body.agent, { key: 'codex:s1', squad: 'shop' })
})

test('the forwarder stays silent whatever goes wrong', async () => {
  const off = { AEGIS_URL: 'http://127.0.0.1:1' }
  assert.deepEqual(
    await run('forward.mjs', { input: PROMPT, env: off }),
    SILENT,
  )
  assert.deepEqual(await run('forward.mjs', { input: 'not JSON' }), SILENT)
  assert.deepEqual(await run('forward.mjs', { input: 'null' }), SILENT)

  answer = answerWith(401)
  assert.deepEqual(await run('forward.mjs', { input: PROMPT }), SILENT)
})

test('the forwarder does not wait long for a server that hangs', async () => {
  answer = () => {}
  const start = Date.now()
  assert.deepEqual(await run('forward.mjs', { input: PROMPT }), SILENT)
  assert.ok(Date.now() - start < 3000)
})

test('the setup connects, checks the key, and disconnects', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'aegis-setup-'))
  const env = { CLAUDE_CONFIG_DIR: folder }
  const file = join(folder, 'settings.json')
  const original = '{\n  "model": "opus"\n}\n'
  writeFileSync(file, original)

  answer = answerWith(400)
  const connected = await run('setup.mjs', { env })
  assert.equal(connected.status, 0)
  assert.match(connected.output, /accepts the key/)
  const settings = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(settings.model, 'opus')
  assert.deepEqual(
    Object.keys(settings.hooks),
    Object.keys(claudeCodeHooks('')),
  )
  assert.ok(existsSync(settings.hooks.Stop[0].hooks[0].args[0]))

  answer = answerWith(401)
  assert.match((await run('setup.mjs', { env })).output, /not accept the key/)
  answer = answerWith(403)
  assert.match((await run('setup.mjs', { env })).output, /ALLOWED_HOSTS/)
  assert.equal(readFileSync(`${file}.before-aegis`, 'utf8'), original)

  await run('setup.mjs', { env, args: ['--remove'] })
  assert.equal(readFileSync(file, 'utf8'), original)
})

test('the setup connects Codex in its own file', async () => {
  const folder = join(mkdtempSync(join(tmpdir(), 'aegis-setup-')), 'new')
  const env = { CODEX_HOME: folder }
  const file = join(folder, 'hooks.json')

  answer = answerWith(400)
  const { output } = await run('setup.mjs', { env, args: ['codex'] })
  assert.match(output, /review the new hooks/)
  assert.match(output, /accepts the key/)
  assert.ok(isConnected(JSON.parse(readFileSync(file, 'utf8'))))

  await run('setup.mjs', { env, args: ['codex', '--remove'] })
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {})
})

test('the setup refuses words it does not know', async () => {
  for (const args of [['copilot'], ['codex', 'codex'], ['--undo']]) {
    const { status, errors } = await run('setup.mjs', { args })
    assert.equal(status, 1)
    assert.match(errors, /Connect Codex/)
  }
})

test('the setup does not touch settings it cannot read', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'aegis-setup-'))
  const file = join(folder, 'settings.json')
  writeFileSync(file, '{ "model": ')

  const { status, errors } = await run('setup.mjs', {
    env: { CLAUDE_CONFIG_DIR: folder },
  })
  assert.equal(status, 1)
  assert.match(errors, /nothing was changed/)
  assert.equal(readFileSync(file, 'utf8'), '{ "model": ')
})
