import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTHING_SELECTED,
  selectAgent,
  useSelection,
} from '../agents/selection.ts'
import type { Agent } from '../api/types.ts'
import { applySnapshot, applyUpdate, EMPTY, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { fakeWindow } from '../test/window.ts'
import { NetworkMap } from './NetworkMap.tsx'

function show(...agents: Agent[]) {
  applySnapshot({ agents, events: [] })
  return render(<NetworkMap />).container
}

const names = () =>
  screen.getAllByRole('button').map((node) => node.getAttribute('aria-label'))
const node = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name},`) })
const selected = () => useSelection.getState().selected
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement!, { key })
const recently = () => new Date().toISOString()

beforeEach(() => {
  fakeWindow()
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('NetworkMap', () => {
  it('says so when there is nobody to draw', () => {
    show()
    expect(screen.getByText(/once they report/)).toBeTruthy()

    act(() =>
      applyUpdate({ agents: [agent('a', { state: 'offline' })], events: [] }),
    )
    expect(screen.getByText(/more than an hour/)).toBeTruthy()
  })

  it('names every agent with its state, its squad and who it works for', () => {
    show(
      agent('a', { squad: 'web' }),
      agent('b', { squad: 'web', parent_key: 'a', state: 'waiting' }),
      agent('c'),
    )
    expect(names()).toEqual([
      'A, Active, in web',
      'B, Waiting, works for A, in web',
      'C, Active',
    ])
  })

  it('shows for each squad how many agents it has or need attention', () => {
    show(
      agent('a', { squad: 'web' }),
      agent('b', { squad: 'app', state: 'fault' }),
      agent('c', { squad: 'app' }),
    )
    expect(screen.getByText('app').nextSibling!.textContent).toBe(
      '1 needs attention',
    )
    expect(screen.getByText('web').nextSibling!.textContent).toBe('1 agent')
  })

  it('draws a line to the parent, also between two squads', () => {
    const page = show(
      agent('a', { squad: 'web' }),
      agent('b', { squad: 'app', parent_key: 'a', state: 'lost_signal' }),
      agent('c', { parent_key: 'unknown' }),
      agent('d', { parent_key: 'd' }),
    )
    const lines = [...page.querySelectorAll<SVGLineElement>('line')]
    expect(lines.map((line) => line.dataset.state)).toEqual(['lost_signal'])
    expect(lines[0].dataset.selected).toBeUndefined()

    act(() => selectAgent('a'))
    expect(lines[0].dataset.selected).toBe('true')
  })

  it('places signs and lines on whole pixels', () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(701)
    const map = show(
      agent('a', { squad: 'web' }),
      agent('b', { squad: 'web', parent_key: 'a' }),
      agent('c', { squad: 'web', parent_key: 'a' }),
      agent('d', { squad: 'web', parent_key: 'a' }),
    )
    const places = [
      ...screen
        .getAllByRole('button')
        .map((button) => button.closest('li')!.style.left),
      ...[...map.querySelectorAll('line')].map((line) =>
        line.getAttribute('x2'),
      ),
    ]
    expect(places).toHaveLength(7)
    expect(places.filter((x) => (parseFloat(x!) * 16) % 1 !== 0)).toEqual([])
  })

  it('marks the selected agent, and a click selects one', () => {
    const page = show(agent('a'), agent('b'))
    const marked = () => page.querySelector('[aria-current]')?.textContent
    expect(marked()).toBeUndefined()

    fireEvent.click(node('B'))
    expect(selected()).toBe('b')
    expect(marked()).toBe('B')
  })

  it('moves the selection with the arrow keys, with one stop for Tab', () => {
    show(agent('a'), agent('b'), agent('c'))
    const stops = () =>
      screen
        .getAllByRole('button')
        .filter((button) => button.tabIndex === 0)
        .map((button) => button.textContent)
    expect(stops()).toEqual(['A'])

    act(() => node('A').focus())
    press('ArrowRight')
    expect(selected()).toBe('b')
    expect(document.activeElement).toBe(node('B'))
    expect(stops()).toEqual(['B'])

    press('Home')
    expect(selected()).toBe('a')
  })

  it('draws only what can be seen, and always the selected agent', () => {
    show(...Array.from({ length: 200 }, (_, i) => agent(`x${i}`)))
    expect(names().length).toBeLessThan(40)

    act(() => node('X0').focus())
    press('End')
    expect(document.activeElement).toBe(node('X199'))
  })

  it('says how many agents it leaves out', () => {
    show(
      agent('a'),
      agent('b', { state: 'offline' }),
      agent('c', { state: 'offline', state_since: recently() }),
    )
    expect(names()).toEqual(['A, Active', 'C, Offline'])
    expect(screen.getByText(/^1 agent is not drawn/)).toBeTruthy()
  })
})
