import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeWindow } from '../test/window.ts'
import { useTheme } from './theme.ts'
import { ThemeSwitch } from './ThemeSwitch.tsx'

function Page() {
  return <ThemeSwitch {...useTheme()} />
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
  fakeWindow()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ThemeSwitch', () => {
  it('starts with Command', () => {
    render(<Page />)

    expect(theme()).toBe('command')
    expect(checked()).toEqual(['Command'])
  })

  it('starts with Dark when the system is dark', () => {
    fakeWindow({ dark: true })
    render(<Page />)

    expect(theme()).toBe('dark')
    expect(checked()).toEqual(['Dark'])
  })

  it('changes the theme and remembers it, whatever the system prefers', () => {
    render(<Page />)
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(theme()).toBe('light')

    cleanup()
    fakeWindow({ dark: true })
    render(<Page />)
    expect(theme()).toBe('light')
    expect(checked()).toEqual(['Light'])
  })

  it('ignores a saved theme that does not exist', () => {
    localStorage.setItem('aegis.theme', 'sepia')
    render(<Page />)

    expect(theme()).toBe('command')
  })

  it('still works when the browser forbids storing', () => {
    const refuse = () => {
      throw new DOMException('Not allowed', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)

    render(<Page />)
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))

    expect(theme()).toBe('dark')
  })
})
