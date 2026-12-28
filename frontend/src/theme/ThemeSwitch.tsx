import styles from './ThemeSwitch.module.css'
import { THEME_LABELS, THEMES, type Theme } from './theme.ts'

interface ThemeSwitchProps {
  theme: Theme
  chooseTheme: (theme: Theme) => void
}

export function ThemeSwitch({ theme, chooseTheme }: ThemeSwitchProps) {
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
