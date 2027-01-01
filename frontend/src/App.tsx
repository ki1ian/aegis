import { useEffect } from 'react'
import styles from './App.module.css'
import { AttentionNews } from './agents/AttentionNews.tsx'
import { Footer } from './commands/Footer.tsx'
import { DemoBanner } from './demo/DemoBanner.tsx'
import { useAskIfDemo } from './demo/demo.ts'
import { EventLog } from './events/log/EventLog.tsx'
import { Clock } from './header/Clock.tsx'
import { Counts } from './header/Counts.tsx'
import { usePage } from './layout/page.ts'
import { Shell } from './layout/Shell.tsx'
import { useLive, type Connection } from './live/store.ts'
import { followStream } from './live/stream.ts'
import { Logo } from './logo/Logo.tsx'
import { MapPage } from './map/MapPage.tsx'
import { PRODUCT_NAME } from './product.ts'
import { useTelemetryUpdates } from './telemetry/store.ts'
import { useTheme } from './theme/theme.ts'
import { ThemeSwitch } from './theme/ThemeSwitch.tsx'

const CONNECTION_TEXT: Record<Connection, string> = {
  connecting: 'Connecting to the server',
  live: 'Live',
  lost: 'Connection lost. This may be out of date. Trying again.',
}

export default function App() {
  useEffect(followStream, [])
  useTelemetryUpdates()
  useAskIfDemo()
  const theme = useTheme()
  const page = usePage()
  const connection = useLive((live) => live.connection)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo />
        <h1 className={styles.name}>{PRODUCT_NAME}</h1>
        <Counts />
        <p role="status" className={styles.status} data-connection={connection}>
          {CONNECTION_TEXT[connection]}
        </p>
        <Clock className={styles.clock} />
        <ThemeSwitch {...theme} />
      </header>
      <AttentionNews />
      <DemoBanner />
      {page === 'map' ? <MapPage /> : <Shell />}
      <Footer {...theme} />
      <EventLog />
    </div>
  )
}
