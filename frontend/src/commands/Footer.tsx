import { useRef } from 'react'
import { clearSelection, useSelection } from '../agents/selection.ts'
import { openEventLog } from '../events/log/open.ts'
import { MODULE_IDS } from '../layout/layouts.ts'
import { MODULES } from '../layout/modules.tsx'
import { goToPanel } from '../layout/visit.ts'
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

/** What the keyboard can do: a bar to find things, and the shortcuts. */
export function Footer({ theme, chooseTheme }: FooterProps) {
  const lettersOn = useLetterKeys((letters) => letters.on)
  const bar = useRef<{ focus: () => void }>(null)

  const commands: Command[] = [
    ...MODULE_IDS.map((id) => ({
      name: `Go to ${MODULES[id].title}`,
      run: () => goToPanel(id),
    })),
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
        goToPanel('board')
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

/** From another panel to the selected agent on the board, and from there to no selection. */
function goBack() {
  const { selected } = useSelection.getState()
  const focused = document.activeElement
  const isElsewhere =
    focused !== document.body && !focused?.closest('[data-panel="board"]')

  if (selected !== null && isElsewhere) goToPanel('board')
  else clearSelection()
}
