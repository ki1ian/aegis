import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTHING_SELECTED, useSelection } from '../../agents/selection.ts'
import type { StoredEvent } from '../../api/types.ts'
import { applySnapshot, EMPTY, useLive } from '../../live/store.ts'
import { agent } from '../../test/agent.ts'
import { event } from '../../test/event.ts'
import { fakeWindow } from '../../test/window.ts'
import { EventLog } from './EventLog.tsx'
import { LOG_CLOSED, openEventLog, useOpenLog } from './open.ts'

const NOW = new Date('2026-12-28T12:00:00Z')

type Answer = { events: StoredEvent[]; next_before: number | null }

/** What the page asked the server, and a way to answer each question when the test wants to. */
let asked: {
  query: URLSearchParams
  signal: AbortSignal
  answer: (answer: Answer | 'error') => Promise<void>
}[]

function fakeFetch(url: string, { signal }: { signal: AbortSignal }) {
  return new Promise<Response>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason as Error))
    asked.push({
      query: new URL(url, 'http://localhost').searchParams,
      signal,
      answer: (answer) =>
        act(async () => {
          resolve(
            answer === 'error'
              ? new Response(null, { status: 500 })
              : Response.json(answer),
          )
          await vi.advanceTimersByTimeAsync(0)
        }),
    })
  })
}

const wait = () => act(() => vi.advanceTimersByTimeAsync(300))
const last = () => asked.at(-1)!
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const status = () => screen.getByRole('status').textContent
const names = () =>
  within(screen.getByRole('list'))
    .queryAllByRole('button')
    .map((button) => button.textContent)

async function open(text?: string) {
  render(<EventLog />)
  act(() => openEventLog(text))
  await wait()
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  asked = []
  vi.stubGlobal('fetch', fakeFetch)
  fakeWindow()
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  useOpenLog.setState(LOG_CLOSED)
  applySnapshot({ agents: [agent('a'), agent('b')], events: [] })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('EventLog', () => {
  it('shows the newest events, without signs of life', async () => {
    await open()
    expect(status()).toBe('Searching…')
    expect(last().query.getAll('type')).toContain('task.failed')
    expect(last().query.getAll('type')).not.toContain('agent.heartbeat')
    expect(last().query.has('from')).toBe(false)

    await last().answer({
      events: [event(2, { agent_key: 'b' }), event(1)],
      next_before: null,
    })
    expect(names()).toEqual(['B', 'A'])
    expect(status()).toBe('2 events fit, newest first.')
  })

  it('starts with the text that someone already typed', async () => {
    await open('error')
    expect(last().query.get('text')).toBe('error')
  })

  it('searches once someone stops typing', async () => {
    await open()
    for (const text of ['d', 'do', 'docs ']) choose('Search for', text)
    await wait()

    expect(asked).toHaveLength(2)
    expect(last().query.get('text')).toBe('docs')
  })

  it('forgets a search when the next one starts', async () => {
    await open()
    choose('Search for', 'docs')
    await wait()

    expect(asked[0].signal.aborted).toBe(true)
    await last().answer({ events: [event(1)], next_before: null })
    expect(status()).toBe('1 event fits.')
  })

  it('filters by kind and time', async () => {
    await open()
    choose('Kind', 'trouble')
    choose('Time', 'hour')
    await wait()

    expect(last().query.getAll('type')).toEqual([
      'task.failed',
      'system.signal_lost',
    ])
    expect(last().query.get('from')).toMatch(/^2026-12-28T11:00:00/)
    expect(last().query.has('to')).toBe(false)
  })

  it('filters between two times in the time zone of the browser', async () => {
    await open()
    expect(screen.queryByLabelText('From')).toBeNull()
    choose('Time', 'between')
    choose('From', '2026-12-24T09:00')
    choose('To', '2026-12-24T17:30')
    await wait()

    const utc = (local: string) => new Date(local).toISOString()
    expect(last().query.get('from')).toBe(utc('2026-12-24T09:00'))
    expect(last().query.get('to')).toBe(utc('2026-12-24T17:30'))
  })

  it('loads older events of the same search', async () => {
    await open()
    choose('Time', 'hour')
    await wait()
    await last().answer({ events: [event(10), event(9)], next_before: 9 })
    expect(status()).toBe('Showing the newest 2 events that fit.')

    vi.setSystemTime(new Date('2026-12-28T12:10:00Z'))
    fireEvent.click(screen.getByRole('button', { name: /older/ }))
    expect(last().query.get('before')).toBe('9')
    // Ten minutes later, it is still the same hour.
    expect(last().query.get('from')).toMatch(/^2026-12-28T11:00:00/)

    await last().answer({
      events: [event(4, { agent_key: 'b' })],
      next_before: null,
    })
    expect(names()).toEqual(['A', 'A', 'B'])
    expect(screen.queryByRole('button', { name: /older/ })).toBeNull()
  })

  it('says when nothing fits, and when the search failed', async () => {
    await open('nobody')
    await last().answer({ events: [], next_before: null })
    expect(status()).toBe('No event fits.')

    choose('Search for', 'docs')
    await wait()
    await last().answer('error')
    expect(status()).toMatch(/could not be read/)

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await wait()
    await last().answer({ events: [event(1)], next_before: null })
    expect(names()).toEqual(['A'])
  })

  it('opens the profile of the agent and closes', async () => {
    await open()
    await last().answer({
      events: [event(1, { agent_key: 'b' })],
      next_before: null,
    })
    fireEvent.click(screen.getByRole('button', { name: 'B' }))

    expect(useSelection.getState().selected).toBe('b')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes with its button and with a click next to it', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    act(() => openEventLog())
    fireEvent.click(screen.getByRole('heading', { name: 'Event log' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
