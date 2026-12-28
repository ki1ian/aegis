import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeSwitch } from './ThemeSwitch.tsx'

function systemPrefers(scheme: 'dark' | 'light') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === `(prefers-color-scheme: ${scheme})`,
  }))
}

function theme() {
  return document.documentElement.dataset.theme
}

function checked() {
  return screen
    .getAllByRole<HTMLInputElement>('radio')
    .filter((radio) => radio.checked)
    .map((radio) => radio.labels![0].textContent)
}

beforeEach(() => {
  localStorage.clear()
  systemPrefers('light')
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ThemeSwitch', () => {
  it('starts with Command', () => {
    render(<ThemeSwitch />)

    expect(theme()).toBe('command')
    expect(checked()).toEqual(['Command'])
  })

  it('starts with Dark when the system is dark', () => {
    systemPrefers('dark')
    render(<ThemeSwitch />)

    expect(theme()).toBe('dark')
    expect(checked()).toEqual(['Dark'])
  })

  it('changes the theme and remembers it, whatever the system prefers', () => {
    render(<ThemeSwitch />)
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(theme()).toBe('light')

    cleanup()
    systemPrefers('dark')
    render(<ThemeSwitch />)
    expect(theme()).toBe('light')
    expect(checked()).toEqual(['Light'])
  })

  it('ignores a saved theme that does not exist', () => {
    localStorage.setItem('aegis.theme', 'sepia')
    render(<ThemeSwitch />)

    expect(theme()).toBe('command')
  })

  it('still works when the browser forbids storing', () => {
    const refuse = () => {
      throw new DOMException('Not allowed', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)

    render(<ThemeSwitch />)
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))

    expect(theme()).toBe('dark')
  })
})
