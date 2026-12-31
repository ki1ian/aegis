import { useEffect, useId, useRef, useState } from 'react'
import { clearSelection } from '../agents/selection.ts'
import { deleteAgent } from '../api/client.ts'
import type { Agent } from '../api/types.ts'
import { goToPanel } from '../layout/visit.ts'
import { forgetAgents } from '../live/store.ts'
import styles from './AgentName.module.css'

interface DeleteAgentProps {
  agent: Agent
  /** Everyone who works for it, and for them. They are deleted too. */
  subAgents: Agent[]
  onClose: () => void
}

/** Asks again before an agent is deleted, because nobody can bring it back. */
export function DeleteAgent({ agent, subAgents, onClose }: DeleteAgentProps) {
  const [status, setStatus] = useState<'asking' | 'deleting' | 'failed'>(
    'asking',
  )
  const cancel = useRef<HTMLButtonElement>(null)
  const id = useId()

  // Not on the button that deletes, so that pressing Enter twice does no harm.
  useEffect(() => cancel.current!.focus(), [])

  async function deleteForGood() {
    setStatus('deleting')
    try {
      await deleteAgent(agent.key)
    } catch {
      setStatus('failed')
      return
    }
    // The live stream says it too, a moment later.
    forgetAgents([agent, ...subAgents].map(({ key }) => key))
    clearSelection()
    goToPanel('profile')
  }

  return (
    <div
      role="group"
      aria-labelledby={`${id}-question`}
      aria-describedby={`${id}-consequence`}
      className={styles.form}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        onClose()
      }}
    >
      <h3 id={`${id}-question`} className={styles.name}>
        Delete {agent.name}?
      </h3>
      <p id={`${id}-consequence`}>{consequence(subAgents.length)}</p>
      <div className={styles.buttons}>
        <button
          type="button"
          className={`${styles.button} ${styles.delete}`}
          disabled={status === 'deleting'}
          onClick={() => void deleteForGood()}
        >
          Delete for good
        </button>
        <button
          ref={cancel}
          type="button"
          className={styles.button}
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
      {status === 'failed' && (
        <p role="alert" className={styles.failed}>
          Nothing was deleted. Check that the server is running, and try again.
        </p>
      )}
    </div>
  )
}

function consequence(subAgents: number) {
  if (subAgents === 0) {
    return 'Everything it reported is deleted too. This cannot be undone.'
  }
  const others = subAgents === 1 ? 'sub-agent' : `${subAgents} sub-agents`
  return `Its ${others} and everything they reported are deleted too. This cannot be undone.`
}
