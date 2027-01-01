# Architecture

Aegis is a small event pipeline. Data flows one way:

```text
agent tools -> adapters -> ingestion API -> PostgreSQL -> live stream -> browser UI
```

- **Adapters** translate each tool's hook data into one common event format. They run beside the
  tool, so prompts and file contents never reach the server ([CONNECT.md](CONNECT.md)).
- **Ingestion API** (Spring Boot) validates and stores events.
- **State engine** works out each agent's current status from its events.
- **PostgreSQL** keeps an append-only event log and a table of current states.
- **Live stream** (Server-Sent Events) pushes changes to the browser.
- **UI** (React and TypeScript) draws the dashboard from the stream.

Events are the source of truth. Each agent's state is derived from its events and can
be rebuilt from them, and the UI only displays it.

## Receiving events

`POST /api/v1/events` takes one event in the format described in [EVENTS.md](EVENTS.md). A
request passes three checks before anything is stored:

1. The sender knows the API key and the request is at most 4096 bytes.
2. Every field has the right shape, and the event type is known.
3. Only the details listed for that type are kept. The rest is dropped.

## From events to a state

Agents never report a state. They report what happened, and `StatusRules` decides what that
means:

| Event                                                             | The agent is now                              |
| ----------------------------------------------------------------- | --------------------------------------------- |
| `agent.started`, `task.completed`, `task.interrupted`             | idle                                          |
| `task.started`, `tool.started`, `tool.finished`, `input.resolved` | active                                        |
| `input.required`                                                  | waiting                                       |
| `task.failed`                                                     | fault                                         |
| `agent.stopped`                                                   | offline                                       |
| `agent.heartbeat`                                                 | unchanged, or back from being lost or offline |

Three details:

- The first event creates the agent. There is no registration step, so a tool that never reports a
  start still shows up. Only an `agent.stopped` does not create one: some tools report the end of a
  session in which nothing happened. It is written to the log and that is all.
- An event from a sub-agent also counts as a heartbeat for its parent, which can be silent for
  a long time while its sub-agents work.
- When an agent waits for approval of one tool and a different tool finishes, it keeps waiting.
  Agents run tools side by side, and a question must not disappear unanswered.

An event and the state it leads to are saved in one transaction, so they cannot disagree.
Events are handled one at a time. That is slower than handling them side by side, but it rules
out two events overwriting each other's result, and it is far faster than agents send them.

## When an agent goes quiet

An agent that crashed cannot say so. Every 10 seconds, `SilenceCheck` looks for agents that have
been silent for too long:

| State                       | Silent for | Becomes     |
| --------------------------- | ---------- | ----------- |
| active                      | 5 minutes  | lost signal |
| active, with a tool running | 15 minutes | lost signal |
| idle                        | 30 minutes | offline     |
| lost signal                 | 2 hours    | offline     |
| waiting or fault            | 12 hours   | offline     |

The next event brings the agent straight back. The limits can be changed in `.env`. Each change
is also written to the event log, as `system.signal_lost` or `system.offline`, so an agent's
history shows when it went quiet.

## When a session ends

Sub-agents end together with the agent they work for, but often nobody reports it. So an
`agent.stopped` also takes the agent's sub-agents offline, and theirs. Each gets a `system.offline`
with the reason `parent_stopped` in the event log. A sub-agent that is still running after all comes
back when it does something new.

A `tool.finished` is not something new. Some tools report the end of an action just after the end of
the agent, so for an agent that has stopped it is only written to the log. An agent that is offline
because it went silent does come back with it: its tool simply took very long.

## When data gets old

Every session is an agent of its own, so agents and events would pile up. `CleanUp` runs a minute after
the server starts and then every 6 hours. It deletes events that are older than 30 days (`KEEP_EVENTS`
in `.env`), and then the agents that are offline and have no events left, with the names people gave
them. Everyone who watches the live stream gets a new snapshot afterwards.

People can delete an agent earlier, but only when it and all its sub-agents are offline. They all go,
with their events and names, and nobody can bring them back. An agent that is still there would return
with its next event anyway, without its past.

## Demo mode

With `DEMO=true` the server can be shown to everyone. It refuses every request that would change
something with `403` and the code `read_only`, and the page hides the buttons for it and says that the
agents are made up. The page learns this from `GET /api/v1/about`.

Events are the one exception, because the made-up agents need them. They take the key as always, and
only the simulator that runs next to the server has it. `deploy/compose.demo.yaml` starts the two
together.

At most 200 pages can follow the live stream at once (`MAX_VIEWERS` in `.env`), with or without demo
mode. The next one gets `503` and the code `too_many_viewers`, and keeps trying until there is room.

## Reading agents and events

| Request                            | Answer                                                 |
| ---------------------------------- | ------------------------------------------------------ |
| `GET /api/v1/agents`               | Every agent with its current state                     |
| `GET /api/v1/agents/{key}`         | One agent                                              |
| `DELETE /api/v1/agents/{key}`      | Deletes an offline agent and its sub-agents for good   |
| `PUT /api/v1/agents/{key}/name`    | Gives the agent a name, sent as `{"name": "REVIEWER"}` |
| `DELETE /api/v1/agents/{key}/name` | Goes back to the agent's own name                      |
| `GET /api/v1/events`               | The event log, newest first, with optional filters     |

These need no key, because the server only listens on this machine by default.

A `{key}` with special characters is percent-encoded, so `team/1` becomes `team%2F1`. A name chosen
here stays when the agent's tool sends another one.

The event log comes in pages of 50 (`limit`, at most 200). Each page says in `next_before` what to
send as `before` to get the next one.

These filters can be combined, and an event has to pass all of them:

| Filter       | Finds events                                                                         |
| ------------ | ------------------------------------------------------------------------------------ |
| `agent`      | of the agent with this key                                                           |
| `type`       | of this type, such as `task.failed`; repeat it for several                           |
| `text`       | that have each word in the agent's name, squad or key, the tool, outcome or reason   |
| `from`, `to` | that arrived in this time, such as `from=2026-12-27T22:00:00Z`; `to` is not included |

The search reads the log from the newest event backwards and needs no index of its own. In a log of
a million events, looking for a word that is nowhere took up to two seconds, and most searches
are done in a fraction of that.

## Live updates

`GET /api/v1/stream` is a connection that stays open (Server-Sent Events, which browsers support
without a library). The server sends two kinds of messages through it, both with the same fields,
`agents` and `events`:

- `snapshot` comes first, and again after old agents were deleted. It holds every agent and the
  newest 100 events.
- `update` follows whenever something changed, at most four times per second. It holds only the
  agents that changed, each complete, and the new events, at most the newest 100.

A client replaces what it has when a `snapshot` arrives, and merges an `update` by agent `key`.
After a lost connection the browser connects again by itself and gets a new snapshot, so there is
nothing to catch up on. Events that did not fit can be read from `GET /api/v1/events`.

Each connection has its own queue. A client that reads too slowly is disconnected instead of
holding up the others. When nothing happens, a comment is sent every 15 seconds to notice
connections that are gone.

To watch it: `curl -N http://localhost:8080/api/v1/stream`

## Numbers about the last 15 minutes

`GET /api/v1/telemetry` tells how busy the agents are. The dashboard asks for it every 5 seconds.

| Number              | Meaning                                                | For             |
| ------------------- | ------------------------------------------------------ | --------------- |
| `events_per_minute` | Events in the last 60 seconds, heartbeats included     | all, each agent |
| `events_by_minute`  | The same for each of the last 15 minutes, oldest first | all             |
| `tool_time_ms`      | Typical (median) time a tool ran                       | all, each agent |
| `tool_errors`       | Tools that ended in an error                           | all             |
| `load_percent`      | Share of the time in which the agent was active        | each agent      |

All but the load are counted from the event log each time, so they need no table of their own.
Events only tell when something happened, not how long an agent stayed active. The server therefore
remembers in memory when each agent's state changed. After a restart it knows how long the current
state has lasted, but not what came before, so for up to 15 minutes the load may describe a shorter
time.

## One container

The `Dockerfile` in the root folder first builds the page, puts it into the server, and then keeps only
what is needed to run. So one address serves both the page and the API, and no other web server is
needed. `compose.yaml` adds PostgreSQL and makes both reachable from this computer only. It downloads the
published image, and builds it from the source if there is none or with `--build`.

Browsers keep scripts, styles and fonts for good, because a changed file gets a new name. They ask for
`index.html` each time, so an update shows up at once.

## Who may ask

Reading needs no password, because only programs on this computer can reach the server. That alone would
not stop a website: it can let its own domain point at the visitor's computer (DNS rebinding), and the
browser would then take Aegis for a part of that website.

So `HostCheck` looks at the host name of every request. The server answers under `localhost`, any IP
address, and the names in `ALLOWED_HOSTS`. Everything else gets a `403`. IP addresses are safe, because
the attack only works with a name.

## API reference

[openapi.yaml](openapi.yaml) describes every request and answer in the OpenAPI format, which many
tools can read. It is generated from the controllers, and a test fails when the file and the code
disagree. After changing the API, update the file from `backend/`:

```bash
./mvnw test -Dtest=ApiReferenceTest -Dopenapi.update=true
```

The running server shows the same reference as a web page at `/api/docs`.

## Database

Three tables, created by the numbered migration files in
`backend/src/main/resources/db/migration`. Flyway runs any new ones when the server starts.

- `events` is the log. Rows are only added and, when they are old, deleted, but never
  changed. Each event has an id chosen by its sender, and the table accepts that id once, so a sender
  can safely retry.
- `agents` holds one row per agent with its current state: active, idle, waiting, fault, lost
  signal or offline.
- `agent_names` holds the names people chose. It is separate because a rename is not an event:
  rebuilding `agents` from the log must not lose it.

Two clocks are stored for every event. `occurred_at` comes from the sender and is only
displayed. `received_at` comes from the server and drives the timers, so a machine with a
wrong clock cannot confuse an agent's state.
