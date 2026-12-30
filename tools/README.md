# tools

## Simulator

Plays a fleet of made-up agents, so there is something to see without real ones. It needs
Node.js 26 and a running server, and reads the key from `.env`.

From the repository root, on macOS, Windows and Linux:

```bash
node tools/simulator/simulator.mjs          # 8 agents with an ordinary day
node tools/simulator/simulator.mjs large    # 1000 agents
node tools/simulator/simulator.mjs trouble  # 12 agents that fail, ask and crash a lot
```

`--speed 10` plays ten times as fast, and `--help` shows all options. Stop it with Ctrl+C.

The server takes 300 events per second. The large fleet sends about 100, and more with
`--speed`. To go beyond the limit, set `MAX_EVENTS_PER_SECOND` in `.env` and restart the server.

A crashed agent just goes silent, as it would in real life. The server marks it as lost after
5 minutes, or 15 while a tool is running. To see that sooner, set `QUIET_ACTIVE=20s` and
`QUIET_RUNNING_TOOL=40s` in `.env` and restart the server.

The made-up agents have keys that begin with `simulator:`, and every run uses the same ones.
After you stop the simulator, the server sees them go silent too.

## Forwarder

Connects Claude Code to Aegis. [docs/CONNECT.md](../docs/CONNECT.md) is the guide for users.

| File                        | Job                                                            |
| --------------------------- | -------------------------------------------------------------- |
| `forwarder/setup.mjs`       | Connects and disconnects, and checks the server and the key    |
| `forwarder/settings.mjs`    | Adds Aegis to Claude Code's settings, and takes it out         |
| `forwarder/forward.mjs`     | Started by Claude Code for each message. Sends one event       |
| `forwarder/claude-code.mjs` | Knows what each message means, and which details may be passed |

Everything that is specific to Claude Code's messages is in `claude-code.mjs`, so a change there
touches one place.
