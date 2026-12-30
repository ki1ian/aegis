import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { name, toEvent } from './event.mjs'

export const NAME = 'Codex'

/**
 * What each message from Codex means for Aegis. Its hooks work like those of Claude Code, with other
 * details.
 *
 * This is also the list of hooks that setup.mjs turns on. A message that is not here is ignored.
 */
const MEANINGS = {
  // It also "starts" in the middle of its work, after making a long conversation shorter.
  SessionStart: ({ source }) => source !== 'compact' && ['agent.started'],
  UserPromptSubmit: () => ['task.started'],
  PreToolUse: ({ tool_name, review_only }) => {
    if (review_only) return null // Looks at an action from before. Nothing is done.
    // Codex asks its questions with a tool and sends no message of their own for them.
    return tool_name === 'request_user_input'
      ? ['input.required', { kind: 'question', tool: name(tool_name) }]
      : ['tool.started', { tool: name(tool_name) }]
  },
  PermissionRequest: ({ tool_name }) => [
    'input.required',
    { kind: 'approval', tool: name(tool_name) },
  ],
  // Codex does not say how long it took, or whether it worked.
  PostToolUse: ({ tool_name }) => ['tool.finished', { tool: name(tool_name) }],
  // The only message about an error, such as a limit. When the connection drops, Codex tries again
  // several times, and one report is enough.
  PostModelRequest: ({ kind, status, attempt_number }) =>
    kind === 'sampling' &&
    status === 'failed' &&
    attempt_number === 1 && ['task.failed'],
  Stop: () => ['task.completed'],
  Interrupt: () => ['task.interrupted'],
  SubagentStart: () => ['agent.started'],
  SubagentStop: () => ['agent.stopped'],
  SessionEnd: () => ['agent.stopped'],
}

/** Codex does not wait for these. The model always answers before the next message, so the order holds. */
const IN_BACKGROUND = ['PostToolUse', 'PostModelRequest']

/** Codex allows these no more time than this. */
const SECONDS = { Interrupt: 3, SessionEnd: 3 }

/** The parts of an Aegis event, or null if there is nothing to report. */
export function translate(message) {
  return toEvent('codex', MEANINGS, message, message.cwd)
}

/**
 * The hooks to turn on. Codex wants the command as one text and gives it to a shell: PowerShell on
 * Windows. Written as an address, the path has no spaces or quotes that a shell could trip over.
 */
export function hooks(forwarder) {
  const address = pathToFileURL(forwarder).href.replaceAll(
    /[^\w/:.%-]/g,
    (sign) => `%${sign.charCodeAt(0).toString(16)}`,
  )
  const command = `node --import ${address} -e 0 codex`
  return Object.fromEntries(
    Object.keys(MEANINGS).map((on) => [
      on,
      {
        type: 'command',
        command,
        timeout: SECONDS[on] ?? 10,
        ...(IN_BACKGROUND.includes(on) && { async: true }),
      },
    ]),
  )
}

export function settingsFile({ CODEX_HOME }) {
  return join(CODEX_HOME ?? join(homedir(), '.codex'), 'hooks.json')
}
