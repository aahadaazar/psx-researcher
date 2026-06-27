#!/usr/bin/env bash
set -euo pipefail

RUN_MIGRATIONS=false
for arg in "$@"; do
  case "$arg" in
    --run-migrations|-m)
      RUN_MIGRATIONS=true
      ;;
    *)
      echo "Unknown argument: $arg"
      echo "Usage: ./start.sh [--run-migrations|-m]"
      exit 1
      ;;
  esac
done

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: required command '$1' is not available in PATH." >&2
    exit 1
  fi
}

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

[[ -d "$BACKEND_DIR" ]] || { echo "Error: missing backend directory: $BACKEND_DIR" >&2; exit 1; }
[[ -d "$FRONTEND_DIR" ]] || { echo "Error: missing frontend directory: $FRONTEND_DIR" >&2; exit 1; }

require_cmd uv
require_cmd npm

if [[ ! -f "$BACKEND_DIR/.env" ]]; then
  echo "Warning: missing backend/.env. Copy backend/.env.example to backend/.env and configure it first."
fi

if [[ ! -f "$FRONTEND_DIR/.env.local" ]]; then
  echo "Warning: missing frontend/.env.local. Copy frontend/.env.example to frontend/.env.local and configure it first."
fi

if [[ "$RUN_MIGRATIONS" == true ]]; then
  echo "Running backend migrations (alembic upgrade head)..."
  uv run --directory "$BACKEND_DIR" alembic upgrade head
fi

echo "Starting backend on http://localhost:8000 ..."
(
  cd "$BACKEND_DIR"
  uv run serve
) &
BACKEND_PID=$!

echo "Starting frontend on http://localhost:3000 ..."
(
  cd "$FRONTEND_DIR"
  npm run dev
) &
FRONTEND_PID=$!

cleanup() {
  echo
  echo "Stopping services..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}

trap cleanup INT TERM

wait -n "$BACKEND_PID" "$FRONTEND_PID"
EXIT_CODE=$?

cleanup
exit "$EXIT_CODE"
