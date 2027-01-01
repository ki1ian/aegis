# Development

To work on Aegis itself, run the server and the page from source, and only the database in Docker. These
steps work the same on macOS, Windows and Linux.

## Prerequisites

- [Java 25](https://adoptium.net/) (a JDK, for example Eclipse Temurin)
- [Node.js 26](https://nodejs.org/) (includes npm)
- Docker, as described in the [README](../README.md#run-it), for the database and the database tests
- Git

Maven does not need to be installed: the backend ships with the Maven Wrapper
(`mvnw`), which downloads the right Maven version on first use.

## Configuration

Create `.env` as in step 2 of [Run it](../README.md#run-it).

## Database

```bash
docker compose up -d --wait db  # start only PostgreSQL, in the background
docker compose down             # stop it; the data is kept
```

Without `db` at the end, the server starts in Docker as well. It then takes port 8080, which the server
from source needs.

The backend creates and updates its tables when it starts.

## Backend

The tests start their own temporary PostgreSQL, so Docker must be running.

```bash
cd backend
./mvnw spring-boot:run # start the server on http://localhost:8080
./mvnw verify          # build, check formatting, run tests
./mvnw spotless:apply  # fix formatting
```

On Windows, type `.\mvnw.cmd` instead of `./mvnw`. The server is running when it prints
`Started Application`. Stop it with Ctrl+C.

## Send a test event

With the database and the server running, from the repository root:

```bash
curl -i http://localhost:8080/api/v1/events -H "X-Aegis-Key: YOUR_API_KEY" -H "Content-Type: application/json" -d "@docs/examples/event.json"
```

On Windows, type `curl.exe` instead of `curl`. The first call answers `201` and `stored`.
Sending the same event again answers `200` and `duplicate`. The format is described in
[EVENTS.md](EVENTS.md).

To see the result, open <http://localhost:8080/api/v1/agents> in a browser.

The page <http://localhost:8080/api/docs> lists every request the server understands and lets you
try them, including sending events.

## Simulator

With the server running, this plays a small fleet of made-up agents. [tools/](../tools/README.md)
tells more about it.

```bash
node tools/simulator/simulator.mjs          # 8 agents with an ordinary day
node tools/simulator/simulator.mjs large    # 1000 agents
node tools/simulator/simulator.mjs trouble  # 12 agents that fail, ask and crash a lot
```

## Real agents

With the server running, this connects Claude Code or Codex. Sessions that you start afterwards show up
on the dashboard. [CONNECT.md](CONNECT.md) explains what it changes, what is sent, and how to
undo it.

```bash
node tools/forwarder/setup.mjs         # Claude Code
node tools/forwarder/setup.mjs codex   # Codex
```

## Frontend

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
colors are in `frontend/src/theme/themes.css`, and components use only the names defined there. The signs of
the agent tools are in `frontend/src/agents/tools.ts`.

## Continuous integration

Every pull request builds and tests both halves with GitHub Actions
(`.github/workflows/ci.yml`). It also builds the container, starts it with Docker Compose and tests it in a
real browser. A separate, manually started workflow runs the same
checks on Windows and macOS, without the database tests.

## Project layout

| Folder      | Contents                                                     |
| ----------- | ------------------------------------------------------------ |
| `backend/`  | Spring Boot service (Java 25, Maven): event ingestion, state |
| `frontend/` | React + TypeScript dashboard, built with Vite                |
| `deploy/`   | Cloud deployment files for the hosted demo                   |
| `tools/`    | Helper scripts, such as the event forwarder and simulator    |
| `docs/`     | Project documentation                                        |
