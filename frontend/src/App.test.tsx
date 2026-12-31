import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LiveMessage } from './api/types.ts'
import App from './App.tsx'
import { useDemo } from './demo/demo.ts'
import { EMPTY, useLive } from './live/store.ts'
import { PRODUCT_NAME } from './product.ts'
import { agent } from './test/agent.ts'
import { event } from './test/event.ts'
import { telemetry } from './test/telemetry.ts'
import { fakeWindow } from './test/window.ts'

/** Stands in for the browser's connection to the server, which the tests do not have. */
class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2
  static opened: FakeEventSource[] = []
  static get current() {
    return FakeEventSource.opened.at(-1)!
  }

  readyState = 1
  readonly url: string

  constructor(url: string) {
    super()
    this.url = url
    FakeEventSource.opened.push(this)
  }

  close() {
    this.readyState = FakeEventSource.CLOSED
  }

  send(name: 'snapshot' | 'update', message: Partial<LiveMessage>) {
    const data = JSON.stringify({ agents: [], events: [], ...message })
    act(() => {
      this.dispatchEvent(new MessageEvent(name, { data }))
    })
  }

  fail(readyState: number) {
    this.readyState = readyState
    act(() => {
      this.dispatchEvent(new Event('error'))
    })
  }
}

/** Answers what the page asks for besides the live stream. */
function serverThatIs(about: { demo: boolean }) {
  return async (path: string) =>
    Response.json(path === '/api/v1/about' ? about : telemetry())
}

function rows() {
  return screen
    .getAllByRole('row')
    .map((row) => row.textContent)
    .filter((text) => /[●◇▲]/.test(text))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', FakeEventSource)
  vi.stubGlobal('fetch', serverThatIs({ demo: false }))
  fakeWindow()
  FakeEventSource.opened = []
  useLive.setState(EMPTY, true)
  useDemo.setState({ isDemo: false })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('App', () => {
  it('shows the product name and that it is connecting', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      PRODUCT_NAME,
    )
    expect(screen.getByRole('status').textContent).toMatch(/connecting/i)
  })

  it('says that the agents are made up, but only in a demo', async () => {
    render(<App />)
    FakeEventSource.current.send('snapshot', {})
    await act(async () => {})
    expect(screen.queryByText(/made up/)).toBeNull()

    // The server comes back as a demo.
    vi.stubGlobal('fetch', serverThatIs({ demo: true }))
    FakeEventSource.current.fail(0)
    FakeEventSource.current.send('snapshot', {})
    await act(async () => {})
    expect(screen.getByText(/made up/)).toBeTruthy()
  })

  it('says so when there are no agents yet', () => {
    render(<App />)
    FakeEventSource.current.send('snapshot', {})

    expect(screen.getByText(/no agent has reported/i)).toBeTruthy()
  })

  it('shows the snapshot, then changes only what an update brings', () => {
    render(<App />)
    FakeEventSource.current.send('snapshot', {
      agents: [agent('a'), agent('b', { state: 'idle' })],
    })
    expect(screen.getByRole('status').textContent).toBe('Live')
    expect(rows()[0]).toContain('A● Active')
    expect(rows()[1]).toContain('B◇ Idle')

    FakeEventSource.current.send('update', {
      agents: [agent('b', { state: 'waiting' }), agent('c')],
    })
    expect(rows()[0]).toContain('A● Active')
    expect(rows()[1]).toContain('B▲ Waiting')
    expect(rows()[2]).toContain('C● Active')
  })

  it('counts the agents by what they are doing', () => {
    render(<App />)
    const counts = () =>
      [...screen.getByLabelText('Agents', { selector: 'dl' }).children].map(
        (count) => count.textContent,
      )
    expect(counts()).toEqual([
      'connected0',
      'active0',
      'attention0',
      'offline0',
    ])

    FakeEventSource.current.send('snapshot', {
      agents: [
        agent('a'),
        agent('b', { state: 'idle' }),
        agent('c', { state: 'waiting' }),
        agent('d', { state: 'fault' }),
        agent('e', { state: 'lost_signal' }),
        agent('f', { state: 'offline' }),
      ],
    })
    expect(counts()).toEqual([
      'connected5',
      'active1',
      'attention3',
      'offline1',
    ])
  })

  it('keeps the old data while the connection is lost, then starts over', () => {
    render(<App />)
    FakeEventSource.current.send('snapshot', {
      agents: [agent('a'), agent('b')],
    })

    FakeEventSource.current.fail(0)
    expect(screen.getByRole('status').textContent).toMatch(/lost/i)
    expect(rows()).toHaveLength(2)

    FakeEventSource.current.send('snapshot', { agents: [agent('b')] })
    expect(screen.getByRole('status').textContent).toBe('Live')
    expect(rows()).toHaveLength(1)
  })

  it('connects again when the browser has given up', () => {
    render(<App />)
    FakeEventSource.current.fail(FakeEventSource.CLOSED)
    expect(FakeEventSource.opened).toHaveLength(1)

    vi.advanceTimersByTime(3000)
    expect(FakeEventSource.opened).toHaveLength(2)
  })

  it('closes the connection when it goes away', () => {
    const { unmount } = render(<App />)
    FakeEventSource.current.fail(FakeEventSource.CLOSED)
    unmount()

    vi.advanceTimersByTime(60_000)
    expect(FakeEventSource.opened).toHaveLength(1)
    expect(FakeEventSource.current.readyState).toBe(FakeEventSource.CLOSED)
  })

  it('keeps the newest events first, and not more than 200', () => {
    render(<App />)
    FakeEventSource.current.send('snapshot', { events: [event(2), event(1)] })
    for (let id = 3; id <= 250; id++) {
      FakeEventSource.current.send('update', { events: [event(id)] })
    }

    const ids = useLive.getState().events.map(({ id }) => id)
    expect(ids).toHaveLength(200)
    expect(ids[0]).toBe(250)
    expect(ids.at(-1)).toBe(51)
  })
})
