# Event format, version 1

An event is a small note saying that something happened to an agent. Send one event per
request:

```http
POST /api/v1/events
Content-Type: application/json
X-Aegis-Key: <the API_KEY from .env>
```

[`examples/event.json`](examples/event.json) is a complete event. It says that an agent named
KESTREL needs a person's approval to use a tool.

## Fields

| Field              | Required | Rule                                                                                    |
| ------------------ | -------- | --------------------------------------------------------------------------------------- |
| `schema_version`   | yes      | `1`                                                                                     |
| `event_id`         | yes      | A UUID chosen by the sender. Reuse the same one when retrying.                          |
| `occurred_at`      | yes      | When it happened, as an ISO 8601 time with an offset, such as `2026-12-27T21:00:41Z`    |
| `source`           | yes      | Name of the tool that sent it, up to 50 characters                                      |
| `agent.key`        | yes      | The agent's permanent identity, such as tool name plus session id, up to 200 characters |
| `agent.name`       | no       | Display name, up to 100 characters                                                      |
| `agent.squad`      | no       | Group shown on the dashboard, up to 100 characters                                      |
| `agent.role`       | no       | What kind of agent it is, up to 100 characters                                          |
| `agent.parent_key` | no       | The `agent.key` of the agent that launched this one, up to 200 characters               |
| `type`             | yes      | One of the types below                                                                  |
| `payload`          | no       | Extra details, only those listed for the type                                           |

## Types

| Type               | Meaning                               | Payload fields                   |
| ------------------ | ------------------------------------- | -------------------------------- |
| `agent.started`    | A session or sub-agent began          |                                  |
| `agent.heartbeat`  | Still running, nothing else to report |                                  |
| `agent.stopped`    | It ended normally                     | `reason`                         |
| `task.started`     | A round of work began                 |                                  |
| `task.completed`   | That round finished                   |                                  |
| `task.failed`      | That round ended in an error          | `reason`                         |
| `task.interrupted` | A person stopped that round           | `reason`                         |
| `tool.started`     | A single action began                 | `tool`                           |
| `tool.finished`    | That action ended                     | `tool`, `outcome`, `duration_ms` |
| `input.required`   | The agent is waiting for a person     | `kind`, `tool`                   |
| `input.resolved`   | The person answered                   |                                  |

An event from a sub-agent also shows that the agent named in `agent.parent_key` is alive. After that
agent's own `agent.stopped` this no longer counts: it stays offline until it sends an event itself.
Its sub-agents go offline together with it. One that is still running comes back when it
does something new. A `tool.finished` that arrives after the end does not bring an agent back.

An agent without `agent.name` gets a name from the server: a sub-agent its role and a number, such as
`Explore 2`, and any other agent the name of a bird.

| Payload field | Rule                                                                    |
| ------------- | ----------------------------------------------------------------------- |
| `tool`        | Name of the tool, up to 100 characters                                  |
| `outcome`     | `ok` or `error`                                                         |
| `duration_ms` | Whole number, 0 or more                                                 |
| `kind`        | `approval` or `question`                                                |
| `reason`      | A short code without spaces, such as `rate_limit`, up to 100 characters |

Leave out `duration_ms` if you do not know it. The server then measures from the `tool.started` to the
`tool.finished` with the same `tool`, by the time at which they arrive. It leaves the duration open when
that could be wrong: when the agent runs the same tool twice side by side, or waits for a person in
between.

A `task.interrupted` with the reason `permission_denied` is shown as a refused permission instead of an
interruption.

## Privacy

Only the fields above are stored. Anything else in the request is dropped, so a prompt, a
command or a file sent by mistake does not reach the database. Do not put such text into the
fields above either.

## Answers

| Status | Meaning                                                                          |
| ------ | -------------------------------------------------------------------------------- |
| 201    | Stored                                                                           |
| 200    | An event with this `event_id` was already stored. Nothing changed.               |
| 400    | The event breaks a rule. `errors` lists each field at fault. Do not retry as is. |
| 401    | The key is missing or wrong                                                      |
| 403    | The server does not answer under this host name (`ALLOWED_HOSTS` in `.env`)      |
| 411    | The request has no `Content-Length` header                                       |
| 413    | The event is larger than 4096 bytes                                              |
| 429    | Too many events at once. Send this one again after a second.                     |

Errors are JSON with a stable `code` for programs and a readable `detail`:

```json
{
  "status": 400,
  "code": "invalid_event",
  "detail": "The event breaks the format's rules.",
  "errors": [{ "field": "payload.outcome", "message": "must be ok or error" }]
}
```
