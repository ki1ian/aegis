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
  inspectAgent,
  NOTHING_SELECTED,
  selectAgent,
  useSelection,
} from '../agents/selection.ts'
import { applySnapshot, EMPTY, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { event } from '../test/event.ts'
import { fakeWindow } from '../test/window.ts'
import { LAYOUTS } from './layouts.ts'
import { MODULES } from './modules.tsx'
import { Shell } from './Shell.tsx'

const panels = () =>
  screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)
const tabs = () => screen.queryAllByRole('tab').map((tab) => tab.textContent)
const selected = () => screen.getByRole('tab', { selected: true }).textContent

beforeEach(() => {
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  vi.stubGlobal('fetch', () => new Promise(() => {}))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Shell', () => {
  it.each([
    [1920, 6, []],
    [1440, 6, []],
    [1439, 4, ['Profile', 'Telemetry']],
    [1024, 4, ['Profile', 'Telemetry']],
    [1023, 3, ['Map', 'Profile', 'Telemetry']],
    [640, 3, ['Map', 'Profile', 'Telemetry']],
    [639, 2, ['Feed', 'Map', 'Profile', 'Telemetry']],
  ])('at %i px has %i panels and these tabs: %j', (width, count, expected) => {
    fakeWindow({ width })
    render(<Shell />)

    expect(panels()).toHaveLength(count)
    expect(tabs()).toEqual(expected)
  })

  it('has every module exactly once in every layout', () => {
    for (const { places, tabs } of LAYOUTS) {
      const panels = places.filter((place) => place !== 'tabs')
      expect([...panels, ...tabs].sort()).toEqual(Object.keys(MODULES).sort())
      expect(places.includes('tabs')).toBe(tabs.length > 0)
    }
  })

  it.each([1440, 1024])(
    'has the profile right after the map at %i px, for the keyboard too',
    (width) => {
      fakeWindow({ width })
      const { container } = render(<Shell />)
      const places = [...container.querySelector('main')!.children].map(
        (place) => (place as HTMLElement).style.gridArea,
      )
      const profile = width === 1440 ? 'profile' : 'tabs'
      expect(places.slice(0, 5)).toEqual([
        'board',
        'map',
        profile,
        'feed',
        'attention',
      ])
    },
  )

  it('starts with what needs attention when there is one column', () => {
    fakeWindow({ width: 390 })
    render(<Shell />)

    expect(panels()).toEqual(['Needs attention', 'Status board'])
  })

  it('changes with the window and keeps the chosen tab', () => {
    const window = fakeWindow({ width: 1200 })
    const { unmount } = render(<Shell />)
    fireEvent.click(screen.getByRole('tab', { name: 'Telemetry' }))

    window.resize(390)
    expect(tabs()).toHaveLength(4)
    expect(selected()).toBe('Telemetry')

    window.resize(1440)
    expect(tabs()).toEqual([])
    expect(panels()).toHaveLength(6)

    unmount()
    expect(window.listeners.size).toBe(0)
  })

  it('shows only the content of the selected tab', () => {
    fakeWindow({ width: 1200 })
    render(<Shell />)
    expect(selected()).toBe('Profile')

    fireEvent.click(screen.getByRole('tab', { name: 'Telemetry' }))
    expect(selected()).toBe('Telemetry')
    expect(screen.getByRole('tabpanel', { name: 'Telemetry' })).toBeDefined()
    expect(screen.queryByText(/select an agent/i)).toBeNull()
  })

  it('opens the profile when someone wants to see an agent', () => {
    fakeWindow({ width: 390 })
    applySnapshot({ agents: [agent('a')], events: [event(1)] })
    render(<Shell />)

    act(() => selectAgent('a'))
    expect(selected()).toBe('Feed')

    const line = within(screen.getByRole('tabpanel')).getByRole('button', {
      name: 'A',
    })
    line.focus()
    fireEvent.click(line)
    expect(selected()).toBe('Profile')
    expect(document.activeElement!.textContent).toBe('Profile')
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('A')

    fireEvent.click(screen.getByRole('tab', { name: 'Feed' }))
    act(() => inspectAgent('a'))
    expect(selected()).toBe('Profile')
  })

  it('moves between the tabs with the keyboard', () => {
    fakeWindow({ width: 390 })
    render(<Shell />)

    function press(key: string) {
      fireEvent.keyDown(document.activeElement!, { key })
      expect(document.activeElement?.textContent).toBe(selected())
      return selected()
    }

    screen.getByRole('tab', { selected: true }).focus()
    expect(press('ArrowRight')).toBe('Map')
    expect(press('ArrowLeft')).toBe('Feed')
    expect(press('ArrowLeft')).toBe('Telemetry')
    expect(press('ArrowRight')).toBe('Feed')
    expect(press('End')).toBe('Telemetry')
    expect(press('Home')).toBe('Feed')
  })
})
