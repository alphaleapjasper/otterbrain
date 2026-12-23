#!/usr/bin/env bash
# Stops what ./build.sh started: the dev server and local Supabase.
# Docker itself keeps running (other projects may use it). Data in the local database is kept.
#   ./stop.sh          stop everything
#   ./stop.sh --reset  also wipe the local database (next ./build.sh starts fresh)
set -uo pipefail
cd "$(dirname "$0")"

PID_FILE=".kaki/dev.pid"
say() { printf '\033[1;36m▸\033[0m %s\n' "$*"; }

# Kill a process and everything it started (npm -> next -> workers).
kill_tree() {
  local pid="$1" child
  for child in $(pgrep -P "$pid" 2>/dev/null); do kill_tree "$child"; done
  kill "$pid" 2>/dev/null || true
}

if [ -f "$PID_FILE" ]; then
  PID="$(cat "$PID_FILE")"
  if kill -0 "$PID" 2>/dev/null; then
    say "Stopping the dev server (pid $PID)…"
    kill_tree "$PID"
    for _ in $(seq 1 10); do kill -0 "$PID" 2>/dev/null || break; sleep 0.5; done
    kill -0 "$PID" 2>/dev/null && kill -9 "$PID" 2>/dev/null
  else
    say "Dev server wasn't running."
  fi
  rm -f "$PID_FILE"
else
  say "No dev server started by ./build.sh."
fi

if docker info >/dev/null 2>&1; then
  if [ "${1:-}" = "--reset" ]; then
    say "Stopping local Supabase and wiping its data…"
    npx -y supabase@latest stop --no-backup >/dev/null 2>&1 || true
  else
    say "Stopping local Supabase (data is kept)…"
    npx -y supabase@latest stop >/dev/null 2>&1 || true
  fi
else
  say "Docker isn't running, so Supabase is already stopped."
fi

say "Stopped."
