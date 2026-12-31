import type { components } from './schema'

// Short names for what the server sends. The generated file follows docs/openapi.yaml, so a
// change of the API that this code does not expect shows up as a type error.
type Schemas = components['schemas']

export type Agent = Schemas['AgentView']
export type AgentState = Agent['state']
export type StoredEvent = Schemas['StoredEvent']
export type About = Schemas['About']
export type LiveMessage = Schemas['LiveMessage']
export type EventPage = Schemas['Page']
export type Telemetry = Schemas['Telemetry']
export type AgentNumbers = Schemas['AgentNumbers']
