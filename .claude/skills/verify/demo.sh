#!/usr/bin/env bash
# OtterBrain in demo mode for checking changes: no Docker, no sign-in, no AI credit.
#   demo.sh start   dev server on :3211 (PORT to change)
#   demo.sh stop
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
PORT="${PORT:-3211}"
PID_FILE=".kaki/verify.pid"
LOG=".kaki/verify.log"

fail() { printf '✗ %s\n' "$*" >&2; exit 1; }
kill_tree() {
  local child
  for child in $(pgrep -P "$1" 2>/dev/null || true); do kill_tree "$child"; done
  kill "$1" 2>/dev/null || true
}

start() {
  mkdir -p .kaki
  if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then echo "Already running on :$PORT"; return; fi
  npm ls --depth=0 >/dev/null 2>&1 || { echo "Packages don't match the lockfile. Running npm ci."; npm ci --no-audit --no-fund >"$LOG" 2>&1 || fail "npm ci failed. Log: $LOG"; }
  # Empty values win over .env.local, which is what switches demo mode on.
  AI_API_KEY='' NEXT_PUBLIC_SUPABASE_URL='' PORT="$PORT" nohup npm run dev >"$LOG" 2>&1 &
  echo $! >"$PID_FILE"
  for _ in $(seq 60); do
    curl -sf -o /dev/null "http://localhost:$PORT/" && { echo "Ready: http://localhost:$PORT (demo mode)"; return; }
    kill -0 "$(cat "$PID_FILE")" 2>/dev/null || { rm -f "$PID_FILE"; tail -12 "$LOG" >&2; fail "Didn't start. Next.js allows one dev server per folder."; }
    sleep 1
  done
  tail -12 "$LOG" >&2
  fail "No answer on :$PORT"
}

stop() {
  [ -f "$PID_FILE" ] && kill_tree "$(cat "$PID_FILE")"
  rm -f "$PID_FILE"
  echo "Stopped."
}

case "${1:-}" in start) start ;; stop) stop ;; *) fail "Usage: $0 start|stop" ;; esac
