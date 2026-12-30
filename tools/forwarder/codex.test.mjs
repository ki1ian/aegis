import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { hooks, translate } from './codex.mjs'

const HOOKS = Object.keys(hooks('forward.mjs'))

/** Text that must never leave the computer's own Codex. */
const PRIVATE = 'PRIVATE'

/** The details that come with every message. The shapes are those of Codex 0.180.0. */
const ALWAYS = {
  session_id: 's1',
  turn_id: 't1',
  transcript_path: `/home/me/.codex/sessions/${PRIVATE}/s1.jsonl`,
  cwd: `/home/me/${PRIVATE}/shop`,
  model: 'gpt-6',
  permission_mode: 'default',
}
const TOOL = {
  tool_name: 'Bash',
  tool_input: { command: PRIVATE },
  tool_use_id: 'call_1',
}
const SUB_AGENT = { agent_id: 'a1', agent_type: 'explorer' }
const ANSWER = {
  hook_event_name: 'PostModelRequest',
  kind: 'sampling',
  thread_id: 's1',
  attempt_number: 1,
  status: 'failed',
  error: PRIVATE,
}

const MESSAGES = [
  [{ hook_event_name: 'SessionStart', source: 'startup' }, 'agent.started'],
  [{ hook_event_name: 'SessionStart', source: 'resume' }, 'agent.started'],
  [{ hook_event_name: 'UserPromptSubmit', prompt: PRIVATE }, 'task.started'],
  [
    { hook_event_name: 'PreToolUse', ...TOOL },
    'tool.started',
    { tool: 'Bash' },
  ],
  [
    {
      hook_event_name: 'PreToolUse',
      tool_name: 'request_user_input',
      tool_input: { questions: [{ question: PRIVATE }] },
    },
    'input.required',
    { kind: 'question', tool: 'request_user_input' },
  ],
  [
    { hook_event_name: 'PermissionRequest', ...TOOL },
    'input.required',
    { kind: 'approval', tool: 'Bash' },
  ],
  [
    { hook_event_name: 'PostToolUse', ...TOOL, tool_response: PRIVATE },
    'tool.finished',
    { tool: 'Bash' },
  ],
  [ANSWER, 'task.failed'],
  [
    { hook_event_name: 'Stop', last_assistant_message: PRIVATE },
    'task.completed',
  ],
  [{ hook_event_name: 'Interrupt' }, 'task.interrupted'],
  [{ hook_event_name: 'SubagentStart', ...SUB_AGENT }, 'agent.started'],
  [
    {
      hook_event_name: 'SubagentStop',
      ...SUB_AGENT,
      last_assistant_message: PRIVATE,
      agent_transcript_path: PRIVATE,
    },
    'agent.stopped',
  ],
  [{ hook_event_name: 'SessionEnd', reason: 'other' }, 'agent.stopped'],
].map(([message, type, payload]) => [{ ...ALWAYS, ...message }, type, payload])

/** As it is sent: details without a value disappear. */
const sent = (message) => JSON.parse(JSON.stringify(translate(message)))

test('translates every message', () => {
  for (const [message, type, payload] of MESSAGES) {
    const event = sent(message)
    assert.equal(event.type, type, message.hook_event_name)
    assert.deepEqual(event.payload, payload, message.hook_event_name)
  }
  assert.deepEqual(
    new Set(MESSAGES.map(([message]) => message.hook_event_name)),
    new Set(HOOKS),
    'a hook has no example here',
  )
})

test('leaves prompts, commands, answers and paths behind', () => {
  for (const [message] of MESSAGES) {
    const event = JSON.stringify(sent(message))
    assert.ok(!event.includes(PRIVATE), event)
  }
})

test('sends only what docs/EVENTS.md allows', () => {
  const documentation = readFileSync(
    new URL('../../docs/EVENTS.md', import.meta.url),
    'utf8',
  )
  for (const [message] of MESSAGES) {
    const { type, payload = {} } = sent(message)
    const row = documentation
      .split('\n')
      .find((line) => line.startsWith(`| \`${type}\``))
    assert.ok(row, `${type} is not in the documentation`)
    for (const field of Object.keys(payload)) {
      assert.ok(row.includes(`\`${field}\``), `${type} may not have ${field}`)
    }
  }
})

test('shows a sub-agent as an agent of its own, below its session', () => {
  const { agent } = sent({
    ...ALWAYS,
    ...SUB_AGENT,
    ...TOOL,
    hook_event_name: 'PreToolUse',
  })
  assert.deepEqual(agent, {
    key: 'codex:s1:a1',
    squad: 'shop',
    role: 'explorer',
    parent_key: 'codex:s1',
  })
})

test('names the squad after the folder, on Windows and in a worktree too', () => {
  const squad = (cwd) =>
    translate({ ...ALWAYS, cwd, hook_event_name: 'Stop' }).agent.squad

  assert.equal(squad('C:\\Users\\me\\side projects\\shop'), 'shop')
  assert.equal(squad('/home/me/.codex/worktrees/ecf1/shop'), 'shop')
  assert.equal(squad(undefined), undefined)
})

test('ignores what is no news about an agent', () => {
  const ignored = [
    { hook_event_name: 'SessionStart', source: 'compact' },
    { hook_event_name: 'PreToolUse', ...TOOL, review_only: true },
    { ...ANSWER, status: 'completed' },
    { ...ANSWER, status: 'cancelled' },
    { ...ANSWER, attempt_number: 2 },
    { ...ANSWER, kind: 'something_else' },
    { hook_event_name: 'SomethingNew' },
    { hook_event_name: 'Stop', session_id: undefined },
  ]
  for (const message of ignored) {
    assert.equal(translate({ ...ALWAYS, ...message }), null)
  }
})

test('writes a command that every shell reads the same way', () => {
  const path = resolve("/home/me/side projects (new) & 'old', $5/forward.mjs")
  const { command } = hooks(path).Stop

  // No spaces inside the address, and no signs with a meaning in sh, cmd or PowerShell
  const [, address] = command.match(
    /^node --import (file:[\w/:.%-]+) -e 0 codex$/,
  )
  assert.equal(fileURLToPath(address), path)
})

test('only lets Codex go on without waiting where the order cannot suffer', () => {
  const background = HOOKS.filter((hook) => hooks('forward.mjs')[hook].async)
  assert.deepEqual(background, ['PostToolUse', 'PostModelRequest'])
})
