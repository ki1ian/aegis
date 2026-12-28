import { useId, useRef } from 'react'
import { closeLargeMap, focusInside, useVisits } from '../layout/visit.ts'
import styles from './MapPage.module.css'
import { NetworkMap } from './NetworkMap.tsx'

/** The map alone, as large as the window allows. */
export function MapPage() {
  const titleId = useId()
  const page = useRef<HTMLElement>(null)
  useVisits(['map'], (_, moveFocus) => {
    if (moveFocus) focusInside(page.current!)
  })

  return (
    <main
      ref={page}
      data-layout="large-map"
      aria-labelledby={titleId}
      className={styles.page}
    >
      <div className={styles.title}>
        <h2 id={titleId}>Network map</h2>
        <p>Scroll, pinch or click a squad to zoom. Drag to move.</p>
        <button type="button" onClick={closeLargeMap}>
          Back to the dashboard
        </button>
      </div>
      <NetworkMap isLarge />
    </main>
  )
}
