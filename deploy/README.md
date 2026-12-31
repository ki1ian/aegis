# deploy

What the hosted demo needs. To run Aegis for yourself, use `compose.yaml` in the repository root.

`compose.demo.yaml` turns Aegis into the demo: 24 made-up agents, and nothing that a visitor could
change. To see it on your own machine, with the `.env` file from the main README, run this in the
repository root:

```bash
docker compose -f compose.yaml -f deploy/compose.demo.yaml up -d --build
```

It has a database of its own, so your agents and the made-up ones never mix. It uses the same port as
your own Aegis, though, so stop that first with `docker compose stop`.

To remove the demo and everything in it, and to go back to your own Aegis:

```bash
docker compose -f compose.yaml -f deploy/compose.demo.yaml down -v
docker compose up -d
```
