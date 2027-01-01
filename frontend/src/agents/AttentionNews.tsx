import { useEffect, useState } from 'react'
import { useLive } from '../live/store.ts'
import { attentionList, attentionReason } from './attention.ts'
import { fullName } from './names.ts'
import { needsAttention } from './states.ts'

const MAX_NAMES = 3

/** Tells a screen reader which agents have just started to need a person. */
export function AttentionNews() {
  const [news, setNews] = useState({ id: 0, text: '' })

  useEffect(
    () =>
      useLive.subscribe((now, before) => {
        if (now.agents === before.agents || before.connection !== 'live') return

        const added = attentionList(Object.values(now.agents)).filter(
          ({ key }) => {
            const known = before.agents[key]
            return !known || !needsAttention(known.state)
          },
        )
        if (added.length === 0) return

        const text =
          added.length > MAX_NAMES
            ? `${added.length} agents need attention.`
            : added
                .map((agent) => {
                  const name = fullName(agent, now.agents)
                  return `${name}: ${attentionReason(agent)}.`
                })
                .join(' ')
        setNews(({ id }) => ({ id: id + 1, text }))
      }),
    [],
  )

  return (
    <p role="log" aria-label="Attention" className="spoken">
      {/* A new element is read out even if it says the same as the last one. */}
      <span key={news.id}>{news.text}</span>
    </p>
  )
}
