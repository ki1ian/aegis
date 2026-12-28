import { useEffect } from 'react'
import styles from './App.module.css'
import { AgentTable } from './agents/AgentTable.tsx'
import { useLive, type Connection } from './live/store.ts'
import { followStream } from './live/stream.ts'
import { Logo } from './logo/Logo.tsx'
import { PRODUCT_NAME } from './product.ts'
import { ThemeSwitch } from './theme/ThemeSwitch.tsx'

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
    <>
      <header className={styles.header}>
        <Logo />
        <h1 className={styles.name}>{PRODUCT_NAME}</h1>
        <p role="status" className={styles.status} data-connection={connection}>
          {CONNECTION_TEXT[connection]}
        </p>
        <ThemeSwitch />
      </header>
      <main className={styles.main}>
        {isEmpty ? (
          connection === 'live' && <p>No agent has reported yet.</p>
        ) : (
          <AgentTable />
        )}
      </main>
    </>
  )
}
