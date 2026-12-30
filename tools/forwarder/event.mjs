/** What the messages of all agent tools have in common. */

/**
 * Turns a message into the parts of an Aegis event, or into null if there is nothing to report.
 *
 * The result is put together from single, named details. Everything else in the message, such as the
 * prompt, commands and file contents, is left behind here and never sent.
 *
 * @param meanings For each message, what it means for Aegis: a type and a payload
 */
export function toEvent(source, meanings, message, projectFolder) {
  if (!Object.hasOwn(meanings, message.hook_event_name)) return null
  if (!name(message.session_id)) return null

  const isSubAgent = Boolean(message.agent_id)
  // The tools have small helpers of their own, for example to summarize. They have no type.
  if (isSubAgent && !name(message.agent_type)) return null

  const meaning = meanings[message.hook_event_name](message)
  if (!meaning) return null
  const [type, payload] = meaning

  const session = `${source}:${message.session_id}`
  return {
    source,
    agent: {
      key: isSubAgent ? `${session}:${message.agent_id}` : session,
      squad: lastPart(projectFolder),
      role: name(message.agent_type),
      parent_key: isSubAgent ? session : undefined,
    },
    type,
    payload,
  }
}

function lastPart(folder) {
  return name(
    String(folder ?? '')
      .split(/[\\/]/)
      .findLast((part) => part !== ''),
  )
}

/** A short text that the event format accepts, or undefined. */
export function name(value) {
  if (typeof value !== 'string') return undefined
  return (
    value
      .replaceAll(/\p{Cc}/gu, ' ')
      .trim()
      .slice(0, 100) || undefined
  )
}

/** A code such as "rate_limit". A sentence is not a code and could say too much. */
export function code(value) {
  return typeof value === 'string' && /^[\w.-]{1,100}$/.test(value)
    ? value
    : undefined
}
