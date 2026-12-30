import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { nameOf } from '../../agents/names.ts'
import { selectAgent, useSelection } from '../../agents/selection.ts'
import { useArrowKeys } from '../../layout/useArrowKeys.ts'
import { goToPanel } from '../../layout/visit.ts'
import { useLive } from '../../live/store.ts'
import { EventLine } from '../EventLine.tsx'
import styles from './EventLog.module.css'
import { KINDS, NO_FILTER, TIMES, type Filter } from './filter.ts'
import { closeEventLog, useOpenLog } from './open.ts'
import { useEventSearch } from './useEventSearch.ts'

/** A window over the page to search everything that ever happened. */
export function EventLog() {
  const { isOpen, text } = useOpenLog()
  return isOpen && <OpenLog text={text} />
}

function OpenLog({ text }: { text: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const [filter, setFilter] = useState<Filter>({ ...NO_FILTER, text })
  const search = useEventSearch(filter)

  useEffect(() => {
    // The browser keeps the keyboard inside, closes it with Escape and gives the focus back.
    dialog.current!.showModal()
    field.current!.focus()
  }, [])

  // Stays the same function, so that the lines are not drawn again with every letter.
  const inspect = useCallback((key: string) => {
    dialog.current!.close()
    selectAgent(key)
    goToPanel('profile')
  }, [])

  const change = (part: Partial<Filter>) => setFilter({ ...filter, ...part })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    search.searchAgain()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={styles.dialog}
      onClose={closeEventLog}
      onClick={(event) => {
        // Everything inside covers the dialog, so this was a click next to it.
        if (event.target === dialog.current) dialog.current.close()
      }}
    >
      <div data-surface="panel" className={styles.window}>
        <header className={styles.header}>
          <h2 id={titleId}>Event log</h2>
          <button
            type="button"
            className={styles.button}
            onClick={() => dialog.current!.close()}
          >
            Close
          </button>
        </header>

        <form className={styles.form} onSubmit={onSubmit}>
          <label className={styles.text}>
            Search for
            <input
              ref={field}
              value={filter.text}
              maxLength={100}
              placeholder="Agent, squad, tool or “error”"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => change({ text: event.target.value })}
            />
          </label>
          <label>
            Kind
            <select
              value={filter.kind}
              onChange={(event) =>
                change({ kind: event.target.value as Filter['kind'] })
              }
            >
              {Object.entries(KINDS).map(([kind, { label }]) => (
                <option key={kind} value={kind}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Time
            <select
              value={filter.time}
              onChange={(event) =>
                change({ time: event.target.value as Filter['time'] })
              }
            >
              {Object.entries(TIMES).map(([time, { label }]) => (
                <option key={time} value={time}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {filter.time === 'between' && (
            <div className={styles.between}>
              <label>
                From
                <input
                  type="datetime-local"
                  value={filter.from}
                  max={filter.to || undefined}
                  onChange={(event) => change({ from: event.target.value })}
                />
              </label>
              <label>
                To
                <input
                  type="datetime-local"
                  value={filter.to}
                  min={filter.from || undefined}
                  onChange={(event) => change({ to: event.target.value })}
                />
              </label>
            </div>
          )}
        </form>

        <Results search={search} inspect={inspect} />
      </div>
    </dialog>
  )
}

interface ResultsProps {
  search: ReturnType<typeof useEventSearch>
  inspect: (key: string) => void
}

function Results({ search, inspect }: ResultsProps) {
  const { events, status, next, searchAgain, loadOlder } = search
  const agents = useLive((live) => live.agents)
  const selected = useSelection((selection) => selection.selected)
  const { tabStop, handlers } = useArrowKeys(
    events.map(({ id }) => String(id)),
    (id) => {
      const event = events.find((event) => String(event.id) === id)
      if (event) selectAgent(event.agent_key)
    },
  )

  return (
    <>
      <p role="status" className={styles.status}>
        {status === 'searching' && 'Searching…'}
        {status === 'failed' && 'The event log could not be read.'}
        {status === 'done' && describeCount(events.length, next !== null)}
        {status === 'failed' && (
          <button type="button" className={styles.button} onClick={searchAgain}>
            Try again
          </button>
        )}
      </p>
      <div className={styles.results}>
        <ol
          aria-label="Events found"
          aria-busy={status === 'searching'}
          className={styles.list}
          {...handlers}
        >
          {events.map((event) => (
            <EventLine
              key={event.id}
              event={event}
              name={nameOf(event.agent_key, agents)}
              isSelected={event.agent_key === selected}
              isTabStop={String(event.id) === tabStop}
              withDate
              inspect={inspect}
            />
          ))}
        </ol>
        {next !== null && (
          <button
            type="button"
            className={`${styles.button} ${styles.older}`}
            onClick={loadOlder}
          >
            Load older events
          </button>
        )}
      </div>
    </>
  )
}

function describeCount(count: number, hasMore: boolean) {
  if (count === 0) return 'No event fits.'
  if (hasMore) return `Showing the newest ${count} events that fit.`
  return count === 1 ? '1 event fits.' : `${count} events fit, newest first.`
}
