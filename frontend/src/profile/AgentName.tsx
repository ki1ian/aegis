import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { forgetChosenName, renameAgent } from '../api/client.ts'
import { useDemo } from '../demo/demo.ts'
import type { Agent } from '../api/types.ts'
import { applyUpdate } from '../live/store.ts'
import styles from './AgentName.module.css'
import { DeleteAgent } from './DeleteAgent.tsx'

/** The same limit as on the server */
const LONGEST = 100

interface AgentNameProps {
  agent: Agent
  /** Everyone who works for it, and for them. */
  subAgents: Agent[]
}

/** The name of an agent, and what can be done with it: rename it or, once it is over, delete it. */
export function AgentName({ agent, subAgents }: AgentNameProps) {
  const [opened, setOpened] = useState<'rename' | 'delete' | null>(null)
  const isDemo = useDemo((demo) => demo.isDemo)
  const title = useRef<HTMLDivElement>(null)
  const wasOpen = useRef<typeof opened>(null)
  // One that is still there would come back with its next event.
  const isOver = [agent, ...subAgents].every(({ state }) => state === 'offline')
  const open = opened === 'delete' && !isOver ? null : opened

  useEffect(() => {
    // The form is gone, and the keyboard should not lose its place with it.
    if (wasOpen.current && !open) {
      const buttons = title.current!.querySelectorAll('button')
      const button = wasOpen.current === 'delete' && isOver ? 1 : 0
      buttons[button].focus()
    }
    wasOpen.current = open
  }, [open, isOver])

  const close = () => setOpened(null)
  if (open === 'rename') return <RenameForm agent={agent} onClose={close} />
  if (open === 'delete') {
    return <DeleteAgent agent={agent} subAgents={subAgents} onClose={close} />
  }
  return (
    <div ref={title} className={styles.title}>
      <h3 className={styles.name}>{agent.name}</h3>
      {!isDemo && (
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.button}
            onClick={() => setOpened('rename')}
          >
            Rename
          </button>
          {isOver && (
            <button
              type="button"
              className={styles.button}
              onClick={() => setOpened('delete')}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function RenameForm(props: { agent: Agent; onClose: () => void }) {
  const { agent, onClose } = props
  const [name, setName] = useState(agent.name)
  const [status, setStatus] = useState<'editing' | 'saving' | 'failed'>(
    'editing',
  )
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => input.current!.select(), [])

  async function save(change: () => Promise<Agent>) {
    setStatus('saving')
    try {
      const renamed = await change()
      // The live stream says it too, a moment later.
      applyUpdate({ agents: [renamed], events: [] })
      onClose()
    } catch {
      setStatus('failed')
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const chosen = name.trim()
    if (chosen === agent.name) onClose()
    else void save(() => renameAgent(agent.key, chosen))
  }

  return (
    <form
      className={styles.form}
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        onClose()
      }}
    >
      <label htmlFor={id}>New name</label>
      <input
        ref={input}
        id={id}
        value={name}
        maxLength={LONGEST}
        autoComplete="off"
        spellCheck={false}
        className={styles.input}
        onChange={(event) => setName(event.target.value)}
      />
      <div className={styles.buttons}>
        <button
          type="submit"
          className={`${styles.button} ${styles.save}`}
          disabled={status === 'saving' || name.trim() === ''}
        >
          Save
        </button>
        <button type="button" className={styles.button} onClick={onClose}>
          Cancel
        </button>
        {agent.renamed && (
          <button
            type="button"
            className={styles.button}
            disabled={status === 'saving'}
            onClick={() => void save(() => forgetChosenName(agent.key))}
          >
            Use original name
          </button>
        )}
      </div>
      {status === 'failed' && (
        <p role="alert" className={styles.failed}>
          The name was not changed. Check that the server is running, and try
          again.
        </p>
      )}
    </form>
  )
}
