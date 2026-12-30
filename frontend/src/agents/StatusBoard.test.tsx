import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Agent } from '../api/types.ts'
import { applySnapshot, applyUpdate, EMPTY, useLive } from '../live/store.ts'
import { NO_TELEMETRY, useTelemetry } from '../telemetry/store.ts'
import { agent } from '../test/agent.ts'
import { telemetry } from '../test/telemetry.ts'
import { fakeWindow } from '../test/window.ts'
import { NOTHING_SELECTED, selectAgent, useSelection } from './selection.ts'
import { StatusBoard } from './StatusBoard.tsx'

function show(...agents: Agent[]) {
  applySnapshot({ agents, events: [] })
  render(<StatusBoard />)
}

const line = (name: string) =>
  screen.getByRole('button', { name }).closest('[role=row]')!
const names = () =>
  screen.getAllByRole('button').map((button) => button.textContent)
const selected = () => useSelection.getState().selected

/** Presses a key where the focus is, and says which agent has the focus afterwards. */
function press(key: string) {
  fireEvent.keyDown(document.activeElement!, { key })
  return document.activeElement!.textContent
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-28T10:03:00Z') })
  fakeWindow()
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  useTelemetry.setState(NO_TELEMETRY, true)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('StatusBoard', () => {
  it('says what each agent does and for how long', () => {
    show(
      agent('a', { role: 'reviewer', last_event_at: '2026-12-28T10:02:50Z' }),
    )
    expect(line('A').textContent).toBe(
      'Areviewer● Active3 min–––Task startedheard 10 s ago',
    )

    act(() => vi.advanceTimersByTime(5000))
    expect(line('A').textContent).toContain('heard 15 s ago')
  })

  it('shows how busy each agent is', () => {
    show(agent('a'), agent('b'))
    const a = {
      key: 'a',
      events_per_minute: 12,
      tool_time_ms: 2300,
      load_percent: 60,
    }
    act(() =>
      useTelemetry.setState({ telemetry: telemetry({}, [a]), agents: { a } }),
    )

    expect(line('A').textContent).toContain('60%122.3 s')
    // The server leaves out agents that were quiet.
    expect(line('B').textContent).toContain('0%0–')
  })

  it('names the tool that an agent waits for', () => {
    show(
      agent('a', {
        state: 'waiting',
        last_event_type: 'input.required',
        waiting_tool: 'Bash',
      }),
      agent('b', { state: 'waiting', last_event_type: 'input.required' }),
    )
    expect(line('A').textContent).toContain('Wants to use Bash')
    expect(line('B').textContent).toContain('Needs an answer')
  })

  it('shows an event it does not know as it is', () => {
    show(agent('a', { last_event_type: 'agent.promoted' }))
    expect(line('A').textContent).toContain('agent.promoted')
  })

  it('says for whom a sub-agent works', () => {
    show(agent('a'), agent('b', { parent_key: 'a' }))
    expect(screen.getByRole('button', { name: 'B, works for A' })).toBeTruthy()
  })

  it('sums up each squad', () => {
    show(
      agent('a', { squad: 'web', state: 'fault' }),
      agent('b', { squad: 'web' }),
      agent('c'),
    )
    expect(screen.getByText('web').parentElement!.textContent).toBe(
      'web1 needs attention2 agents',
    )
    expect(screen.getByText('No squad').parentElement!.textContent).toBe(
      'No squad1 agent',
    )
  })

  it('selects an agent with a click', () => {
    show(agent('a'), agent('b'))
    expect(line('B').getAttribute('aria-current')).toBeNull()

    fireEvent.click(line('B'))
    expect(selected()).toBe('b')
    expect(line('B').getAttribute('aria-current')).toBe('true')
    expect(line('A').getAttribute('aria-current')).toBeNull()
  })

  it('moves the selection with the keyboard, past the names of squads', () => {
    show(
      agent('a', { squad: 'app' }),
      agent('b', { squad: 'web' }),
      agent('c', { squad: 'web' }),
    )
    const tabStops = () =>
      screen
        .getAllByRole('button')
        .filter((button) => button.tabIndex === 0)
        .map((button) => button.textContent)
    expect(tabStops()).toEqual(['A'])

    screen.getByRole('button', { name: 'A' }).focus()
    expect(press('ArrowDown')).toBe('B')
    expect(selected()).toBe('b')
    expect(tabStops()).toEqual(['B'])
    expect(press('End')).toBe('C')
    expect(press('ArrowDown')).toBe('C')
    expect(press('ArrowUp')).toBe('B')
    expect(press('Home')).toBe('A')
    expect(press('ArrowUp')).toBe('A')
  })

  it('draws only a few of many agents, but always the selected one', () => {
    const many = Array.from({ length: 1000 }, (_, i) => agent(`a${i}`))
    show(...many)
    expect(names().length).toBeLessThan(50)
    expect(screen.getByRole('table').getAttribute('aria-rowcount')).toBe('1002')

    screen.getByRole('button', { name: 'A0' }).focus()
    expect(press('End')).toBe('A999')
    expect(line('A999').getAttribute('aria-rowindex')).toBe('1002')
    expect(names().length).toBeLessThan(50)

    act(() => applyUpdate({ agents: [agent('new')], events: [] }))
    expect(document.activeElement!.textContent).toBe('A999')
  })

  it('folds finished sub-agents away and unfolds them with a click', () => {
    const finished = {
      state: 'offline',
      state_since: '2026-12-28T09:30:00Z',
      last_event_type: 'agent.stopped',
      parent_key: 'a',
    } as const
    show(agent('a'), agent('b', finished), agent('c', finished))
    const fold = () =>
      screen.getByRole('button', { name: '2 finished, worked for A' })
    expect(names()).toEqual(['A', '▸2 finished'])
    expect(fold().getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(fold())
    expect(names()).toEqual(['A', '▾2 finished', 'B', 'C'])
    expect(fold().getAttribute('aria-expanded')).toBe('true')
    expect(selected()).toBeNull()

    fireEvent.click(fold())
    expect(names()).toEqual(['A', '▸2 finished'])
  })

  it('folds a sub-agent away while the page is open', () => {
    show(
      agent('a'),
      agent('b', {
        state: 'offline',
        state_since: '2026-12-28T10:02:00Z',
        last_event_type: 'agent.stopped',
        parent_key: 'a',
      }),
    )
    act(() => vi.advanceTimersByTime(4 * 60_000))
    expect(names()).toEqual(['A', 'B'])
    act(() => vi.advanceTimersByTime(11_000))
    expect(names()).toEqual(['A', '▸1 finished'])
  })

  it('reaches the folded agents with the keyboard', () => {
    const closed = {
      state: 'offline',
      state_since: '2026-12-28T08:00:00Z',
    } as const
    show(agent('a'), agent('b', closed))
    screen.getByRole('button', { name: 'A' }).focus()

    expect(press('ArrowDown')).toBe('▸1 earlier session')
    const fold = document.activeElement as HTMLElement
    expect(fold.tabIndex).toBe(0)
    // Enter on a button is a click.
    fireEvent.click(fold)
    expect(document.activeElement!.textContent).toBe('▾1 earlier session')
    expect(press('ArrowDown')).toBe('B')
    expect(selected()).toBe('b')
    expect(press('ArrowUp')).toBe('▾1 earlier session')
    expect(press('ArrowUp')).toBe('A')
    expect(selected()).toBe('a')
  })

  it('scrolls to an agent that was selected in another panel', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(9000)
    show(...Array.from({ length: 1000 }, (_, i) => agent(`a${i}`)))
    const scroller = screen.getByRole('table').parentElement!

    act(() => selectAgent('a999'))
    expect(line('A999').getAttribute('aria-current')).toBe('true')
    expect(scroller.scrollTop).toBe(9000)

    // With the keyboard on the board, the browser keeps the line in sight by itself.
    scroller.scrollTop = 0
    fireEvent.click(line('A0'))
    expect(scroller.scrollTop).toBe(0)
  })

  it('draws the lines around the place it is scrolled to', () => {
    show(...Array.from({ length: 1000 }, (_, i) => agent(`a${i}`)))
    const scroller = screen.getByRole('table').parentElement!
    // The squad has the first line, so agent 499 has line 500. A line is 44 pixels high.
    scroller.scrollTop = 500 * 44
    fireEvent.scroll(scroller)

    expect(names()).toContain('A499')
    expect(names()).not.toContain('A100')
  })
})
