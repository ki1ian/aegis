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
export function findAgents(agents: Agent[], typed: string): Agent[] {
  const [first] = wordsOf(typed)
  if (first === undefined) return []

  const rank = ({ name, state }: Agent) => {
    const at = name.toLowerCase().indexOf(first)
    const place = at === 0 ? 0 : at > 0 ? 1 : 2
    return state === 'offline' ? place + 3 : place
  }
  return agents
    .filter(({ name, squad, role, key }) =>
      matches([name, squad, role, key].filter(Boolean).join(' '), typed),
    )
    .sort((a, b) => rank(a) - rank(b) || byName.compare(a.name, b.name))
}
