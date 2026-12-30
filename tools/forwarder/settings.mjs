/** Changes to the settings of an agent tool. They only touch what Aegis added itself. */

/** Adds these hooks. Doing it again changes nothing. */
export function connect(settings, hooks) {
  const connected = structuredClone(disconnect(settings))
  connected.hooks ??= {}
  for (const [on, hook] of Object.entries(hooks)) {
    connected.hooks[on] = [...(connected.hooks[on] ?? []), { hooks: [hook] }]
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

function isOurs({ command, args = [] }) {
  return [command, ...args].some((part) =>
    /[\\/]tools[\\/]forwarder[\\/]forward\.mjs(\s|$)/.test(part),
  )
}
