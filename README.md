# Aegis

A real-time command-center dashboard for monitoring AI agents.

Aegis collects small status events from coding agents such as Claude Code and Codex
(started, finished, needs approval, failed), works out each agent's current state, and
shows every agent on one live screen. It only observes: it never runs, steers or
approves agents, and it stores metadata only, never prompts or file contents.

> **Status:** in development. The dashboard works, with Claude Code, Codex and simulated agents.

## Run Aegis

You need [Docker Desktop](https://docs.docker.com/get-started/get-docker/) (or Docker Engine on Linux)
and a copy of this repository. The steps are the same on macOS, Windows and Linux. On Windows, Docker
needs [WSL 2](https://learn.microsoft.com/windows/wsl/install), and virtualization turned on in the
computer's BIOS or UEFI settings.

1. Copy `.env.example` to `.env` and fill in the two empty values: any password for `DB_PASSWORD`, and
   any random text of 16 characters or more for `API_KEY`. Use only letters and digits: some symbols
   have a special meaning in this file. `.env` is ignored by git and must never be committed.
2. In the folder of this repository, run:

   ```bash
   docker compose up -d --wait --build
   ```

   The first time takes a few minutes. It is ready when both containers are `Healthy`.

3. Open <http://localhost:8080>.
4. Connect Claude Code or Codex as described in [docs/CONNECT.md](docs/CONNECT.md). This needs
   [Node.js 26](https://nodejs.org/) on your computer.

For a window and an icon of its own, install the page as an app: in Chrome or Edge with the icon at the
right end of the address bar, in Safari with _File > Add to Dock_. It is the same page, so the containers
still have to run.

Aegis can only be reached from your own computer. It starts again together with Docker, until you stop it
with `docker compose down`. The data is kept. To update, run `git pull` and the command from step 2 again.

If port 8080 or 5432 is taken, change `SERVER_PORT` or `DB_PORT` in `.env`. After any change to `.env`, run
the command from step 2 again.

## Repository layout

| Folder      | Contents                                                     |
| ----------- | ------------------------------------------------------------ |
| `backend/`  | Spring Boot service (Java 25, Maven): event ingestion, state |
| `frontend/` | React + TypeScript dashboard, built with Vite                |
| `deploy/`   | Cloud deployment files for the hosted demo                   |
| `tools/`    | Helper scripts, such as the event forwarder and simulator    |
| `docs/`     | Project documentation                                        |

## Development setup

To work on Aegis itself, run the server and the page from source, and only the database in Docker. These
steps work the same on macOS, Windows and Linux.

### Prerequisites

- [Java 25](https://adoptium.net/) (a JDK, for example Eclipse Temurin)
- [Node.js 26](https://nodejs.org/) (includes npm)
- Docker, as described under [Run Aegis](#run-aegis), for the database and the database tests
- Git

Maven does not need to be installed: the backend ships with the Maven Wrapper
(`mvnw`), which downloads the right Maven version on first use.

### Configuration

Create `.env` as in step 1 of [Run Aegis](#run-aegis).

### Database

```bash
docker compose up -d --wait db  # start only PostgreSQL, in the background
docker compose down             # stop it; the data is kept
```

Without `db` at the end, the server starts in Docker as well. It then takes port 8080, which the server
from source needs.

The backend creates and updates its tables when it starts.

### Backend

The tests start their own temporary PostgreSQL, so Docker must be running.

```bash
cd backend
./mvnw spring-boot:run # start the server on http://localhost:8080
./mvnw verify          # build, check formatting, run tests
./mvnw spotless:apply  # fix formatting
```

On Windows, type `.\mvnw.cmd` instead of `./mvnw`. The server is running when it prints
`Started Application`. Stop it with Ctrl+C.

### Send a test event

With the database and the server running, from the repository root:

```bash
curl -i http://localhost:8080/api/v1/events -H "X-Aegis-Key: YOUR_API_KEY" -H "Content-Type: application/json" -d "@docs/examples/event.json"
```

On Windows, type `curl.exe` instead of `curl`. The first call answers `201` and `stored`.
Sending the same event again answers `200` and `duplicate`. The format is described in
[docs/EVENTS.md](docs/EVENTS.md).

To see the result, open <http://localhost:8080/api/v1/agents> in a browser.

The page <http://localhost:8080/api/docs> lists every request the server understands and lets you
try them, including sending events.

### Simulator

With the server running, this plays a small fleet of made-up agents. [tools/](tools/README.md)
tells more about it.

```bash
node tools/simulator/simulator.mjs          # 8 agents with an ordinary day
node tools/simulator/simulator.mjs large    # 1000 agents
node tools/simulator/simulator.mjs trouble  # 12 agents that fail, ask and crash a lot
```

### Real agents

With the server running, this connects Claude Code or Codex. Sessions that you start afterwards show up
on the dashboard. [docs/CONNECT.md](docs/CONNECT.md) explains what it changes, what is sent, and how to
undo it.

```bash
node tools/forwarder/setup.mjs         # Claude Code
node tools/forwarder/setup.mjs codex   # Codex
```

### Frontend

```bash
cd frontend
npm install
npm run dev            # start the dev server on http://localhost:5173
npm test               # run the tests
npm run test:tools     # run the tests of tools/
npm run test:browser   # test a running Aegis in a real browser, see below
npm run lint           # lint
npm run format         # format with Prettier
npm run generate:api   # after a change to docs/openapi.yaml: update the types
```

In PowerShell on Windows, type `npm.cmd` if it refuses to run `npm`.

The browser tests need an Aegis that is running with `docker compose up -d --wait --build`, and, once,
`npx playwright install chromium`. They leave a few made-up agents behind.

Open <http://localhost:5173> while the server and the simulator are running, to see the agents
change. The development server passes requests for `/api` on to the backend.

There are three themes: Command (light panels and a dark map on a dark page), Dark and Light. Their
colors are in `frontend/src/theme/themes.css`, and components use only the names defined there.

The status board lists every agent by squad, with sub-agents below the agent they work for. Agents that
ended a while ago are folded into one line, which a click opens: finished sub-agents after 5 minutes,
and sessions after an hour, at the end of the board. The sign beside a name shows the
tool that the agent runs in. A tool without a sign gets its first two letters. All signs are in
`frontend/src/agents/tools.ts`.

The network map draws the fleet like a galaxy. Far out, each squad is a glowing cluster that shows how
many of its agents need you. Closer, there are the agents, with a line from each sub-agent to the
agent it works for. Click a squad, scroll or pinch to zoom, and drag to move. _Open large_ gives
the map a page of its own. An agent leaves the map after an hour offline; the status board still has
it, among the earlier sessions.

An agent that is offline can be deleted in its profile, together with its sub-agents and everything
they reported. Aegis asks first, because this cannot be undone.

The bar at the lower edge finds agents and commands. These keys work anywhere on the page: `/` for
the bar, `L` for the event log, `M` for the large map, `T` for the next theme, the arrow keys to
select an agent, `Enter` to inspect it and `Esc` to go back. The letters can be turned off with a
command in the bar.

The event log finds everything that was received in the last 30 days, by text (an agent, a squad, a tool, a reason or
“error”), by kind and by time.

## Continuous integration

Every pull request builds and tests both halves with GitHub Actions
(`.github/workflows/ci.yml`). It also builds the container, starts it with Docker Compose and tests it in a
real browser. A separate, manually started workflow runs the same
checks on Windows and macOS, without the database tests.

## License

[MIT](LICENSE). The bundled fonts, Barlow Semi Condensed and IBM Plex Mono, are under the SIL Open
Font License; the texts are in `frontend/public/licenses/`.
