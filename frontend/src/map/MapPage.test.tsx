import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTHING_SELECTED,
  selectAgent,
  useSelection,
} from '../agents/selection.ts'
import App from '../App.tsx'
import { currentPage, openPage } from '../layout/page.ts'
import { applySnapshot, EMPTY, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { telemetry } from '../test/telemetry.ts'
import { fakeWindow } from '../test/window.ts'

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement!, { key })
const focusedPanel = () =>
  document.activeElement!.closest<HTMLElement>('[data-panel]')?.dataset.panel
const isMapFocused = () =>
  document.activeElement === screen.getByRole('listbox')

beforeEach(() => {
  fakeWindow()
  vi.stubGlobal(
    'EventSource',
    class extends EventTarget {
      close() {}
    },
  )
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ ...telemetry(), events: [] })),
  )
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  applySnapshot({ agents: [agent('kestrel'), agent('heron')], events: [] })
  render(<App />)
})

afterEach(() => {
  act(() => openPage('dashboard'))
  cleanup()
  vi.unstubAllGlobals()
})

describe('the page of the map', () => {
  it('opens from the panel and leads back there', () => {
    fireEvent.click(button('Open large'))
    expect(location.hash).toBe('#map')
    expect(screen.queryByText('Status board')).toBeNull()
    expect(isMapFocused()).toBe(true)

    fireEvent.click(button('Back to the dashboard'))
    expect(location.hash).toBe('')
    expect(focusedPanel()).toBe('map')
  })

  it('leads from the card of an agent to its profile', () => {
    fireEvent.click(button('Open large'))
    act(() => selectAgent('heron'))
    fireEvent.click(button(/^HERON/))

    expect(currentPage()).toBe('dashboard')
    expect(focusedPanel()).toBe('profile')
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('HERON')
  })

  it('opens and closes with M, and closes step by step with Escape', () => {
    press('m')
    expect(currentPage()).toBe('map')
    press('m')
    expect(currentPage()).toBe('dashboard')

    press('m')
    press('ArrowRight')
    expect(useSelection.getState().selected).toBe('heron')
    press('Escape')
    expect(useSelection.getState().selected).toBeNull()
    expect(currentPage()).toBe('map')
    press('Escape')
    expect(currentPage()).toBe('dashboard')
  })

  it('shows an agent that someone looks for on the map', () => {
    press('m')
    press('/')
    fireEvent.change(document.activeElement!, { target: { value: 'her' } })
    press('Enter')

    expect(currentPage()).toBe('map')
    expect(useSelection.getState().selected).toBe('heron')
    expect(isMapFocused()).toBe(true)
  })

  it('makes way for a panel that someone wants to see', () => {
    press('m')
    press('/')
    fireEvent.click(screen.getByRole('option', { name: 'Go to Status board' }))
    expect(currentPage()).toBe('dashboard')
    expect(focusedPanel()).toBe('board')
  })

  it('follows the back button of the browser', () => {
    press('m')
    act(() => {
      history.replaceState(null, '', location.pathname)
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(currentPage()).toBe('dashboard')
    expect(button('Open large')).toBeTruthy()
  })
})
