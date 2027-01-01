import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTHING_SELECTED,
  selectAgent,
  useSelection,
} from '../agents/selection.ts'
import { MODULE_IDS } from '../layout/layouts.ts'
import { openScreen } from '../layout/page.ts'
import { goToPanel } from '../layout/visit.ts'
import { applySnapshot, EMPTY, forgetAgents, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { fakeWindow } from '../test/window.ts'
import { PhoneShell } from './PhoneShell.tsx'
import { SCREENS } from './screens.ts'

const title = () =>
  screen.queryByRole('heading', { level: 2 })?.textContent ??
  screen.getAllByRole('tab').map((tab) => tab.textContent)
const link = (name: string | RegExp) => screen.getByRole('link', { name })
const current = () =>
  screen
    .getAllByRole('link')
    .filter((item) => item.getAttribute('aria-current') === 'page')
    .map((item) => item.textContent)

beforeEach(() => {
  fakeWindow({ width: 390 })
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  act(() => openScreen('agents'))
  applySnapshot({
    agents: [agent('a'), agent('b', { state: 'waiting' })],
    events: [],
  })
  render(<PhoneShell />)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('PhoneShell', () => {
  it('has every module on exactly one screen', () => {
    expect(Object.values(SCREENS).flat().sort()).toEqual([...MODULE_IDS].sort())
  })

  it('shows one screen at a time, and how many agents need someone', () => {
    expect(title()).toBe('Status board')
    expect(current()).toEqual(['Agents'])

    fireEvent.click(link('Attention 1'))
    expect(title()).toBe('Needs attention')
    expect(current()).toEqual(['Attention1'])
    expect(location.hash).toBe('#attention')

    fireEvent.click(link('Map'))
    expect(title()).toBe('Network map')

    fireEvent.click(link('Activity'))
    expect(title()).toEqual(['Feed', 'Telemetry'])
  })

  it('goes back to the agents in one step, whatever was open in between', async () => {
    fireEvent.click(link('Map'))
    fireEvent.click(link('Activity'))

    act(() => history.back())
    await waitFor(() => expect(title()).toBe('Status board'))
  })

  it('opens the profile of an agent, and goes back to the list', async () => {
    fireEvent.click(link('Attention 1'))
    const line = screen.getByRole('button', { name: 'B' })
    line.focus()
    fireEvent.click(line)
    expect(title()).toBe('Agent profile')
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('B')
    expect(document.activeElement).toBe(screen.getByRole('main'))

    fireEvent.click(screen.getByRole('button', { name: /Back/ }))
    await waitFor(() => expect(title()).toBe('Needs attention'))
  })

  it('leaves the profile when its agent is gone', async () => {
    act(() => selectAgent('a'))
    act(() => goToPanel('profile'))
    expect(title()).toBe('Agent profile')

    act(() => forgetAgents(['a']))
    expect(title()).toBe('Status board')
    await waitFor(() => expect(location.hash).toBe(''))
  })

  it('opens the right tab when a command asks for it', () => {
    act(() => goToPanel('telemetry'))
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe(
      'Telemetry',
    )
    expect(screen.getByRole('tabpanel').contains(document.activeElement)).toBe(
      true,
    )
  })
})
