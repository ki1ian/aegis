#!/bin/bash
# Runs once, as root, when the demo's server starts for the first time.
set -euxo pipefail

# Docker would otherwise keep every line that a container ever wrote.
mkdir -p /etc/docker
echo '{"log-driver": "local", "log-opts": {"max-size": "10m", "max-file": "3"}}' >/etc/docker/daemon.json

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y docker.io docker-compose-v2 amazon-ecr-credential-helper

# Takes orders from AWS, so that the server needs no open port for it. Usually it is there already.
snap list amazon-ssm-agent || snap install amazon-ssm-agent --classic
