#!/bin/bash
# Checks a running demo from the outside, as a visitor would see it:
#   visit.sh https://address.of.the.demo
set -euo pipefail
demo=$1

# A new address needs a moment until it is known everywhere.
about=$(curl -fsS --retry 30 --retry-delay 10 --retry-all-errors "$demo/api/v1/about")
[ "$about" = '{"demo":true}' ] || { echo "This is not a demo: $about" >&2; exit 1; }

page=$(curl -fsS "$demo/")
[[ $page == *'<div id="root">'* ]] || { echo "The page is missing." >&2; exit 1; }

# The first message of the live stream comes at once and holds all agents. After a fresh start, the
# first of them takes a few seconds to appear.
for try in {1..12}; do
  snapshot=$(curl -sSN --max-time 10 "$demo/api/v1/stream" 2>/dev/null | head -n 2 || true)
  [[ $snapshot == *simulator:* ]] && break
  [ "$try" -lt 12 ] || { echo "The live stream does not show the made-up agents." >&2; exit 1; }
  sleep 5
done

for request in 'POST events' 'PUT agents/simulator:1/name' 'DELETE agents/simulator:1'; do
  read -r method path <<<"$request"
  answer=$(curl -sS -o /dev/null -w '%{http_code}' -X "$method" -d '{}' "$demo/api/v1/$path")
  [[ $answer == 40[13] ]] || { echo "$request was answered with $answer, not refused." >&2; exit 1; }
done

echo "The demo is up: $demo"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "The demo is up: $demo" >>"$GITHUB_STEP_SUMMARY"
