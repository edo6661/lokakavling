#!/usr/bin/env bash
# Daily demo wipe+seed for the LokaKavling portfolio homeserver.
# Host timezone is UTC; 20:00 UTC = 03:00 WIB.
set -euo pipefail

APP_DIR="${APP_DIR:-/home/fendi/my-apps/lokakavling}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"
LOG_DIR="${APP_DIR}/logs"
mkdir -p "${LOG_DIR}"
LOG_FILE="${LOG_DIR}/demo-daily-reset.$(TZ=Asia/Jakarta date +%Y%m%d).log"

{
  echo "==== $(date -u +%FT%TZ) demo reset start ===="
  cd "${APP_DIR}"
  docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T backend npm run demo:reset
  echo "==== $(date -u +%FT%TZ) demo reset done ===="
} >>"${LOG_FILE}" 2>&1
