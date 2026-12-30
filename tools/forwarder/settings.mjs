/** Changes to Claude Code's settings. They only touch what Aegis added itself. */

/** Adds Aegis to every hook in the list. Doing it again changes nothing. */
export function connect(settings, hooks, forwarder) {
  const connected = structuredClone(disconnect(settings))
  connected.hooks ??= {}
  for (const hook of hooks) {
    connected.hooks[hook] = [
      ...(connected.hooks[hook] ?? []),
      {
        hooks: [
          // Given as separate parts, the path may contain spaces, on Windows too.
          { type: 'command', command: 'node', args: [forwarder], timeout: 5 },
        ],
      },
    ]
  }
  return connected
}

export function isConnected({ hooks = {} }) {
  return Object.values(hooks)
    .flat()
    .some((group) => group.hooks.some(isOurs))
}

/** Takes Aegis out again, also if its folder was somewhere else before. */
export function disconnect(settings) {
  const { hooks, ...others } = settings
  if (!hooks) return settings

  const remaining = Object.entries(hooks)
    .map(([hook, groups]) => [
      hook,
      groups
        .map((group) => ({
          ...group,
          hooks: group.hooks.filter((entry) => !isOurs(entry)),
        }))
        .filter((group) => group.hooks.length > 0),
    ])
    .filter(([, groups]) => groups.length > 0)
  return remaining.length > 0
    ? { ...others, hooks: Object.fromEntries(remaining) }
    : others
}

function isOurs({ args }) {
  return (
    Array.isArray(args) &&
    args.some((part) => /[\\/]tools[\\/]forwarder[\\/]forward\.mjs$/.test(part))
  )
}
