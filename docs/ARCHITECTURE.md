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

This document grows as the components are built.
