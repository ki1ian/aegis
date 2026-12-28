import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import type { ModuleId } from './layouts.ts'
import { MODULES } from './modules.tsx'
import panelStyles from './Panel.module.css'
import styles from './TabbedPanel.module.css'
import { focusInside, useVisits } from './visit.ts'

/** Several modules that share one place. The tabs take the place of the title. */
export function TabbedPanel({ ids }: { ids: ModuleId[] }) {
  const prefix = useId()
  const [chosen, setChosen] = useState<ModuleId>()
  // After a change of layout, the chosen module may have a place of its own again.
  const active = chosen && ids.includes(chosen) ? chosen : ids[0]

  const tabId = (id: ModuleId) => `${prefix}-tab-${id}`
  const panelId = (id: ModuleId) => `${prefix}-panel-${id}`

  const panel = useRef<HTMLDivElement>(null)
  useVisits(ids, (id, moveFocus) => {
    const hadFocus = panel.current!.contains(document.activeElement)
    flushSync(() => setChosen(id))
    if (moveFocus) {
      focusInside(document.getElementById(panelId(id))!)
    } else if (hadFocus && !panel.current!.contains(document.activeElement)) {
      // What had the focus is gone together with its tab.
      document.getElementById(tabId(id))!.focus()
    }
    panel.current!.scrollIntoView({ block: 'nearest' })
  })

  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowRight: ids.indexOf(active) + 1,
      ArrowLeft: ids.indexOf(active) - 1,
      Home: 0,
      End: -1,
    }[event.key]
    if (next === undefined) return

    event.preventDefault()
    const id = ids.at(next % ids.length)!
    setChosen(id)
    document.getElementById(tabId(id))?.focus()
  }

  return (
    <div
      ref={panel}
      data-surface="panel"
      className={panelStyles.panel}
      style={{ gridArea: 'tabs' }}
    >
      <div
        role="tablist"
        aria-label="More panels"
        className={styles.tabs}
        onKeyDown={onKeyDown}
      >
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={tabId(id)}
            aria-controls={panelId(id)}
            aria-selected={id === active}
            // Tab stops once at the whole row; the arrow keys move inside it.
            tabIndex={id === active ? 0 : -1}
            className={styles.tab}
            onClick={() => setChosen(id)}
          >
            {MODULES[id].tab}
          </button>
        ))}
      </div>
      {ids.map((id) => (
        <div
          key={id}
          role="tabpanel"
          id={panelId(id)}
          aria-labelledby={tabId(id)}
          hidden={id !== active}
          className={panelStyles.body}
        >
          {id === active && (
            <>
              {MODULES[id].action && (
                <div className={panelStyles.action}>{MODULES[id].action}</div>
              )}
              {MODULES[id].content}
            </>
          )}
        </div>
      ))}
    </div>
  )
}
