import styles from './ThemeSwitch.module.css'
import { THEME_LABELS, THEMES, useTheme } from './theme.ts'

export function ThemeSwitch() {
  const { theme, chooseTheme } = useTheme()

  return (
    <fieldset className={styles.switch}>
      <legend className={styles.legend}>Theme</legend>
      {THEMES.map((option) => (
        <label key={option} className={styles.option}>
          <input
            type="radio"
            name="theme"
            className={styles.input}
            checked={option === theme}
            onChange={() => chooseTheme(option)}
          />
          {THEME_LABELS[option]}
        </label>
      ))}
    </fieldset>
  )
}
