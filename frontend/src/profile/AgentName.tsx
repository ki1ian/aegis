import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { forgetChosenName, renameAgent } from '../api/client.ts'
import type { Agent } from '../api/types.ts'
import { applyUpdate } from '../live/store.ts'
import styles from './AgentName.module.css'

/** The same limit as on the server */
const LONGEST = 100

/** The name of an agent, and the form to change it. */
export function AgentName({ agent }: { agent: Agent }) {
  const [isOpen, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    // The form is gone, and the keyboard should not lose its place with it.
    if (wasOpen.current && !isOpen) button.current!.focus()
    wasOpen.current = isOpen
  }, [isOpen])

  if (isOpen) {
    return <RenameForm agent={agent} onClose={() => setOpen(false)} />
  }
  return (
    <div className={styles.title}>
      <h3 className={styles.name}>{agent.name}</h3>
      <button
        ref={button}
        type="button"
        className={styles.button}
        onClick={() => setOpen(true)}
      >
        Rename
      </button>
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
