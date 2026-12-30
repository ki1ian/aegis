import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTHING_SELECTED, useSelection } from '../agents/selection.ts'
import type { StoredEvent } from '../api/types.ts'
import { applySnapshot, applyUpdate, EMPTY, useLive } from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { event } from '../test/event.ts'
import { fakeWindow } from '../test/window.ts'
import { Feed } from './Feed.tsx'

function show(...events: StoredEvent[]) {
  applySnapshot({ agents: [agent('a'), agent('b')], events })
  render(<Feed />)
}

const receive = (...events: StoredEvent[]) =>
  act(() => applyUpdate({ agents: [], events }))

/** The lines without the time, which depends on where the test runs. */
const lines = () =>
  screen
    .getAllByRole('listitem')
    .map((line) => [...line.children].slice(1).map((part) => part.textContent))

function scrollTo(top: number) {
  const scroller = screen.getByRole('list').parentElement!
  scroller.scrollTop = top
  fireEvent.scroll(scroller)
}

beforeEach(() => {
  fakeWindow()
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Feed', () => {
  it('says so when nothing has happened yet', () => {
    show()
    expect(screen.getByText(/nothing has happened/i)).toBeTruthy()
  })

  it('shows who did what, newest first', () => {
    show(event(1))
    receive(event(2, { agent_key: 'b', type: 'task.completed' }))

    expect(lines()).toEqual([
      ['B', 'Task completed'],
      ['A', 'Task started'],
    ])
  })

  it('leaves out signs of life', () => {
    show(event(2, { type: 'agent.heartbeat' }), event(1))
    expect(lines()).toEqual([['A', 'Task started']])
  })

  it('leaves out the end of an agent that never showed up', () => {
    show(event(2, { agent_key: 'c', type: 'agent.stopped' }), event(1))
    receive(event(3, { agent_key: 'c', type: 'agent.stopped' }))
    expect(lines()).toEqual([['A', 'Task started']])
  })

  it('uses the new name of a renamed agent, also for older events', () => {
    show(event(1))
    act(() =>
      applyUpdate({ agents: [agent('a', { name: 'DOCS' })], events: [] }),
    )
    expect(lines()).toEqual([['DOCS', 'Task started']])
  })

  it('stands still while someone reads further down', () => {
    show(event(1))
    scrollTo(100)
    receive(event(3, { type: 'agent.heartbeat' }), event(2))
    expect(lines()).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: '1 new event' }))
    expect(lines()).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /new event/ })).toBeNull()
  })

  it('says when it missed more than it can count', () => {
    show(event(1))
    scrollTo(100)
    for (let id = 2; id <= 250; id++) receive(event(id))

    expect(screen.getByRole('button', { name: '200+ new events' })).toBeTruthy()
  })

  it('goes on when someone scrolls back to the top', () => {
    show(event(1))
    scrollTo(100)
    receive(event(2), event(3))
    expect(lines()).toHaveLength(1)

    scrollTo(0)
    expect(lines()).toHaveLength(3)
  })

  it('selects the agent of an event, with a click or the arrow keys', () => {
    show(event(3), event(2, { agent_key: 'b' }), event(1))
    const current = () =>
      screen
        .getAllByRole('listitem')
        .map((line) => line.getAttribute('aria-current') === 'true')

    fireEvent.click(screen.getAllByRole('listitem')[0])
    expect(useSelection.getState().selected).toBe('a')
    expect(current()).toEqual([true, false, true])

    screen.getAllByRole('button')[0].focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement!.textContent).toBe('B')
    expect(useSelection.getState().selected).toBe('b')
    expect(screen.getAllByRole('button').map((b) => b.tabIndex)).toEqual([
      -1, 0, -1,
    ])
  })
})
