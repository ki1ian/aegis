import { useEffect, useRef } from 'react'
import { useSelection } from '../agents/selection.ts'
import { MODULE_IDS } from '../layout/layouts.ts'
import { MODULES } from '../layout/modules.tsx'
import {
  currentScreen,
  leaveScreen,
  openScreen,
  useScreen,
} from '../layout/page.ts'
import { Panel } from '../layout/Panel.tsx'
import { TabbedPanel } from '../layout/TabbedPanel.tsx'
import { goToPanel, showPanel, useVisits } from '../layout/visit.ts'
import { useLive } from '../live/store.ts'
import { NetworkMap } from '../map/NetworkMap.tsx'
import { NavBar } from './NavBar.tsx'
import styles from './PhoneShell.module.css'
import { SCREENS, screenOf } from './screens.ts'

/** One screen at a time, and a bar at the lower edge to change between them. */
export function PhoneShell() {
  const open = useScreen()
  const selected = useSelection((selection) => selection.selected)
  const hasAgent = useLive(
    ({ agents }) => selected !== null && selected in agents,
  )
  // After a reload nobody is selected, and a selected agent can be deleted.
  const isGone = open === 'agent' && !hasAgent
  const screen = isGone ? 'agents' : open
  useEffect(() => {
    if (isGone) leaveScreen()
  }, [isGone])

  const main = useRef<HTMLElement>(null)
  useVisits([...MODULE_IDS], (panel, moveFocus) => {
    const next = screenOf(panel)
    if (next === currentScreen()) return
    openScreen(next)
    // The panel is only there now, so it has missed the first call.
    if (moveFocus) {
      goToPanel(panel)
    } else {
      showPanel(panel)
      // What had the focus is gone together with its screen.
      if (document.activeElement === document.body) main.current!.focus()
    }
  })

  return (
    <>
      <main
        ref={main}
        tabIndex={-1}
        data-layout="phone"
        className={styles.screen}
      >
        <Content key={screen} screen={screen} />
      </main>
      <NavBar screen={screen} />
    </>
  )
}

function Content({ screen }: { screen: keyof typeof SCREENS }) {
  if (screen === 'map') {
    return (
      <Panel id="map" title={MODULES.map.title} isTitleHidden>
        <NetworkMap isLarge />
      </Panel>
    )
  }
  if (screen === 'activity') return <TabbedPanel ids={SCREENS.activity} />

  const [id] = SCREENS[screen]
  return (
    <Panel
      id={id}
      title={MODULES[id].title}
      before={
        screen === 'agent' && (
          <button type="button" onClick={leaveScreen}>
            ‹ Back
          </button>
        )
      }
    >
      {MODULES[id].content}
    </Panel>
  )
}
