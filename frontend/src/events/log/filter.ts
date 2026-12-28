import { EVENT_TYPES } from '../words.ts'

/** What someone chose in the form. */
export interface Filter {
  text: string
  kind: keyof typeof KINDS
  time: keyof typeof TIMES
  /** Only used with the time "between", as the browser's date fields give them, or empty. */
  from: string
  to: string
}

export const NO_FILTER: Filter = {
  text: '',
  kind: 'all',
  time: 'any',
  from: '',
  to: '',
}

/** Kinds of events that people look for, and which types belong to them. */
export const KINDS = {
  all: {
    label: 'All but signs of life',
    types: EVENT_TYPES.filter((type) => type !== 'agent.heartbeat'),
  },
  trouble: {
    label: 'Failed tasks and lost signals',
    types: ['task.failed', 'system.signal_lost'],
  },
  questions: {
    label: 'Questions and answers',
    types: ['input.required', 'input.resolved'],
  },
  tasks: {
    label: 'Tasks',
    types: EVENT_TYPES.filter((type) => type.startsWith('task.')),
  },
  tools: {
    label: 'Tools',
    types: EVENT_TYPES.filter((type) => type.startsWith('tool.')),
  },
  sessions: {
    label: 'Sessions',
    types: ['agent.started', 'agent.stopped', 'system.offline'],
  },
  signs: { label: 'Signs of life', types: ['agent.heartbeat'] },
}

const MINUTE = 60_000

/** How far to look back. */
export const TIMES = {
  any: { label: 'Any time' },
  quarter: { label: 'Last 15 minutes', ms: 15 * MINUTE },
  hour: { label: 'Last hour', ms: 60 * MINUTE },
  day: { label: 'Last 24 hours', ms: 24 * 60 * MINUTE },
  week: { label: 'Last 7 days', ms: 7 * 24 * 60 * MINUTE },
  between: { label: 'Between two times' },
}

/** The filter as the server understands it. */
export function toQuery(filter: Filter, now: number) {
  const query = new URLSearchParams()
  if (filter.text.trim()) query.set('text', filter.text.trim())
  for (const type of KINDS[filter.kind].types) query.append('type', type)

  const time = TIMES[filter.time]
  if ('ms' in time) query.set('from', new Date(now - time.ms).toISOString())
  if (filter.time === 'between') {
    // The fields are in the time zone of the browser, the server gets UTC.
    if (filter.from) query.set('from', new Date(filter.from).toISOString())
    if (filter.to) query.set('to', new Date(filter.to).toISOString())
  }
  return query
}
