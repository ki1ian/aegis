import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Agent } from '../api/types.ts'
import { applySnapshot, applyUpdate, EMPTY, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { fakeWindow } from '../test/window.ts'
import { AttentionList } from './AttentionList.tsx'
import { NOTHING_SELECTED, useSelection } from './selection.ts'

const at = (minute: number) => `2026-12-28T10:0${minute}:00Z`

function show(...agents: Agent[]) {
  applySnapshot({ agents, events: [] })
  render(<AttentionList />)
}

const lines = () =>
  screen
    .queryAllByRole('listitem')
    .map((line) => [...line.children].map((part) => part.textContent))
const names = () => lines().map(([name]) => name)

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(at(5)) })
  fakeWindow()
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('AttentionList', () => {
  it('says so when nobody needs anything, but not before it knows', () => {
    render(<AttentionList />)
    expect(screen.queryByText(/nothing needs you/i)).toBeNull()

    act(() =>
      applySnapshot({
        agents: [agent('a'), agent('b', { state: 'idle' })],
        events: [],
      }),
    )
    expect(screen.getByText(/nothing needs you/i)).toBeTruthy()
  })

  it('says who needs what, and since when', () => {
    show(
      agent('a', {
        state: 'waiting',
        waiting_tool: 'Bash',
        state_since: at(2),
      }),
      agent('b', { state: 'waiting', state_since: at(3) }),
      agent('c', { state: 'fault', state_since: at(4) }),
      agent('d', { state: 'lost_signal', state_since: at(1) }),
    )
    expect(lines()).toEqual([
      ['A', '▲ Waiting', 'Wants to use Bash', '3 min'],
      ['B', '▲ Waiting', 'Needs an answer', '2 min'],
      ['C', '✕ Fault', 'Its task failed', '1 min'],
      ['D', '⊗ Lost signal', 'Went silent during a task', '4 min'],
    ])
  })

  it('puts the longest wait first, then the newest failure', () => {
    show(
      agent('old-fault', { state: 'fault', state_since: at(0) }),
      agent('new-fault', { state: 'fault', state_since: at(4) }),
      agent('silent', { state: 'lost_signal', state_since: at(2) }),
      agent('new-wait', { state: 'waiting', state_since: at(3) }),
      agent('old-wait', { state: 'waiting', state_since: at(1) }),
    )
    expect(names()).toEqual([
      'OLD-WAIT',
      'NEW-WAIT',
      'NEW-FAULT',
      'SILENT',
      'OLD-FAULT',
    ])
  })

  it('drops an agent as soon as it goes on', () => {
    show(agent('a', { state: 'waiting' }), agent('b', { state: 'fault' }))
    act(() => applyUpdate({ agents: [agent('a')], events: [] }))
    expect(names()).toEqual(['B'])
  })

  it('selects an agent with a click or the arrow keys', () => {
    show(
      agent('a', { state: 'waiting', state_since: at(1) }),
      agent('b', { state: 'waiting', state_since: at(2) }),
      agent('c', { state: 'waiting', state_since: at(3) }),
    )
    const selected = () => useSelection.getState().selected
    fireEvent.click(screen.getAllByRole('listitem')[1])
    expect(selected()).toBe('b')
    expect(
      screen.getAllByRole('listitem')[1].getAttribute('aria-current'),
    ).toBe('true')

    screen.getByRole('button', { name: 'A' }).focus()
    for (const [key, expected] of [
      ['ArrowDown', 'b'],
      ['End', 'c'],
      ['ArrowDown', 'c'],
      ['Home', 'a'],
      ['ArrowUp', 'a'],
    ]) {
      fireEvent.keyDown(document.activeElement!, { key })
      expect(selected(), key).toBe(expected)
      expect(document.activeElement!.textContent).toBe(expected.toUpperCase())
    }
  })
})
