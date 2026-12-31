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
  NOTHING_SELECTED,
  selectAgent,
  useSelection,
} from '../agents/selection.ts'
import type { Agent, StoredEvent } from '../api/types.ts'
import {
  applySnapshot,
  applyUpdate,
  connectionLost,
  EMPTY,
  useLive,
} from '../live/store.ts'
import { useDemo } from '../demo/demo.ts'
import { NO_TELEMETRY, useTelemetry } from '../telemetry/store.ts'
import { agent } from '../test/agent.ts'
import { event } from '../test/event.ts'
import { telemetry } from '../test/telemetry.ts'
import { fakeWindow } from '../test/window.ts'
import { AgentProfile } from './AgentProfile.tsx'

/** Stands in for the server. Each test says what it answers. */
const server = vi.fn<(path: string, options: RequestInit) => unknown>()

const requests = () =>
  server.mock.calls.map(([path, { method = 'GET', body }]) =>
    [method, path, body].filter(Boolean).join(' '),
  )

/** Draws the profile and waits for the first answer of the server. */
async function show(key: string, agents: Agent[], events: StoredEvent[] = []) {
  applySnapshot({ agents, events })
  selectAgent(key)
  render(<AgentProfile />)
  await settle()
}

const settle = () => act(async () => {})

const facts = () =>
  Object.fromEntries(
    screen
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextSibling!.textContent]),
  )
const title = () => screen.getByRole('heading', { level: 3 }).textContent
const connections = () =>
  within(screen.getByRole('list', { name: 'Connections' }))
    .getAllByRole('listitem')
    .map(
      (item) =>
        item.firstElementChild?.getAttribute('aria-label') ?? item.textContent,
    )
const latest = () =>
  within(screen.getByText('Latest events').parentElement!)
    .queryAllByRole('listitem')
    .map((item) => item.lastElementChild!.textContent)

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-28T10:03:00Z') })
  fakeWindow()
  server.mockReset().mockReturnValue({ events: [], next_before: null })
  vi.stubGlobal('fetch', async (path: string, options: RequestInit) =>
    Response.json(server(path, options)),
  )
  useLive.setState(EMPTY, true)
  useSelection.setState(NOTHING_SELECTED)
  useDemo.setState({ isDemo: false })
  useTelemetry.setState(NO_TELEMETRY, true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('AgentProfile', () => {
  it('asks for a selection first', () => {
    applySnapshot({ agents: [agent('a')], events: [] })
    render(<AgentProfile />)
    expect(screen.getByText(/select an agent/i)).toBeTruthy()
  })

  it('shows how busy the agent is', async () => {
    await show('a', [agent('a'), agent('b')])
    expect(facts()).toMatchObject({
      'Load, 15 min': '–',
      'Events per minute': '–',
      'Typical tool time, 15 min': '–',
    })

    const a = {
      key: 'a',
      events_per_minute: 12,
      tool_time_ms: 2300,
      load_percent: 60,
    }
    act(() =>
      useTelemetry.setState({ telemetry: telemetry({}, [a]), agents: { a } }),
    )
    expect(facts()).toMatchObject({
      'Load, 15 min': '60%',
      'Events per minute': '12',
      'Typical tool time, 15 min': '2.3 s',
    })

    // The server leaves out agents that were quiet.
    act(() => selectAgent('b'))
    await settle()
    expect(facts()).toMatchObject({
      'Load, 15 min': '0%',
      'Events per minute': '0',
      'Typical tool time, 15 min': '–',
    })
  })

  it('shows who the agent is and what it does', async () => {
    await show('a', [
      agent('a', {
        state: 'waiting',
        waiting_tool: 'Bash',
        role: 'reviewer',
        squad: 'web',
        parent_key: 'b',
      }),
      agent('b'),
    ])

    expect(title()).toBe('A')
    expect(screen.getByText('Wants to use Bash')).toBeTruthy()
    expect(facts()).toMatchObject({
      'Status for': '3 min',
      'Last heard': '3 min ago',
      Squad: 'web',
      Role: 'reviewer',
      'Works for': 'B',
      'Sub-agents': 'None',
      'Reported by': 'test',
    })
  })

  describe('connections', () => {
    it('shows whom it works for and who works for it, offline ones last', async () => {
      await show('a', [
        agent('a', { parent_key: 'boss' }),
        agent('closed', { parent_key: 'a', state: 'offline' }),
        agent('busy', { parent_key: 'a' }),
        agent('stranger'),
        agent('boss'),
      ])
      expect(connections()).toEqual([
        'BOSS, this agent works for it, Active',
        'BUSY, sub-agent, Active',
        'CLOSED, sub-agent, Offline',
      ])
      expect(facts()['Sub-agents']).toBe('2')
    })

    it('has nothing to draw for an agent on its own', async () => {
      await show('a', [agent('a', { parent_key: 'a' }), agent('b')])
      expect(screen.queryByRole('list', { name: 'Connections' })).toBeNull()
    })

    it.each([
      [5, 5, null],
      [6, 4, 'and 2 more'],
    ])('with %i sub-agents shows %i', async (count, shown, more) => {
      const subAgents = Array.from({ length: count }, (_, i) =>
        agent(`s${i}`, { parent_key: 'a' }),
      )
      await show('a', [agent('a'), ...subAgents])

      const names = connections()
      expect(names.filter((name) => name!.includes('sub-agent'))).toHaveLength(
        shown,
      )
      expect(names.at(-1)).toBe(more ?? 'S4, sub-agent, Active')
    })

    it('leads to the other agent', async () => {
      await show('a', [agent('a'), agent('b', { parent_key: 'a' })])
      const button = screen.getByRole('button', { name: /^B, / })
      button.focus()
      fireEvent.click(button)
      await settle()

      expect(title()).toBe('B')
      expect(document.activeElement!.contains(screen.getByText('B'))).toBe(true)
    })
  })

  describe('latest events', () => {
    const page = (...events: StoredEvent[]) => ({ events, next_before: null })

    it('adds what happens live to what the server remembers', async () => {
      server.mockReturnValue(
        page(event(5, { type: 'task.completed' }), event(3)),
      )
      await show(
        'a',
        [agent('a')],
        [event(5, { type: 'task.completed' }), event(4, { agent_key: 'b' })],
      )
      expect(requests()).toEqual(['GET /api/v1/events?agent=a&limit=20'])
      expect(latest()).toEqual(['Task completed', 'Task started'])

      act(() =>
        applyUpdate({
          agents: [],
          events: [event(7, { agent_key: 'b' }), event(6)],
        }),
      )
      expect(latest()).toEqual([
        'Task started',
        'Task completed',
        'Task started',
      ])
    })

    it('keeps an event that the page has forgotten since', async () => {
      await show('a', [agent('a')], [event(1)])
      for (let id = 2; id <= 250; id++) {
        act(() =>
          applyUpdate({ agents: [], events: [event(id, { agent_key: 'b' })] }),
        )
      }
      expect(latest()).toEqual(['Task started'])
    })

    it('never shows the events of the agent that was selected before', async () => {
      server.mockImplementation((path) =>
        path.includes('agent=a')
          ? page(event(1))
          : page(event(2, { agent_key: 'b', type: 'task.failed' })),
      )
      await show('a', [agent('a'), agent('b')])
      act(() => selectAgent('b'))
      expect(latest()).toEqual([])

      await settle()
      expect(latest()).toEqual(['Task failed'])
    })

    it('asks again after the connection was lost', async () => {
      await show('a', [agent('a')], [event(1)])
      act(connectionLost)
      expect(latest()).toEqual(['Task started'])

      server.mockReturnValue(page(event(2, { type: 'task.failed' }), event(1)))
      act(() => applySnapshot({ agents: [agent('a')], events: [] }))
      await settle()
      expect(latest()).toEqual(['Task failed', 'Task started'])
    })

    it('says so when the server does not answer', async () => {
      server.mockImplementation(() => {
        throw new TypeError('Failed to fetch')
      })
      await show('a', [agent('a')], [event(1)])
      expect(screen.getByText(/could not be loaded/i)).toBeTruthy()
      expect(latest()).toEqual(['Task started'])
    })
  })

  describe('renaming', () => {
    const press = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }))
    const input = () => screen.getByRole<HTMLInputElement>('textbox')
    const type = (value: string) =>
      fireEvent.change(input(), { target: { value } })

    it('is not offered in a demo', async () => {
      useDemo.setState({ isDemo: true })
      await show('a', [agent('a', { state: 'offline' })])

      expect(title()).toBe('A')
      expect(screen.queryByRole('button', { name: 'Rename' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
    })

    it('sends the new name and shows it', async () => {
      await show('tool:a/1', [agent('tool:a/1', { name: 'HERON' })])
      server.mockReset().mockImplementation((_, { body }) =>
        agent('tool:a/1', {
          renamed: true,
          name: JSON.parse(body as string).name,
        }),
      )

      press('Rename')
      expect(input().value).toBe('HERON')
      type('  Docs writer ')
      press('Save')
      await settle()

      expect(requests()).toEqual([
        'PUT /api/v1/agents/tool%3Aa%2F1/name {"name":"Docs writer"}',
      ])
      expect(title()).toBe('Docs writer')
      expect(document.activeElement!.textContent).toBe('Rename')
    })

    it('goes back to the original name', async () => {
      await show('a', [agent('a', { name: 'Docs', renamed: true })])
      server.mockReset().mockReturnValue(agent('a'))

      press('Rename')
      press('Use original name')
      await settle()

      expect(requests()).toEqual(['DELETE /api/v1/agents/a/name'])
      expect(title()).toBe('A')
    })

    it('asks nothing of the server without a new name', async () => {
      await show('a', [agent('a')])
      server.mockClear()

      press('Rename')
      expect(screen.queryByRole('button', { name: /original/ })).toBeNull()
      type('   ')
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
          .disabled,
      ).toBe(true)
      type('A ')
      press('Save')
      expect(title()).toBe('A')

      press('Rename')
      type('B')
      fireEvent.keyDown(input(), { key: 'Escape' })
      expect(title()).toBe('A')
      expect(server).not.toHaveBeenCalled()
    })

    it('keeps what was typed when it fails', async () => {
      await show('a', [agent('a')])
      server.mockImplementation(() => {
        throw new TypeError('Failed to fetch')
      })
      press('Rename')
      type('Docs')
      press('Save')
      await settle()

      expect(screen.getByRole('alert').textContent).toMatch(/not changed/i)
      expect(input().value).toBe('Docs')
    })

    it('forgets the form when another agent is selected', async () => {
      await show('a', [agent('a'), agent('b')])
      press('Rename')
      type('Docs')
      act(() => selectAgent('b'))
      await settle()

      expect(title()).toBe('B')
      expect(screen.queryByRole('textbox')).toBeNull()
    })
  })

  describe('deleting', () => {
    const button = (name: string) => screen.queryByRole('button', { name })
    const press = (name: string) => fireEvent.click(button(name)!)
    const question = () => screen.getByRole('group', { name: /^Delete/ })
    const offline = (key: string, parent_key: string | null = null) =>
      agent(key, { state: 'offline', parent_key })

    it('is only offered when nobody is left who could report', async () => {
      await show('a', [
        offline('a'),
        offline('b', 'a'),
        agent('c', { parent_key: 'b' }),
      ])
      expect(button('Delete')).toBeNull()

      act(() => applyUpdate({ agents: [offline('c', 'b')], events: [] }))
      expect(button('Delete')).not.toBeNull()

      press('Delete')
      act(() => applyUpdate({ agents: [agent('a')], events: [] }))
      expect(button('Delete for good')).toBeNull()
      expect(document.activeElement!.textContent).toBe('Rename')
    })

    it('asks first, and says what goes with it', async () => {
      await show('a', [offline('a'), offline('b', 'a'), offline('c', 'b')])
      server.mockClear()

      press('Delete')
      expect(question().textContent).toMatch(
        /^Delete A\?Its 2 sub-agents .* cannot be undone/,
      )
      expect(document.activeElement!.textContent).toBe('Cancel')

      press('Cancel')
      expect(document.activeElement!.textContent).toBe('Delete')
      press('Delete')
      fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
      expect(title()).toBe('A')
      expect(server).not.toHaveBeenCalled()
    })

    it('removes the agent, its sub-agents and their events', async () => {
      await show(
        'tool:a/1',
        [offline('tool:a/1'), offline('b', 'tool:a/1'), agent('c')],
        [
          event(3, { agent_key: 'c' }),
          event(2, { agent_key: 'b' }),
          event(1, { agent_key: 'tool:a/1' }),
        ],
      )
      server.mockReset().mockReturnValue(null)

      press('Delete')
      press('Delete for good')
      await settle()

      expect(requests()).toEqual(['DELETE /api/v1/agents/tool%3Aa%2F1'])
      expect(Object.keys(useLive.getState().agents)).toEqual(['c'])
      expect(useLive.getState().events.map(({ id }) => id)).toEqual([3])
      expect(useSelection.getState()).toEqual(NOTHING_SELECTED)
      expect(screen.getByText(/Select an agent/)).toBeTruthy()
    })

    it('keeps everything when it fails', async () => {
      await show('a', [offline('a')])
      server.mockImplementation(() => {
        throw new TypeError('Failed to fetch')
      })
      press('Delete')
      press('Delete for good')
      await settle()

      expect(screen.getByRole('alert').textContent).toMatch(/nothing was/i)
      expect(Object.keys(useLive.getState().agents)).toEqual(['a'])
    })
  })
})
