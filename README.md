# Aegis

A real-time command-center dashboard for monitoring AI agents.

Aegis collects small status events from coding agents such as Claude Code and Codex
(started, finished, needs approval, failed), works out each agent's current state, and
shows every agent on one live screen. It only observes: it never runs, steers or
approves agents, and it stores metadata only, never prompts or file contents.

> **Status:** early development. The project skeleton builds and tests, but there is
> no working dashboard yet.

## Repository layout

| Folder      | Contents                                                     |
| ----------- | ------------------------------------------------------------ |
| `backend/`  | Spring Boot service (Java 25, Maven): event ingestion, state |
| `frontend/` | React + TypeScript dashboard, built with Vite                |
| `deploy/`   | Docker Compose and cloud deployment files                    |
| `tools/`    | Helper scripts, such as the event forwarder and simulator    |
| `docs/`     | Project documentation                                        |

## Development setup

These steps work the same on macOS, Windows and Linux.

### Prerequisites

- [Java 25](https://adoptium.net/) (a JDK, for example Eclipse Temurin)
- [Node.js 26](https://nodejs.org/) (includes npm)
- Git

Maven does not need to be installed: the backend ships with the Maven Wrapper
(`mvnw`), which downloads the right Maven version on first use.

### Backend

```bash
cd backend
./mvnw verify          # macOS / Linux: build, check formatting, run tests
mvnw.cmd verify        # Windows (Command Prompt or PowerShell)
./mvnw spring-boot:run # start the server on http://localhost:8080
```

If formatting fails, `./mvnw spotless:apply` fixes it.

### Frontend

```bash
cd frontend
npm install
npm run dev            # start the dev server on http://localhost:5173
npm test               # run the tests
npm run lint           # lint
npm run format         # format with Prettier
```

### Configuration

Copy `.env.example` to `.env` for local settings. `.env` is ignored by git and must
never be committed.

## Continuous integration

Every pull request builds and tests both halves with GitHub Actions
(`.github/workflows/ci.yml`). A separate, manually started workflow runs the same
checks on Windows and macOS.

## License

[MIT](LICENSE)
