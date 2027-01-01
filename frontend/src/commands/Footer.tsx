import { useRef } from 'react'
import { clearSelection, useSelection } from '../agents/selection.ts'
import { openEventLog } from '../events/log/open.ts'
import { currentLayout, MODULE_IDS, useLayout } from '../layout/layouts.ts'
import { MODULES } from '../layout/modules.tsx'
import {
  currentPage,
  currentScreen,
  leaveScreen,
  usePage,
} from '../layout/page.ts'
import { closeLargeMap, goToPanel, openLargeMap } from '../layout/visit.ts'
import { THEME_LABELS, THEMES, type Theme } from '../theme/theme.ts'
import { CommandBar, type Command } from './CommandBar.tsx'
import styles from './Footer.module.css'
import { HintBar } from './HintBar.tsx'
import {
  turnLetterKeys,
  useLetterKeys,
  useShortcuts,
  type Shortcut,
} from './shortcuts.ts'

interface FooterProps {
  theme: Theme
  chooseTheme: (theme: Theme) => void
}

export function Footer({ theme, chooseTheme }: FooterProps) {
  const lettersOn = useLetterKeys((letters) => letters.on)
  const isPhone = useLayout().name === 'phone'
  const isLargeMap = usePage() === 'map' && !isPhone
  const bar = useRef<{ focus: () => void }>(null)

  const commands: Command[] = [
    ...MODULE_IDS.map((id) => ({
      name: `Go to ${MODULES[id].title}`,
      run: () => goToPanel(id),
    })),
    ...(isPhone
      ? []
      : isLargeMap
        ? [{ name: 'Back to the dashboard', run: closeLargeMap }]
        : [{ name: 'Open the large map', run: openLargeMap }]),
    { name: 'Search the event log', run: () => openEventLog() },
    ...THEMES.filter((option) => option !== theme).map((option) => ({
      name: `Use the ${THEME_LABELS[option]} theme`,
      run: () => chooseTheme(option),
    })),
    {
      name: `Turn letter shortcuts ${lettersOn ? 'off' : 'on'}`,
      run: () => turnLetterKeys(!lettersOn),
    },
  ]

  const shortcuts: Shortcut[] = [
    {
      keys: ['ArrowUp', 'ArrowDown'],
      shown: ['↑', '↓'],
      does: 'Select agent',
      run: () => {
        // Lists use these keys themselves, and elsewhere they scroll.
        if (document.activeElement !== document.body) return false
        goToPanel(isLargeMap ? 'map' : 'board')
      },
    },
    { keys: ['Enter'], shown: ['Enter'], does: 'Inspect' },
    {
      keys: ['l'],
      shown: ['L'],
      does: 'Event log',
      run: () => openEventLog(),
    },
    {
      keys: ['m'],
      shown: ['M'],
      does: 'Map',
      run: () => {
        if (isPhone) goToPanel('map')
        else if (isLargeMap) closeLargeMap()
        else openLargeMap()
      },
    },
    {
      keys: ['/'],
      shown: ['/'],
      does: 'Find',
      run: () => bar.current!.focus(),
    },
    {
      keys: ['t'],
      shown: ['T'],
      does: 'Theme',
      run: () =>
        chooseTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]),
    },
    { keys: ['Escape'], shown: ['Esc'], does: 'Back', run: goBack },
  ]
  useShortcuts(shortcuts)

  return (
    <footer className={styles.footer}>
      <CommandBar ref={bar} commands={commands} />
      <HintBar shortcuts={shortcuts} />
    </footer>
  )
}

/**
 * From another panel to the selected agent on the board, and from there to no selection. The large
 * map closes the card of the agent first, and then itself.
 */
function goBack(): void | false {
  if (currentLayout().name === 'phone') {
    // The browser closes the open menu by itself.
    if (document.querySelector(':popover-open')) return false
    if (currentScreen() === 'agent') leaveScreen()
    else clearSelection()
    return
  }
  const { selected } = useSelection.getState()
  if (currentPage() === 'map') {
    if (selected === null) closeLargeMap()
    else clearSelection()
    return
  }
  const focused = document.activeElement
  const isElsewhere =
    focused !== document.body && !focused?.closest('[data-panel="board"]')

  if (selected !== null && isElsewhere) goToPanel('board')
  else clearSelection()
}
