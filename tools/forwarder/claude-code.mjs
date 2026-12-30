import { homedir } from 'node:os'
import { join } from 'node:path'
import { code, name, toEvent } from './event.mjs'

export const NAME = 'Claude Code'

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

/** The parts of an Aegis event, or null if there is nothing to report. */
export function translate(message, projectFolder) {
  const folder = projectFolder ?? message.cwd
  // Several copies of one project (worktrees) are one squad.
  const [project] = String(folder ?? '').split(
    /[\\/]\.claude[\\/]worktrees[\\/]/,
  )
  return toEvent('claude-code', MEANINGS, message, project)
}

/** The hooks to turn on. Given as separate parts, the path may contain spaces, on Windows too. */
export function hooks(forwarder) {
  const hook = {
    type: 'command',
    command: 'node',
    args: [forwarder],
    timeout: 5,
  }
  return Object.fromEntries(Object.keys(MEANINGS).map((on) => [on, hook]))
}

export function settingsFile({ CLAUDE_CONFIG_DIR }) {
  return join(CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'settings.json')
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
