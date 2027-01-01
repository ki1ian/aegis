import { useId } from 'react'
import { COMMAND_FIELD } from '../commands/CommandBar.tsx'
import { Counts } from '../header/Counts.tsx'
import type { Theme } from '../theme/theme.ts'
import { ThemeSwitch } from '../theme/ThemeSwitch.tsx'
import styles from './PhoneMenu.module.css'

interface PhoneMenuProps {
  theme: Theme
  chooseTheme: (theme: Theme) => void
}

/** What the header has no room for on a phone. */
export function PhoneMenu(props: PhoneMenuProps) {
  const id = useId()

  return (
    <div className={styles.menu}>
      {/* The field lies hidden on top of the header until it has the focus. */}
      <label htmlFor={COMMAND_FIELD} className={styles.icon}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M15.5 15.5 20 20" />
        </svg>
      </label>
      <button
        type="button"
        aria-label="Counts and themes"
        popoverTarget={id}
        className={styles.icon}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path strokeWidth="3.5" d="M12 5v.01M12 12v.01M12 19v.01" />
        </svg>
      </button>
      <div id={id} popover="auto" className={styles.content}>
        <Counts />
        <ThemeSwitch {...props} />
      </div>
    </div>
  )
}
