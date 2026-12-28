import { useId, useRef, type ReactNode } from 'react'
import type { ModuleId } from './layouts.ts'
import styles from './Panel.module.css'
import { focusInside, useVisits } from './visit.ts'

interface PanelProps {
  id: ModuleId
  title: string
  children: ReactNode
}

/** A module in a place of its own. */
export function Panel({ id, title, children }: PanelProps) {
  const titleId = useId()
  const panel = useRef<HTMLElement>(null)
  useVisits([id], (_, moveFocus) => {
    if (!moveFocus) return
    focusInside(panel.current!)
    panel.current!.scrollIntoView({ block: 'nearest' })
  })

  return (
    <section
      ref={panel}
      data-panel={id}
      data-surface="panel"
      aria-labelledby={titleId}
      className={styles.panel}
      style={{ gridArea: id }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div className={styles.body}>{children}</div>
    </section>
  )
}
