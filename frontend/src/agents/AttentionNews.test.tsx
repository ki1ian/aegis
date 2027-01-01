import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applySnapshot,
  applyUpdate,
  connectionLost,
  EMPTY,
  useLive,
} from '../live/store.ts'
import { agent } from '../test/agent.ts'
import { AttentionNews } from './AttentionNews.tsx'

const news = () => screen.getByRole('log').textContent
const waiting = (key: string) =>
  agent(key, { state: 'waiting', waiting_tool: 'Bash' })

beforeEach(() => {
  useLive.setState(EMPTY, true)
  render(<AttentionNews />)
  act(() => applySnapshot({ agents: [waiting('a'), agent('b')], events: [] }))
})

afterEach(cleanup)

describe('AttentionNews', () => {
  it('says nothing about what was already there', () => {
    expect(news()).toBe('')

    act(connectionLost)
    act(() => applySnapshot({ agents: [waiting('b')], events: [] }))
    expect(news()).toBe('')
  })

  it('names an agent once when it starts to need a person', () => {
    act(() => applyUpdate({ agents: [waiting('b')], events: [] }))
    expect(news()).toBe('B: Wants to use Bash.')

    const before = screen.getByText('B: Wants to use Bash.')
    act(() => applyUpdate({ agents: [waiting('b')], events: [] }))
    expect(screen.getByText('B: Wants to use Bash.')).toBe(before)
  })

  it('only counts them when many come at once', () => {
    const agents = ['c', 'd', 'e', 'f'].map(waiting)
    act(() => applyUpdate({ agents, events: [] }))
    expect(news()).toBe('4 agents need attention.')
  })
})
