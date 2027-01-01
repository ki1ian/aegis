import {
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { fullName } from '../agents/names.ts'
import { selectAgent } from '../agents/selection.ts'
import { StateLabel } from '../agents/StateLabel.tsx'
import { openEventLog } from '../events/log/open.ts'
import { currentPage } from '../layout/page.ts'
import { goToPanel } from '../layout/visit.ts'
import { useLive } from '../live/store.ts'
import styles from './CommandBar.module.css'
import { findAgents, matches } from './search.ts'

/** More would hide the rest of the page, and typing one more letter is quicker than scrolling. */
const MAX_AGENTS = 6

/** There is only one, so a label elsewhere on the page can lead to it. */
export const COMMAND_FIELD = 'find'

export interface Command {
  name: string
  run: () => void
}

interface Option {
  id: string
  content: ReactNode
  run: () => void
}

interface CommandBarProps {
  commands: Command[]
  /** Gets a way to move the keyboard here. */
  ref: Ref<{ focus: () => void }>
}

/** Finds agents and commands. The results appear above, because the bar is at the bottom. */
export function CommandBar({ commands, ref }: CommandBarProps) {
  const agents = useLive((live) => live.agents)
  const [typed, setTyped] = useState('')
  const [isOpen, setOpen] = useState(false)
  const [marked, setMarked] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const cameFrom = useRef<Element | null>(null)
  const id = COMMAND_FIELD
  useImperativeHandle(ref, () => ({ focus: () => input.current!.focus() }), [])

  const found = isOpen ? findAgents(agents, typed) : []
  const options: Option[] = [
    ...found.slice(0, MAX_AGENTS).map((agent) => ({
      id: `agent ${agent.key}`,
      content: (
        <>
          <span className={styles.name}>{fullName(agent, agents)}</span>
          <span className={styles.squad}>{agent.squad}</span>
          <StateLabel state={agent.state} />
        </>
      ),
      run: () => {
        selectAgent(agent.key)
        goToPanel(currentPage() === 'map' ? 'map' : 'profile')
      },
    })),
    ...commands
      .filter(({ name }) => matches(name, typed))
      .map(({ name, run }) => ({ id: name, content: name, run })),
    ...(typed.trim()
      ? [
          {
            id: 'events',
            content: `Search the events for “${typed.trim()}”`,
            run: () => openEventLog(typed.trim()),
          },
        ]
      : []),
  ]
  // Agents come and go while the list is open.
  const current = Math.min(marked, options.length - 1)
  const optionId = (index: number) => `${id}-${index}`

  function close() {
    setOpen(false)
    setTyped('')
    setMarked(0)
  }

  function choose(option: Option) {
    close()
    input.current!.blur()
    option.run()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      close()
      input.current!.blur()
      if (cameFrom.current instanceof HTMLElement) cameFrom.current.focus()
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      if (isOpen && options[current]) choose(options[current])
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (current + step + options.length) % options.length
      setOpen(true)
      if (options.length > 0) {
        setMarked(next)
        document
          .getElementById(optionId(next))
          ?.scrollIntoView({ block: 'nearest' })
      }
    } else {
      return
    }
    event.preventDefault()
  }

  return (
    <div className={styles.bar}>
      <label htmlFor={id} className="spoken">
        Find an agent or a command
      </label>
      <input
        ref={input}
        id={id}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={
          isOpen && options.length > 0 ? optionId(current) : undefined
        }
        placeholder="Find an agent or a command"
        autoComplete="off"
        spellCheck={false}
        value={typed}
        className={styles.input}
        onFocus={(event) => {
          cameFrom.current = event.relatedTarget
          setOpen(true)
        }}
        onBlur={close}
        onChange={(event) => {
          setTyped(event.target.value)
          setMarked(0)
          setOpen(true)
        }}
        onKeyDown={onKeyDown}
      />
      {isOpen && (
        <div
          data-surface="panel"
          className={styles.results}
          // Keeps the focus in the field, which would close the list before the click counts.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
        >
          <ul id={`${id}-list`} role="listbox" aria-label="Results">
            {options.map((option, index) => (
              <li
                key={option.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === current}
                className={styles.option}
                onPointerMove={() => setMarked(index)}
                onClick={() => choose(option)}
              >
                {option.content}
              </li>
            ))}
          </ul>
          <p role="status" className={styles.note}>
            {found.length > MAX_AGENTS &&
              `${found.length - MAX_AGENTS} more agents. Type more to find them.`}
          </p>
        </div>
      )}
    </div>
  )
}
