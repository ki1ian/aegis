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
import { fakeCanvas } from '../test/canvas.ts'
import { fakeWindow } from '../test/window.ts'
import { NetworkMap } from './NetworkMap.tsx'

let canvas: ReturnType<typeof fakeCanvas>

function show(agents: Agent[], isLarge = false) {
  applySnapshot({ agents, events: [] })
  return render(<NetworkMap isLarge={isLarge} />)
}

/** So many squads that nobody can read the names of the agents from far away. */
const LARGE_FLEET = Array.from({ length: 480 }, (_, i) =>
  agent(`x${i}`, { squad: `squad-${i % 60}` }),
)

const map = () => screen.getByRole('listbox', { name: 'Agents on the map' })
const spoken = () => screen.queryByRole('option')?.textContent
const selected = () => useSelection.getState().selected
const press = (key: string) => fireEvent.keyDown(map(), { key })
const back = () => screen.queryByRole('button', { name: 'Whole fleet' })
const card = () => screen.queryByRole('complementary')

/** Clicks the sign of an agent, which is just above its name. */
function clickAgent(name: string) {
  const { clientX, clientY } = canvas.find(name)
  fireEvent.click(map(), { clientX, clientY: clientY - 15 })
}

beforeEach(() => {
  fakeWindow()
  canvas = fakeCanvas()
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
    show([])
    expect(screen.getByText(/once they report/)).toBeTruthy()

    act(() =>
      applyUpdate({ agents: [agent('a', { state: 'offline' })], events: [] }),
    )
    expect(screen.getByText(/more than an hour/)).toBeTruthy()
  })

  it('names squads and agents, and counts what needs a person', () => {
    show([
      agent('a', { squad: 'web' }),
      agent('b', { squad: 'web' }),
      agent('c', { squad: 'app', state: 'fault' }),
      agent('d', { squad: 'app', state: 'waiting' }),
      agent('e'),
    ])
    const words = canvas.words()
    for (const word of ['web', '2 agents', 'app', '✕ 1  ▲ 1', 'No squad']) {
      expect(words).toContain(word)
    }
    expect(words).toEqual(expect.arrayContaining(['A', 'B', 'C', 'D', 'E']))
    // Who needs a person gets a place first.
    expect(words.indexOf('C')).toBeLessThan(words.indexOf('A'))
  })

  it('shows only squads from far away, and none that needs a person gets lost', () => {
    show(
      LARGE_FLEET.map((one, i) =>
        i < 60 ? { ...one, state: 'waiting' as const } : one,
      ),
    )
    const words = canvas.words()
    expect(words.filter((word) => word === '▲ 1').length).toBeGreaterThan(40)
    expect(words.filter((word) => word.startsWith('X'))).toEqual([])
  })

  it('flies to a squad with a click, and back', () => {
    show(LARGE_FLEET)
    expect(canvas.words()).not.toContain('X0')
    expect(back()).toBeNull()

    // The first squad is in the middle.
    fireEvent.click(map(), { clientX: 400, clientY: 210 })
    expect(canvas.words()).toContain('X0')
    expect(back()!.parentElement!.textContent).toContain('› squad-0')
    expect(selected()).toBeNull()

    fireEvent.click(back()!)
    expect(canvas.words()).not.toContain('X0')
    expect(back()).toBeNull()
  })

  it('zooms with the wheel, the buttons and the keys', () => {
    show(LARGE_FLEET)
    const wheel = (deltaY: number) =>
      fireEvent.wheel(map(), { deltaY, clientX: 400, clientY: 210 })
    canvas.words()
    // Nothing to see further out, so the page gets the wheel. False means that the map took it.
    expect(wheel(100)).toBe(true)
    expect(wheel(-2000)).toBe(false)
    expect(canvas.words()).toContain('X0')
    press('0')
    expect(canvas.words()).not.toContain('X0')

    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
      canvas.words()
    }
    expect(canvas.words()).toContain('X0')
    for (let i = 0; i < 9; i++) {
      press('-')
      canvas.words()
    }
    expect(back()).toBeNull()
  })

  it('moves with the mouse, which is not a click', () => {
    HTMLElement.prototype.setPointerCapture = () => {}
    show([agent('a'), agent('b')])
    press('+')
    press('+')
    const before = canvas.find('A')

    const mouse = { pointerId: 1, button: 0 }
    fireEvent.pointerDown(map(), { ...mouse, clientX: 300, clientY: 200 })
    fireEvent.pointerMove(map(), { ...mouse, clientX: 340, clientY: 190 })
    fireEvent.pointerUp(map(), mouse)
    fireEvent.click(map(), { clientX: 340, clientY: 190 })

    const after = canvas.find('A')
    expect(after.clientX - before.clientX).toBeCloseTo(40)
    expect(after.clientY - before.clientY).toBeCloseTo(-10)
    expect(selected()).toBeNull()
  })

  it('selects an agent with a click and says who it is', () => {
    show([
      agent('a', { squad: 'web' }),
      agent('b', { squad: 'web', parent_key: 'a', state: 'waiting' }),
      agent('c'),
    ])
    expect(spoken()).toBeUndefined()

    clickAgent('B')
    expect(selected()).toBe('b')
    expect(spoken()).toBe('B, Waiting, works for A, in web')
    expect(map().getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option').id,
    )
    expect(card()).toBeNull()
  })

  it('moves the selection with the arrow keys', () => {
    show([agent('a'), agent('b'), agent('c')])
    press('ArrowRight')
    expect(spoken()).toBe('A, Active')
    press('ArrowRight')
    expect(spoken()).toBe('B, Active')
    press('End')
    expect(selected()).toBe('c')
  })

  it('shows an agent that was selected elsewhere', () => {
    show(LARGE_FLEET)
    expect(canvas.words()).not.toContain('X77')
    act(() => selectAgent('x77'))
    expect(canvas.words()[0]).toBe('X77')
    expect(back()!.parentElement!.textContent).toContain('squad-17')
  })

  it('always names the selected agent, also in a crowd', () => {
    // So many around it that there is no free place next to the sign
    canvas = fakeCanvas({ width: 300, height: 200 })
    const crowd = Array.from({ length: 40 }, (_, i) =>
      agent(`long-name-${i}`, { squad: 'web' }),
    )
    show(crowd)
    for (const { key, name } of crowd) {
      act(() => selectAgent(key))
      expect(canvas.words()).toContain(name)
    }
  })

  it('keeps showing the same squad when others move', () => {
    show(LARGE_FLEET)
    act(() => selectAgent('x59'))
    const before = canvas.find('X59')
    const crowd = Array.from({ length: 60 }, (_, i) =>
      agent(`new${i}`, { squad: 'squad-1' }),
    )
    act(() => applyUpdate({ agents: crowd, events: [] }))
    const after = canvas.find('X59')
    expect(after.clientX).toBeCloseTo(before.clientX)
    expect(after.clientY).toBeCloseTo(before.clientY)
  })

  it('says how many agents it leaves out', () => {
    show([agent('a'), agent('b', { state: 'offline' })])
    expect(canvas.words()).not.toContain('B')
    expect(screen.getByText(/^1 offline for over an hour/)).toBeTruthy()
  })
})

describe('the large map', () => {
  it('has a card for the selected agent', () => {
    show(
      [
        agent('a', { squad: 'web', state: 'waiting', waiting_tool: 'Bash' }),
        agent('b', { squad: 'web', parent_key: 'a' }),
      ],
      true,
    )
    expect(card()).toBeNull()
    clickAgent('A')
    expect(card()!.textContent).toContain('Wants to use Bash')
    expect(card()!.textContent).toContain('Sub-agents1')

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(card()).toBeNull()
    expect(selected()).toBeNull()
  })

  it('goes from one agent that needs a person to the next', () => {
    show(
      [
        agent('a'),
        agent('b', { state: 'fault' }),
        agent('c', { state: 'waiting' }),
      ],
      true,
    )
    const next = screen.getByRole('button', { name: 'Next that needs you (2)' })
    fireEvent.click(next)
    expect(selected()).toBe('c')
    fireEvent.click(next)
    expect(selected()).toBe('b')
    fireEvent.click(next)
    expect(selected()).toBe('c')
  })
})
