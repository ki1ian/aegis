/**
 * What each message from Claude Code means for Aegis. Claude Code runs a "hook" when something
 * happens and hands it a message about it.
 *
 * This is also the list of hooks that setup.mjs turns on. A message that is not here is ignored, so
 * nothing breaks when Claude Code gets new ones.
 */
const MEANINGS = {
  // It also "starts" in the middle of its work, after making a long conversation shorter.
  SessionStart: ({ source }) => source !== 'compact' && ['agent.started'],
  UserPromptSubmit: () => ['task.started'],
  PreToolUse: ({ tool_name }) => ['tool.started', { tool: name(tool_name) }],
  PermissionRequest: ({ tool_name }) => [
    'input.required',
    {
      kind: tool_name === 'AskUserQuestion' ? 'question' : 'approval',
      tool: name(tool_name),
    },
  ],
  PostToolUse: (message) => finished(message, 'ok'),
  PostToolUseFailure: (message) => finished(message, 'error'),
  Stop: () => ['task.completed'],
  StopFailure: ({ error }) => ['task.failed', { reason: code(error) }],
  Interrupt: ({ reason }) => ['task.interrupted', { reason: code(reason) }],
  SubagentStart: () => ['agent.started'],
  SubagentStop: () => ['agent.stopped'],
  SessionEnd: ({ reason }) => ['agent.stopped', { reason: code(reason) }],
}

export const HOOKS = Object.keys(MEANINGS)

/**
 * Turns a message into the parts of an Aegis event, or into null if there is nothing to report.
 *
 * The result is put together from single, named details. Everything else in the message, such as the
 * prompt, commands and file contents, is left behind here and never sent.
 */
export function translate(message, projectFolder) {
  if (!Object.hasOwn(MEANINGS, message.hook_event_name)) return null
  if (!name(message.session_id)) return null

  const isSubAgent = Boolean(message.agent_id)
  // Claude Code has small helpers of its own, for example to summarize. They have no type.
  if (isSubAgent && !name(message.agent_type)) return null

  const meaning = MEANINGS[message.hook_event_name](message)
  if (!meaning) return null
  const [type, payload] = meaning

  const session = `claude-code:${message.session_id}`
  return {
    source: 'claude-code',
    agent: {
      key: isSubAgent ? `${session}:${message.agent_id}` : session,
      squad: squad(projectFolder ?? message.cwd),
      role: name(message.agent_type),
      parent_key: isSubAgent ? session : undefined,
    },
    type,
    payload,
  }
}

function finished({ tool_name, duration_ms }, outcome) {
  return [
    'tool.finished',
    {
      tool: name(tool_name),
      outcome,
      duration_ms:
        Number.isInteger(duration_ms) && duration_ms >= 0
          ? duration_ms
          : undefined,
    },
  ]
}

/** The name of the project's folder. Several copies of one project (worktrees) are one squad. */
function squad(folder) {
  const project = String(folder ?? '').split(
    /[\\/]\.claude[\\/]worktrees[\\/]/,
  )[0]
  return name(project.split(/[\\/]/).findLast((part) => part !== ''))
}

/** A short text that the event format accepts, or undefined. */
function name(value) {
  if (typeof value !== 'string') return undefined
  return (
    value
      .replaceAll(/\p{Cc}/gu, ' ')
      .trim()
      .slice(0, 100) || undefined
  )
}

/** A code such as "rate_limit". A sentence is not a code and could say too much. */
function code(value) {
  return typeof value === 'string' && /^[\w.-]{1,100}$/.test(value)
    ? value
    : undefined
}
