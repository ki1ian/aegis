import { useId, useRef, type ReactNode } from 'react'
import type { ModuleId } from './layouts.ts'
import styles from './Panel.module.css'
import { focusInside, useVisits } from './visit.ts'

interface PanelProps {
  id: ModuleId
  title: string
  action?: ReactNode
  /** Stands in front of the title. */
  before?: ReactNode
  /** Leaves the title to screen readers. */
  isTitleHidden?: boolean
  children: ReactNode
}

export function Panel(props: PanelProps) {
  const { id, title, action, before, isTitleHidden, children } = props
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
      <div className={isTitleHidden ? 'spoken' : styles.title}>
        {before}
        <h2 id={titleId}>{title}</h2>
        {action}
      </div>
      <div className={styles.body}>{children}</div>
    </section>
  )
}
