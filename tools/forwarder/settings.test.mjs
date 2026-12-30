import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connect, disconnect, isConnected } from './settings.mjs'

const FORWARDER = 'C:\\side projects\\aegis\\tools\\forwarder\\forward.mjs'
const OWN_HOOK = {
  matcher: 'Bash',
  hooks: [{ type: 'command', command: 'my-check' }],
}
const hook = (forwarder) => ({
  type: 'command',
  command: 'node',
  args: [forwarder],
})
const AEGIS = { PreToolUse: hook(FORWARDER), Stop: hook(FORWARDER) }
const OWN = { model: 'opus', hooks: { PreToolUse: [OWN_HOOK] } }

test('adds Aegis and keeps everything else', () => {
  const { model, hooks } = connect(OWN, AEGIS)

  assert.equal(model, 'opus')
  assert.deepEqual(Object.keys(hooks), ['PreToolUse', 'Stop'])
  assert.deepEqual(hooks.PreToolUse[0], OWN_HOOK)
  assert.deepEqual(hooks.PreToolUse[1].hooks[0].args, [FORWARDER])
})

test('can be repeated, also after the folder has moved', () => {
  const once = connect(OWN, AEGIS)
  const elsewhere = hook('/home/me/aegis/tools/forwarder/forward.mjs')
  const moved = { PreToolUse: elsewhere, Stop: elsewhere }

  assert.deepEqual(connect(once, AEGIS), once)
  assert.deepEqual(connect(once, moved), connect(OWN, moved))
})

test('removes only what it added', () => {
  assert.deepEqual(disconnect(connect(OWN, AEGIS)), OWN)
  assert.deepEqual(disconnect(connect({}, AEGIS)), {})
  assert.deepEqual(disconnect(OWN), OWN)
})

test('keeps a hook of someone else that shares a group with it', () => {
  const settings = connect({}, AEGIS)
  settings.hooks.Stop[0].hooks.push(OWN_HOOK.hooks[0])

  assert.deepEqual(disconnect(settings).hooks.Stop, [{ hooks: OWN_HOOK.hooks }])
})

test('knows whether Aegis is there', () => {
  assert.equal(isConnected({}), false)
  assert.equal(isConnected(OWN), false)
  assert.equal(isConnected(connect(OWN, AEGIS)), true)
})

test('recognizes itself in a command that is one text', () => {
  const command =
    'node --import file:///C:/side%20projects/aegis/tools/forwarder/forward.mjs -e 0 codex'
  const settings = connect(OWN, { Stop: { type: 'command', command } })

  assert.equal(isConnected(settings), true)
  assert.deepEqual(disconnect(settings), OWN)
})
