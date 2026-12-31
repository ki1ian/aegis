#!/bin/bash
# Starts a version of the demo on its server, or replaces the one that runs. Runs there, as root:
#   start.sh <image> <address of the demo, without https://>
set -euo pipefail

image=$1
address=$2
export HOME=/root
cd "$(dirname "$0")/../.."

# Lets Docker log in to the image store with the rights of this server, without a password.
mkdir -p "$HOME/.docker"
echo "{\"credHelpers\": {\"${image%%/*}\": \"ecr-login\"}}" >"$HOME/.docker/config.json"

# The secrets are made here, once, and never leave this server.
umask 077
if [ ! -f secrets.env ]; then
  printf 'DB_PASSWORD=%s\nAPI_KEY=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" >secrets.new
  mv secrets.new secrets.env
fi
{
  cat secrets.env
  echo "IMAGE=$image"
  echo "ALLOWED_HOSTS=$address"
  # So that plain "docker compose" in this folder means the demo.
  echo "COMPOSE_FILE=compose.yaml:deploy/compose.demo.yaml:deploy/compose.server.yaml"
} >.env

docker compose pull --quiet
docker compose up --detach --wait --wait-timeout 300 --remove-orphans
# The simulator does not notice by itself that its files are new.
docker compose restart simulator
docker image prune --all --force
