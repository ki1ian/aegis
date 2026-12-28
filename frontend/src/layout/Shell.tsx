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
      {layout.places.map((id) =>
        id === 'tabs' ? (
          <TabbedPanel key={id} ids={layout.tabs} />
        ) : (
          <Panel
            key={id}
            id={id}
            title={MODULES[id].title}
            action={MODULES[id].action}
          >
            {MODULES[id].content}
          </Panel>
        ),
      )}
    </main>
  )
}
