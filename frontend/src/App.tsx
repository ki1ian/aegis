import { useEffect } from 'react'
import { AgentTable } from './agents/AgentTable.tsx'
import { useLive, type Connection } from './live/store.ts'
import { followStream } from './live/stream.ts'
import { PRODUCT_NAME } from './product.ts'

const CONNECTION_TEXT: Record<Connection, string> = {
  connecting: 'Connecting to the server',
  live: 'Live',
  lost: 'Connection lost. This may be out of date. Trying again.',
}

export default function App() {
  useEffect(followStream, [])
  const connection = useLive((live) => live.connection)
  const isEmpty = useLive((live) => Object.keys(live.agents).length === 0)

  return (
    <main>
      <h1>{PRODUCT_NAME}</h1>
      <p role="status">{CONNECTION_TEXT[connection]}</p>
      {isEmpty ? (
        connection === 'live' && <p>No agent has reported yet.</p>
      ) : (
        <AgentTable />
      )}
    </main>
  )
}
