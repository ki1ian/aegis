import styles from './HintBar.module.css'
import { isLetter, useLetterKeys, type Shortcut } from './shortcuts.ts'

export function HintBar({ shortcuts }: { shortcuts: Shortcut[] }) {
  const lettersOn = useLetterKeys((letters) => letters.on)

  return (
    <ul aria-label="Keyboard shortcuts" className={styles.hints}>
      {shortcuts
        .filter((shortcut) => lettersOn || !isLetter(shortcut))
        .map(({ shown, does }) => (
          <li key={does}>
            {shown.map((key) => (
              <kbd key={key}>{key}</kbd>
            ))}
            {does}
          </li>
        ))}
    </ul>
  )
}
