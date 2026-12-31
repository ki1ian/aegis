#!/bin/bash
# Tells the demo's server to start a version, and waits until it runs. The order goes through AWS
# Systems Manager, so the server needs no open port and nobody needs a password for it.
#   start-version.sh <server> <image> <address of the demo, without https://>
set -euo pipefail

server=$1
image=$2
address=$3
cd "$(dirname "$0")/../.."

# Tries something every few seconds, for ten minutes at most.
wait_for() {
  local what=$1
  shift
  for _ in $(seq 120); do
    if "$@"; then return; fi
    sleep "${PAUSE:-5}"
  done
  echo "Gave up waiting for $what." >&2
  exit 1
}

server_listens() {
  [ "$(aws ssm describe-instance-information \
    --filters "Key=InstanceIds,Values=$server" \
    --query 'InstanceInformationList[0].PingStatus' --output text)" = Online ]
}
echo "Waiting for the server"
wait_for "the server" server_listens

# The few files that the server needs besides the image travel inside the order.
files=$(tar -cz --exclude='*.test.mjs' \
  compose.yaml deploy/compose.demo.yaml deploy/compose.server.yaml deploy/server \
  tools/server.mjs tools/simulator | base64 -w 0)
order=$(jq -n --arg files "$files" --arg image "$image" --arg address "$address" '{
  commands: [
    "set -eu; umask 022",
    "cloud-init status --wait >/dev/null || true",
    "mkdir -p /opt/aegis && cd /opt/aegis",
    "rm -rf deploy tools",
    "echo \($files) | base64 -d | tar -xz --no-same-owner",
    "bash deploy/server/start.sh \($image | @sh) \($address | @sh)"
  ],
  executionTimeout: ["900"]
}')
id=$(aws ssm send-command --document-name AWS-RunShellScript --instance-ids "$server" \
  --parameters "$order" --query Command.CommandId --output text)

status=Pending
order_is_done() {
  # Right after sending, AWS may not know the order yet.
  status=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$server" \
    --query Status --output text 2>/dev/null || echo Pending)
  case $status in Pending | InProgress | Delayed) return 1 ;; esac
}
echo "Starting $image"
wait_for "the new version" order_is_done

aws ssm get-command-invocation --command-id "$id" --instance-id "$server" \
  --query '[StandardOutputContent, StandardErrorContent]' --output text
[ "$status" = Success ] || { echo "The server says: $status" >&2; exit 1; }
