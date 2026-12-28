import { useLayout } from './layouts.ts'
import { MODULES } from './modules.tsx'
import { Panel } from './Panel.tsx'
import styles from './Shell.module.css'
import { TabbedPanel } from './TabbedPanel.tsx'

/** Arranges the modules for the width of the window. */
export function Shell() {
  const layout = useLayout()

  return (
    <main className={styles.shell} data-layout={layout.name}>
      {layout.panels.map((id) => (
        <Panel
          key={id}
          id={id}
          title={MODULES[id].title}
          action={MODULES[id].action}
        >
          {MODULES[id].content}
        </Panel>
      ))}
      {layout.tabs.length > 0 && <TabbedPanel ids={layout.tabs} />}
    </main>
  )
}
