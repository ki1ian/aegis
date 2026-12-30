import { fullName } from '../agents/names.ts'
import type { Agent } from '../api/types.ts'

/** Whether a text contains every word of what someone typed, in any order. */
export function matches(text: string, typed: string) {
  const lower = text.toLowerCase()
  return wordsOf(typed).every((word) => lower.includes(word))
}

const wordsOf = (typed: string) =>
  typed.toLowerCase().split(/\s+/).filter(Boolean)

/** Puts KESTREL-2 before KESTREL-10. */
const byName = new Intl.Collator('en', { numeric: true })

/**
 * The agents that fit. Those whose name begins with the typed text come first, and those that are
 * offline after the others.
 */
export function findAgents(
  agents: Record<string, Agent>,
  typed: string,
): Agent[] {
  const [first] = wordsOf(typed)
  if (first === undefined) return []

  const rank = (name: string, { state }: Agent) => {
    const at = name.toLowerCase().indexOf(first)
    const place = at === 0 ? 0 : at > 0 ? 1 : 2
    return state === 'offline' ? place + 3 : place
  }
  return Object.values(agents)
    .map((agent) => ({ agent, name: fullName(agent, agents) }))
    .filter(({ agent: { squad, role, key }, name }) =>
      matches([name, squad, role, key].filter(Boolean).join(' '), typed),
    )
    .sort(
      (a, b) =>
        rank(a.name, a.agent) - rank(b.name, b.agent) ||
        byName.compare(a.name, b.name),
    )
    .map(({ agent }) => agent)
}
