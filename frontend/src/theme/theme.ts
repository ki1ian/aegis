import { useLayoutEffect, useState } from 'react'
import { readSaved, save } from '../storage.ts'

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
  const saved = THEMES.find((theme) => theme === readSaved(STORAGE_KEY))
  if (saved) return saved
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'command'
}

/** As an app, Aegis has a title bar of its own. It takes the color of the page's upper bar. */
function colorTitleBar() {
  const color = getComputedStyle(document.documentElement).getPropertyValue(
    '--bar',
  )
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', color)
}

/** The current theme, and a function that changes and remembers it. */
export function useTheme() {
  const [theme, setTheme] = useState(firstTheme)

  // Runs before the browser draws, so the page never appears in the wrong theme first.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    colorTitleBar()
  }, [theme])

  function chooseTheme(next: Theme) {
    setTheme(next)
    save(STORAGE_KEY, next)
  }

  return { theme, chooseTheme }
}
