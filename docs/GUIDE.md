# Using the dashboard

## The panels

**Needs attention** lists the agents that get no further without you. Agents that wait for an answer come
first, the longest wait on top. Below are those whose task failed, and those that went silent in the
middle of one.

**The status board** has every agent by squad, which is usually the folder it works in. Sub-agents stand
below the agent they work for. The sign beside a name shows the tool that the agent runs in, and a tool
without a sign gets its first two letters. Agents that ended a while ago are folded into one line, which a
click opens: finished sub-agents after 5 minutes, and sessions after an hour, at the end of the board.

**The network map** draws the fleet like a galaxy. Far out, each squad is a glowing cluster that shows how
many of its agents need you. Closer, there are the agents, with a line from each sub-agent to the agent it
works for. Click a squad, scroll or pinch to zoom, and drag to move. _Open large_ gives the map a page of
its own. An agent leaves the map after an hour offline.

**The agent profile** shows everything about the selected agent. You can rename the agent there. Once it is
offline, you can also delete it, together with its sub-agents and everything they reported. Aegis asks
first, because this cannot be undone.

**The operations feed** shows what happened last. _Search all events_ opens the event log, which finds
everything of the last 30 days by text (an agent, a squad, a tool, a reason or “error”), by kind and by
time.

**Telemetry** has the numbers for the last 15 minutes: events per minute, how long tools typically ran, and
how many ended in an error.

On a phone, a bar at the lower edge changes between these, one screen at a time.

## States

| Sign | State       | Meaning                                                        |
| ---- | ----------- | -------------------------------------------------------------- |
| ●    | Active      | Works on a task                                                |
| ◇    | Idle        | Open, but without a task                                       |
| ▲    | Waiting     | Needs your permission or an answer                             |
| ✕    | Fault       | Its last task ended in an error                                |
| ⊗    | Lost signal | Went silent in the middle of a task, for example after a crash |
| ○    | Offline     | Closed, or silent for a long time                              |

[When an agent goes quiet](ARCHITECTURE.md#when-an-agent-goes-quiet) has the exact times.

## Keys

| Key     | Does                       |
| ------- | -------------------------- |
| `↑` `↓` | Select an agent            |
| `Enter` | Inspect it                 |
| `/`     | Find an agent or a command |
| `L`     | Open the event log         |
| `M`     | Open the large map         |
| `T`     | Change the theme           |
| `Esc`   | Go back                    |

The bar at the lower edge does the same with words: type a few letters of an agent or a command. One of
its commands turns the letter keys off.

## A window of its own

You can install the page as an app, with an icon and without the browser around it. In Chrome or Edge,
click the icon at the right end of the address bar. In Safari, choose _File > Add to Dock_. It is the same
page, so the containers still have to run.

## Settings

The settings are in `.env`. `.env.example` explains each of them, for example how long events are kept and
when a silent agent counts as lost. After a change, run the start command again:

```bash
docker compose up -d --wait
```

If port 8080 or 5432 is taken, change `SERVER_PORT` or `DB_PORT` there.

## Update

Your data is kept.

```bash
git pull
docker compose pull
docker compose up -d --wait
```

## Remove

Disconnect your agent tools first, as described in [Connect an agent tool](CONNECT.md). Then this removes
the containers and **all data**:

```bash
docker compose down -v
```
