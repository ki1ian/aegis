import type { LiveMessage } from '../api/types.ts'
import { applySnapshot, applyUpdate, connectionLost } from './store.ts'

const RETRY_AFTER_MS = 3000

/**
 * Follows the server's live stream until the returned function is called.
 *
 * Every connection starts with a snapshot, so after an interruption there is nothing to catch up on.
 */
export function followStream(): () => void {
  let source: EventSource
  let retry: ReturnType<typeof setTimeout> | undefined

  function connect() {
    source = new EventSource('/api/v1/stream')
    source.addEventListener('snapshot', (message) => {
      applySnapshot(read(message))
    })
    source.addEventListener('update', (message) => {
      applyUpdate(read(message))
    })
    source.addEventListener('error', () => {
      connectionLost()
      // Browsers reconnect after an interruption, but give up when something answers in the
      // server's place, such as a proxy that says the server is not running.
      if (source.readyState === EventSource.CLOSED) {
        retry = setTimeout(connect, RETRY_AFTER_MS)
      }
    })
  }

  connect()
  return () => {
    clearTimeout(retry)
    source.close()
  }
}

function read(message: MessageEvent<string>): LiveMessage {
  return JSON.parse(message.data) as LiveMessage
}
