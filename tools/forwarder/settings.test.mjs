import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connect, disconnect, isConnected } from './settings.mjs'

const FORWARDER = 'C:\\side projects\\aegis\\tools\\forwarder\\forward.mjs'
const OWN_HOOK = {
  matcher: 'Bash',
  hooks: [{ type: 'command', command: 'my-check' }],
}
const OWN = { model: 'opus', hooks: { PreToolUse: [OWN_HOOK] } }

test('adds Aegis and keeps everything else', () => {
  const { model, hooks } = connect(OWN, ['PreToolUse', 'Stop'], FORWARDER)

  assert.equal(model, 'opus')
  assert.deepEqual(Object.keys(hooks), ['PreToolUse', 'Stop'])
  assert.deepEqual(hooks.PreToolUse[0], OWN_HOOK)
  assert.deepEqual(hooks.PreToolUse[1].hooks[0].args, [FORWARDER])
})

test('can be repeated, also after the folder has moved', () => {
  const once = connect(OWN, ['PreToolUse', 'Stop'], FORWARDER)
  const moved = '/home/me/aegis/tools/forwarder/forward.mjs'

  assert.deepEqual(connect(once, ['PreToolUse', 'Stop'], FORWARDER), once)
  assert.deepEqual(
    connect(once, ['PreToolUse', 'Stop'], moved),
    connect(OWN, ['PreToolUse', 'Stop'], moved),
  )
})

test('removes only what it added', () => {
  assert.deepEqual(disconnect(connect(OWN, ['PreToolUse'], FORWARDER)), OWN)
  assert.deepEqual(disconnect(connect({}, ['Stop'], FORWARDER)), {})
  assert.deepEqual(disconnect(OWN), OWN)
})

test('keeps a hook of someone else that shares a group with it', () => {
  const settings = connect({}, ['Stop'], FORWARDER)
  settings.hooks.Stop[0].hooks.push(OWN_HOOK.hooks[0])

  assert.deepEqual(disconnect(settings).hooks.Stop, [{ hooks: OWN_HOOK.hooks }])
})

test('knows whether Aegis is there', () => {
  assert.equal(isConnected({}), false)
  assert.equal(isConnected(OWN), false)
  assert.equal(isConnected(connect(OWN, ['Stop'], FORWARDER)), true)
})
