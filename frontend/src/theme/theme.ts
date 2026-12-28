import { useLayoutEffect, useState } from 'react'

export const THEMES = ['command', 'dark', 'light'] as const
export type Theme = (typeof THEMES)[number]

export const THEME_LABELS: Record<Theme, string> = {
  command: 'Command',
  dark: 'Dark',
  light: 'Light',
}

const STORAGE_KEY = 'aegis.theme'

/** The saved choice. Before there is one, Dark on a dark system and Command on any other. */
function firstTheme(): Theme {
  const saved = THEMES.find((theme) => theme === readSaved())
  if (saved) return saved
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'command'
}

// A browser can forbid a page to store anything. The themes still work then,
// but the choice is forgotten when the page closes.
function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function save(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Nothing to do, see above.
  }
}

/** The current theme, and a function that changes and remembers it. */
export function useTheme() {
  const [theme, setTheme] = useState(firstTheme)

  // Runs before the browser draws, so the page never appears in the wrong theme first.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function chooseTheme(next: Theme) {
    setTheme(next)
    save(next)
  }

  return { theme, chooseTheme }
}
