<img src="frontend/public/icons/icon.svg" alt="" width="72">

# Aegis

A live dashboard that shows what your AI coding agents are doing.

When several agents run at once, one of them is usually waiting for an answer in a terminal that nobody
looks at. Aegis puts all of them on one screen: who is working, who is done, who failed, and who needs
you right now. It works with Claude Code and Codex, and any other tool can send it events.

**[Open the live demo](https://d1zmmuceqa75on.cloudfront.net)**. Its agents are made up, and nothing you
do there can break anything.

![The dashboard with a status board, a map of all agents, the profile of one agent, a feed of events, the agents that need attention, and telemetry](docs/images/dashboard.webp)

## What it does

- **Shows each agent's state live.** Active, idle, waiting, fault, lost signal or offline, worked out from
  what the agent reports. An agent that crashes can't say so, so Aegis notices when one goes quiet.
- **Puts first what needs you.** Agents that wait for permission or ran into an error are listed together,
  the longest wait on top.
- **Keeps sub-agents with their parent**, on the status board and as a constellation on the map.
- **Remembers 30 days of events**, which you can search by agent, tool, kind and time.
- **Works with the keyboard and on a phone**, in three themes. Tests check every change against the axe
  accessibility rules.

It only watches. It never starts, steers or approves an agent. It also stores metadata only: the name of a
tool and when it ran, but never prompts, answers, commands or file contents.

![The network map: every squad of agents is a cluster, with lines from sub-agents to the agent they work for](docs/images/map.webp)

## Run it

You need [Docker Desktop](https://docs.docker.com/get-started/get-docker/), or Docker Engine on Linux. The
steps are the same on macOS, Windows and Linux. On Windows, Docker needs
[WSL 2](https://learn.microsoft.com/windows/wsl/install), and virtualization turned on in the computer's
BIOS or UEFI settings.

1. Clone this repository, or download it as a ZIP file.
2. Copy `.env.example` to `.env` and fill in the two empty values: any password for `DB_PASSWORD`, and any
   random text of 16 characters or more for `API_KEY`. Use only letters and digits, because some symbols
   have a special meaning in this file.
3. In the folder of the repository, run:

   ```bash
   docker compose up -d --wait
   ```

   The first time, this downloads Aegis and its database. It is ready when both containers are `Healthy`.

4. Open <http://localhost:8080>.
5. Connect your agents. This needs [Node.js 26](https://nodejs.org/):

   ```bash
   node tools/forwarder/setup.mjs         # Claude Code
   node tools/forwarder/setup.mjs codex   # Codex
   ```

   [Connect an agent tool](docs/CONNECT.md) explains what this changes, what is sent, and how to undo it.

No agents at hand? `node tools/simulator/simulator.mjs` plays a few made-up ones.

Aegis can only be reached from your own computer. It starts again together with Docker, until you stop it
with `docker compose down`, which keeps the data. [Using the dashboard](docs/GUIDE.md) has the rest: the
keys, updates, settings, and how to give it a window of its own.

## How it works

```mermaid
flowchart LR
  tools["Claude Code, Codex"] -- hooks --> forwarder[Forwarder]
  forwarder -- "events, without content" --> server["Server (Spring Boot)"]
  server <--> db[(PostgreSQL)]
  server -- live stream --> page["Dashboard (React)"]
```

A small program runs beside the agent and turns what it does into short events. The server writes each event
to a log, works out the agent's state from it, and sends changes to the page within a quarter of a second.
The log is the source of truth, and every state can be rebuilt from it.

| Part       | Built with                                                |
| ---------- | --------------------------------------------------------- |
| Server     | Java 25, Spring Boot 4, PostgreSQL 19, Flyway             |
| Dashboard  | React 19, TypeScript, Vite, Canvas for the map            |
| Tests      | JUnit and Testcontainers, Vitest, Playwright with axe     |
| Operations | Docker, GitHub Actions, and Terraform for the demo on AWS |

[Architecture](docs/ARCHITECTURE.md) goes through the design and the reasons behind it.

## Documentation

- [Using the dashboard](docs/GUIDE.md)
- [Connect an agent tool](docs/CONNECT.md)
- [Event format](docs/EVENTS.md), for connecting a tool of your own
- [Architecture](docs/ARCHITECTURE.md) and [API reference](docs/openapi.yaml)
- [Development](docs/DEVELOPMENT.md): run it from source, tests, project layout
- [The demo on AWS](deploy/README.md)

## Status

Version 1.0 has everything that Aegis was meant to do, so the project is complete. From here on, it only
gets fixes and updates of what it is built with. [CHANGELOG.md](CHANGELOG.md) lists them.

## License

[MIT](LICENSE). The bundled fonts, Barlow Semi Condensed and IBM Plex Mono, are under the SIL Open Font
License; the texts are in `frontend/public/licenses/`.
