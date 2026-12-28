import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Telemetry } from '../api/types.ts'
import { applySnapshot, connectionLost, EMPTY, useLive } from '../live/store.ts'
import { telemetry } from '../test/telemetry.ts'
import { NO_TELEMETRY, useTelemetry, useTelemetryUpdates } from './store.ts'
import { TelemetryPanel } from './TelemetryPanel.tsx'

const server = vi.fn<(path: string) => Promise<Response>>()
const answer = (numbers: Telemetry) =>
  server.mockImplementation(() => Promise.resolve(Response.json(numbers)))
const refuse = () => server.mockRejectedValue(new TypeError('No answer'))

function Page() {
  useTelemetryUpdates()
  return <TelemetryPanel />
}

/** Lets time pass, and the answers that are due arrive. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const connect = () => act(() => applySnapshot({ agents: [], events: [] }))
const readout = (name: string) =>
  screen.getByText(name).nextSibling!.textContent

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', server)
  useLive.setState(EMPTY, true)
  useTelemetry.setState(NO_TELEMETRY, true)
})

afterEach(() => {
  cleanup()
  server.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('TelemetryPanel', () => {
  it('shows the numbers of all agents together', async () => {
    answer(
      telemetry({
        events_per_minute: 1200,
        tool_time_ms: 2340,
        tool_errors: 3,
      }),
    )
    render(<Page />)
    connect()
    await wait(0)

    expect(server.mock.calls[0][0]).toBe('/api/v1/telemetry')
    expect(readout('Events per minute, all agents')).toBe('1,200')
    expect(readout('Tool time, 15 min')).toBe('2.3 s')
    expect(readout('Tool errors, 15 min')).toBe('3')
  })

  it('asks again every 5 seconds', async () => {
    answer(telemetry({ tool_errors: 1 }))
    render(<Page />)
    connect()
    await wait(0)

    answer(telemetry({ tool_errors: 2 }))
    await wait(4999)
    expect(readout('Tool errors, 15 min')).toBe('1')
    await wait(1)
    expect(readout('Tool errors, 15 min')).toBe('2')
  })

  it('only asks while connected, and keeps the last numbers', async () => {
    answer(telemetry({ tool_errors: 1 }))
    render(<Page />)
    await wait(20_000)
    expect(server).not.toHaveBeenCalled()

    connect()
    await wait(0)
    act(connectionLost)
    await wait(20_000)
    expect(server).toHaveBeenCalledTimes(1)
    expect(readout('Tool errors, 15 min')).toBe('1')
  })

  it('waits for a slow answer before it asks again', async () => {
    server.mockReturnValue(new Promise(() => {}))
    render(<Page />)
    connect()
    await wait(20_000)

    expect(server).toHaveBeenCalledTimes(1)
  })

  it('says when the numbers cannot be loaded, and tries again', async () => {
    refuse()
    render(<Page />)
    connect()
    await wait(0)
    expect(screen.getByRole('status').textContent).toBe(
      'The numbers could not be loaded. Trying again.',
    )

    answer(telemetry({ tool_errors: 1 }))
    await wait(5000)
    expect(screen.queryByRole('status')).toBeNull()

    refuse()
    await wait(5000)
    expect(screen.getByRole('status').textContent).toBe(
      'New numbers could not be loaded. Trying again.',
    )
    expect(readout('Tool errors, 15 min')).toBe('1')
  })

  describe('the chart', () => {
    const minutes = [40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 12]

    beforeEach(async () => {
      answer(telemetry({ events_by_minute: minutes }))
      render(<Page />)
      connect()
      await wait(0)
    })

    it('is also there as a table, newest first', () => {
      const rows = within(screen.getByRole('table'))
        .getAllByRole('row')
        .map((row) => row.textContent)

      expect(rows).toHaveLength(16)
      expect(rows.slice(1, 3)).toEqual(['Last minute12', '2 to 1 min ago7'])
      expect(rows.at(-1)).toBe('15 to 14 min ago40')
    })

    it('tells the number of the minute under the pointer', () => {
      const plot = screen.getByTestId('plot')
      plot.getBoundingClientRect = () => new DOMRect(100, 0, 300, 100)

      fireEvent.pointerMove(plot, { clientX: 375 })
      expect(plot.textContent).toBe('7 2 to 1 min ago')
      fireEvent.pointerMove(plot, { clientX: 100 })
      expect(plot.textContent).toBe('40 15 to 14 min ago')
      fireEvent.pointerMove(plot, { clientX: 400 })
      expect(plot.textContent).toBe('12 Last minute')

      fireEvent.pointerLeave(plot)
      expect(plot.textContent).toBe('')
    })
  })
})
