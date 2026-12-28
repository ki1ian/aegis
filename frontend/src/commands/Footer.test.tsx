import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTHING_SELECTED,
  selectAgent,
  useSelection,
} from '../agents/selection.ts'
import { EventLog } from '../events/log/EventLog.tsx'
import { LOG_CLOSED, useOpenLog } from '../events/log/open.ts'
import { Shell } from '../layout/Shell.tsx'
import { goToPanel } from '../layout/visit.ts'
import { applySnapshot, applyUpdate, EMPTY, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { event } from '../test/event.ts'
import { fakeWindow } from '../test/window.ts'
import { useTheme } from '../theme/theme.ts'
import { Footer } from './Footer.tsx'
import { turnLetterKeys } from './shortcuts.ts'

function Page() {
  return (
    <>
      <Shell />
      <Footer {...useTheme()} />
      <EventLog />
    </>
  )
}

const field = () => screen.getByRole<HTMLInputElement>('combobox')
const options = () =>
  screen.queryAllByRole('option').map((option) => option.textContent)
const marked = () => screen.getByRole('option', { selected: true }).textContent
const type = (text: string) =>
  fireEvent.change(field(), { target: { value: text } })
const press = (key: string, more = {}) =>
  fireEvent.keyDown(document.activeElement!, { key, ...more })
const selected = () => useSelection.getState().selected
const theme = () => document.documentElement.dataset.theme
const hints = () =>
  within(screen.getByRole('list', { name: 'Keyboard shortcuts' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
/** The title of the panel or tab that has the focus. */
const focusedPanel = () => {
  const element = document.activeElement!.closest(
    'section[aria-labelledby], [role=tabpanel]',
  )
  const label = element?.getAttribute('aria-labelledby')
  return label ? document.getElementById(label)!.textContent : null
}

beforeEach(() => {
  localStorage.clear()
  fakeWindow()
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ events: [], next_before: null })),
  )
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  useOpenLog.setState(LOG_CLOSED)
  turnLetterKeys(true)
  applySnapshot({
    agents: [agent('kestrel'), agent('heron', { squad: 'web' })],
    events: [event(1, { agent_key: 'heron' })],
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CommandBar', () => {
  it('shows the commands first, and then what fits', () => {
    render(<Page />)
    expect(options()).toEqual([])

    act(() => field().focus())
    expect(options()).toContain('Go to Status board')
    expect(options()).toContain('Use the Light theme')

    type('her')
    expect(options()).toEqual([
      'HERONweb● Active',
      'Search the events for “her”',
    ])
  })

  it('opens the profile of an agent, also when that is behind a tab', async () => {
    fakeWindow({ width: 390 })
    render(<Page />)
    act(() => field().focus())
    type('kes')
    await act(async () => press('Enter'))

    expect(selected()).toBe('kestrel')
    expect(focusedPanel()).toBe('Profile')
    expect(options()).toEqual([])
    expect(field().value).toBe('')
  })

  it('lets the arrow keys choose, round and round', () => {
    render(<Page />)
    act(() => field().focus())
    type('theme')
    expect(marked()).toBe('Use the Dark theme')
    press('ArrowDown')
    expect(marked()).toBe('Use the Light theme')
    press('ArrowDown')
    press('ArrowDown')
    expect(marked()).toBe('Use the Dark theme')
    press('ArrowUp')
    press('ArrowUp')
    press('Enter')

    expect(theme()).toBe('light')
  })

  it('runs what someone clicks', () => {
    render(<Page />)
    act(() => field().focus())
    fireEvent.click(screen.getByRole('option', { name: 'Go to Telemetry' }))

    expect(focusedPanel()).toBe('Telemetry')
  })

  it('hands what someone typed to the event log', () => {
    render(<Page />)
    act(() => field().focus())
    type(' refused ')
    press('Enter')

    const log = within(screen.getByRole('dialog', { name: 'Event log' }))
    const text = log.getByRole<HTMLInputElement>('textbox')
    expect(text.value).toBe('refused')
    expect(document.activeElement).toBe(text)
  })

  it('says how many agents it does not show', () => {
    applyUpdate({
      agents: Array.from({ length: 9 }, (_, i) => agent(`tern-${i}`)),
      events: [],
    })
    render(<Page />)
    act(() => field().focus())
    type('tern')

    // Six agents, and the search for events
    expect(options()).toHaveLength(7)
    expect(screen.getByText(/^3 more agents/)).toBeTruthy()
  })

  it('goes back to where the keyboard was with Escape', () => {
    render(<Page />)
    const line = screen.getAllByRole('button', { name: 'KESTREL' })[0]
    act(() => line.focus())
    press('/')
    expect(document.activeElement).toBe(field())
    type('her')
    press('Escape')

    expect(document.activeElement).toBe(line)
    expect(field().value).toBe('')
  })
})

describe('shortcuts', () => {
  it('are listed', () => {
    render(<Page />)
    expect(hints()).toEqual([
      '↑↓Select agent',
      'EnterInspect',
      'LEvent log',
      'MMap',
      '/Find',
      'TTheme',
      'EscBack',
    ])
  })

  it('go to the board and to the event log', () => {
    render(<Page />)
    press('ArrowDown')
    expect(focusedPanel()).toBe('Status board')
    press('l')
    expect(screen.getByRole('dialog', { name: 'Event log' })).toBeTruthy()
  })

  it('change the theme', () => {
    render(<Page />)
    press('t')
    expect(theme()).toBe('dark')
    press('T')
    expect(theme()).toBe('light')
    press('t')
    expect(theme()).toBe('command')
  })

  it('go back step by step', () => {
    render(<Page />)
    act(() => selectAgent('heron'))
    act(() => goToPanel('feed'))
    press('Escape')
    expect(focusedPanel()).toBe('Status board')
    expect(document.activeElement!.textContent).toBe('HERON')
    expect(selected()).toBe('heron')

    press('Escape')
    expect(selected()).toBeNull()
  })

  it('leave typing and the shortcuts of the browser alone', () => {
    render(<Page />)
    press('t', { ctrlKey: true })
    press('l', { metaKey: true })
    expect(theme()).toBe('command')
    expect(document.activeElement).toBe(document.body)

    act(() => field().focus())
    press('t')
    expect(theme()).toBe('command')
  })

  it('leave an open dialog alone', () => {
    render(<Page />)
    act(() => selectAgent('heron'))
    press('l')
    act(() => screen.getByRole('button', { name: 'Close' }).focus())
    press('t')
    press('Escape')

    expect(theme()).toBe('command')
    expect(selected()).toBe('heron')
  })

  it('do not take a key that a panel has used', async () => {
    render(<Page />)
    act(() => selectAgent('heron'))
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    cancel.focus()
    await act(async () => press('Escape'))

    expect(selected()).toBe('heron')
    expect(document.activeElement!.textContent).toBe('Rename')
  })

  it('with letters can be turned off, which is remembered', () => {
    render(<Page />)
    act(() => field().focus())
    fireEvent.click(
      screen.getByRole('option', { name: 'Turn letter shortcuts off' }),
    )
    expect(localStorage.getItem('aegis.shortcuts')).toBe('off')
    expect(hints()).toEqual(['↑↓Select agent', 'EnterInspect', 'EscBack'])

    press('t')
    expect(theme()).toBe('command')
    press('ArrowDown')
    expect(focusedPanel()).toBe('Status board')
  })
})
