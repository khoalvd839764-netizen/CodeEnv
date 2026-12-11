#!/usr/bin/env bash
set -euo pipefail

# Idempotently adds the target user to the `docker` group and enables/starts docker.service.
# Intended to be executed with elevated privileges (e.g. via `pkexec`) without storing passwords.

TARGET_USER="${1:-}"
if [ -z "$TARGET_USER" ]; then
  if [ -n "${PKEXEC_UID:-}" ]; then
    TARGET_USER="$(id -nu "$PKEXEC_UID")"
  elif [ -n "${SUDO_USER:-}" ]; then
    TARGET_USER="$SUDO_USER"
  else
    TARGET_USER="${USER:-$(id -un)}"
  fi
fi

if [ -z "$TARGET_USER" ] || [ "$TARGET_USER" = "root" ]; then
  echo "[setup_docker_group] Warning: target user is '$TARGET_USER'; skipping usermod for root." >&2
else
  if ! getent group docker >/dev/null 2>&1; then
    echo "[setup_docker_group] Creating 'docker' group..."
    groupadd docker
  fi

  if id -nG "$TARGET_USER" | tr ' ' '\n' | grep -qx "docker"; then
    echo "[setup_docker_group] User '$TARGET_USER' is already in the 'docker' group."
  else
    echo "[setup_docker_group] Adding user '$TARGET_USER' to 'docker' group..."
    usermod -aG docker "$TARGET_USER"
  fi
fi

if command -v systemctl >/dev/null 2>&1; then
  echo "[setup_docker_group] Enabling and starting docker.service..."
  systemctl enable --now docker.service
else
  echo "[setup_docker_group] systemctl not found; skipping service enablement." >&2
fi

echo "[setup_docker_group] Done. Note: '$TARGET_USER' may need to log out and back in (or run 'newgrp docker') for group changes to take effect."
