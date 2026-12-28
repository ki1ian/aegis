import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeWindow } from '../test/window.ts'
import { LAYOUTS } from './layouts.ts'
import { MODULES } from './modules.tsx'
import { Shell } from './Shell.tsx'

const panels = () =>
  screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)
const tabs = () => screen.queryAllByRole('tab').map((tab) => tab.textContent)
const selected = () => screen.getByRole('tab', { selected: true }).textContent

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
    for (const { panels, tabs } of LAYOUTS) {
      expect([...panels, ...tabs].sort()).toEqual(Object.keys(MODULES).sort())
    }
  })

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
    expect(
      screen.getByRole('tabpanel', { name: 'Telemetry' }).textContent,
    ).toMatch(/charts/i)
    expect(screen.queryByText(/selected agent/i)).toBeNull()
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
