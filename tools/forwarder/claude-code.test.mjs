import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { hooks, translate } from './claude-code.mjs'

const HOOKS = Object.keys(hooks('forward.mjs'))

/** Text that must never leave the computer's own Claude Code. */
const PRIVATE = 'PRIVATE'

/** The details that come with every message. The shapes are those of Claude Code 2.1.358. */
const ALWAYS = {
  session_id: 's1',
  transcript_path: `/home/me/.claude/projects/${PRIVATE}/s1.jsonl`,
  cwd: `/home/me/shop/${PRIVATE}`,
  prompt_id: 'p1',
  permission_mode: 'default',
}
const TOOL = {
  tool_name: 'Bash',
  tool_input: { command: PRIVATE, description: PRIVATE },
  tool_use_id: 'toolu_1',
}
const SUB_AGENT = { agent_id: 'a1', agent_type: 'Explore' }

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
      hook_event_name: 'PermissionRequest',
      ...TOOL,
      permission_suggestions: [{ directories: [PRIVATE] }],
    },
    'input.required',
    { kind: 'approval', tool: 'Bash' },
  ],
  [
    {
      hook_event_name: 'PermissionRequest',
      tool_name: 'AskUserQuestion',
      tool_input: { questions: [{ question: PRIVATE }] },
    },
    'input.required',
    { kind: 'question', tool: 'AskUserQuestion' },
  ],
  [
    {
      hook_event_name: 'PostToolUse',
      ...TOOL,
      tool_response: { stdout: PRIVATE },
      duration_ms: 48,
    },
    'tool.finished',
    { tool: 'Bash', outcome: 'ok', duration_ms: 48 },
  ],
  [
    {
      hook_event_name: 'PostToolUseFailure',
      ...TOOL,
      error: PRIVATE,
      is_interrupt: false,
      duration_ms: 12,
    },
    'tool.finished',
    { tool: 'Bash', outcome: 'error', duration_ms: 12 },
  ],
  [
    {
      hook_event_name: 'Stop',
      last_assistant_message: PRIVATE,
      background_tasks: [{ description: PRIVATE }],
    },
    'task.completed',
  ],
  [
    {
      hook_event_name: 'StopFailure',
      error: 'rate_limit',
      last_assistant_message: PRIVATE,
    },
    'task.failed',
    { reason: 'rate_limit' },
  ],
  [
    { hook_event_name: 'Interrupt', source: 'user', reason: 'stop' },
    'task.interrupted',
    { reason: 'stop' },
  ],
  [{ hook_event_name: 'SubagentStart', ...SUB_AGENT }, 'agent.started'],
  [
    {
      hook_event_name: 'SubagentStop',
      ...SUB_AGENT,
      last_assistant_message: PRIVATE,
    },
    'agent.stopped',
  ],
  [
    { hook_event_name: 'SessionEnd', reason: 'prompt_input_exit' },
    'agent.stopped',
    { reason: 'prompt_input_exit' },
  ],
].map(([message, type, payload]) => [{ ...ALWAYS, ...message }, type, payload])

/** As it is sent: details without a value disappear. */
const sent = (...args) => JSON.parse(JSON.stringify(translate(...args)))

test('translates every message', () => {
  for (const [message, type, payload] of MESSAGES) {
    const event = sent(message, '/home/me/shop')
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
    const event = JSON.stringify(sent(message, '/home/me/shop'))
    assert.ok(!event.includes(PRIVATE), event)
  }
})

test('does not mistake a sentence for a code', () => {
  const event = sent({
    ...ALWAYS,
    hook_event_name: 'StopFailure',
    error: 'could not read /home/me/secret.txt',
  })
  assert.deepEqual(event.payload, {})
})

test('sends only what docs/EVENTS.md allows', () => {
  const documentation = readFileSync(
    new URL('../../docs/EVENTS.md', import.meta.url),
    'utf8',
  )
  for (const [message] of MESSAGES) {
    const { type, payload = {} } = sent(message, '/home/me/shop')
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
  const message = { ...ALWAYS, ...SUB_AGENT, ...TOOL }
  const { agent } = sent(
    { ...message, hook_event_name: 'PreToolUse' },
    '/home/me/shop',
  )
  assert.deepEqual(agent, {
    key: 'claude-code:s1:a1',
    squad: 'shop',
    role: 'Explore',
    parent_key: 'claude-code:s1',
  })
})

test('names the squad after the project, wherever the agent is working', () => {
  const squad = (folder, cwd = '/elsewhere') =>
    translate({ ...ALWAYS, cwd, hook_event_name: 'Stop' }, folder).agent.squad

  assert.equal(squad('/home/me/shop'), 'shop')
  assert.equal(squad('/home/me/shop/'), 'shop')
  assert.equal(squad('C:\\Users\\me\\side projects\\shop'), 'shop')
  assert.equal(squad('/home/me/shop/.claude/worktrees/new-cart'), 'shop')
  assert.equal(squad('C:\\me\\shop\\.claude\\worktrees\\new-cart'), 'shop')
  assert.equal(squad(undefined, '/home/me/shop'), 'shop')
  assert.equal(squad('/'), undefined)
})

test('ignores what is not about an agent', () => {
  const ignored = [
    { hook_event_name: 'SessionStart', source: 'compact' },
    // A helper that Claude Code uses for itself
    { hook_event_name: 'SubagentStop', agent_id: 'a2', agent_type: '' },
    { hook_event_name: 'SomethingNew' },
    { hook_event_name: 'toString' },
    { hook_event_name: 'Stop', session_id: undefined },
  ]
  for (const message of ignored) {
    assert.equal(translate({ ...ALWAYS, ...message }, '/home/me/shop'), null)
  }
})

test('copes with missing details', () => {
  for (const hook_event_name of HOOKS) {
    const event = sent({
      session_id: 's1',
      hook_event_name,
      agent_type: 'main',
    })
    assert.equal(event.agent.key, 'claude-code:s1', hook_event_name)
  }
})

test('makes long and unusual names fit the format', () => {
  const { payload } = sent({
    ...ALWAYS,
    hook_event_name: 'PreToolUse',
    tool_name: `mcp__a\nb${'c'.repeat(200)}`,
  })
  assert.equal(payload.tool.length, 100)
  assert.ok(payload.tool.startsWith('mcp__a b'))
})
