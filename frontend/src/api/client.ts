import type { About, Agent, EventPage, Telemetry } from './types.ts'

const agentPath = (key: string) => `/api/v1/agents/${encodeURIComponent(key)}`

/** The newest events of one agent, newest first. */
export function fetchEventsOf(key: string, limit: number, signal: AbortSignal) {
  return fetchEvents(
    new URLSearchParams({ agent: key, limit: String(limit) }),
    signal,
  )
}

/** One page of the event log, newest first. */
export function fetchEvents(query: URLSearchParams, signal: AbortSignal) {
  return request<EventPage>(`/api/v1/events?${query}`, { signal })
}

/** What kind of server this is. */
export function fetchAbout() {
  return request<About>('/api/v1/about', {})
}

/** How busy the agents were in the last minutes, all together and each. */
export function fetchTelemetry(signal: AbortSignal) {
  return request<Telemetry>('/api/v1/telemetry', { signal })
}

export function renameAgent(key: string, name: string) {
  return request<Agent>(`${agentPath(key)}/name`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

/** Goes back to the name that the agent had before someone renamed it. */
export function forgetChosenName(key: string) {
  return request<Agent>(`${agentPath(key)}/name`, { method: 'DELETE' })
}

/** Deletes an offline agent with its sub-agents and everything they reported, for good. */
export async function deleteAgent(key: string) {
  await send(agentPath(key), { method: 'DELETE' })
}

async function request<T>(path: string, options: RequestInit): Promise<T> {
  return (await (await send(path, options)).json()) as T
}

async function send(path: string, options: RequestInit) {
  const response = await fetch(path, options)
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response
}
