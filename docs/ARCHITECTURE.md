# Architecture

Aegis is a small event pipeline. Data flows one way:

```text
agent tools -> adapters -> ingestion API -> PostgreSQL -> live stream -> browser UI
```

- **Adapters** translate each tool's hook data into one common event format.
- **Ingestion API** (Spring Boot) validates and stores events.
- **State engine** works out each agent's current status from its events.
- **PostgreSQL** keeps an append-only event log and a table of current states.
- **Live stream** (Server-Sent Events) pushes changes to the browser.
- **UI** (React and TypeScript) draws the dashboard from the stream.

Events are the source of truth. Each agent's state is derived from its events and can
be rebuilt from them at any time, and the UI only displays it.

## Receiving events

`POST /api/v1/events` takes one event in the format described in [EVENTS.md](EVENTS.md). A
request passes three checks before anything is stored:

1. The sender knows the API key and the request is at most 4096 bytes.
2. Every field has the right shape, and the event type is known.
3. Only the details listed for that type are kept. The rest is dropped.

## Database

Two tables, created by the numbered migration files in
`backend/src/main/resources/db/migration`. Flyway runs any new ones when the server starts.

- `events` is the log. Rows are only added, never changed. Each event has an id chosen by its
  sender, and the table accepts that id once, so a sender can safely retry.
- `agents` holds one row per agent with its current state: active, idle, waiting, fault, lost
  signal or offline.

Two clocks are stored for every event. `occurred_at` comes from the sender and is only
displayed. `received_at` comes from the server and drives the timers, so a machine with a
wrong clock cannot confuse an agent's state.

This document grows as the components are built.
