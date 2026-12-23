#!/usr/bin/env bash
# Starts OtterBrain for local development: Docker -> local Supabase -> Next.js dev server.
#   ./build.sh            start everything (safe to run again)
#   PORT=4000 ./build.sh  use another port
# Stop with ./stop.sh. Logs: .kaki/dev.log
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-3210}"
RUN_DIR=".kaki"
PID_FILE="$RUN_DIR/dev.pid"
LOG_FILE="$RUN_DIR/dev.log"
ENV_FILE=".env.local"
mkdir -p "$RUN_DIR"

say() { printf '\033[1;36m▸\033[0m %s\n' "$*"; }
fail() { printf '\033[1;31m✗\033[0m %s\n' "$*" >&2; exit 1; }

# 1. Docker
if ! docker info >/dev/null 2>&1; then
  say "Starting Docker…"
  open -a Docker 2>/dev/null || fail "Docker isn't running. Install or start it, then try again."
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || fail "Docker didn't start. Open Docker Desktop and try again."
fi

# 2. Dependencies (only when missing)
if [ ! -d node_modules ]; then
  say "Installing packages…"
  npm install
fi
# Native CSS tools sometimes miss their platform build; add it if the build can't load it.
if [ "$(uname)" = Darwin ] && ! node -e "require('lightningcss')" >/dev/null 2>&1; then
  say "Adding native CSS packages…"
  npm install --no-save --force lightningcss-darwin-x64@1.32.0 @tailwindcss/oxide-darwin-x64@4.3.3 >/dev/null
fi

# 3. Local Supabase (applies supabase/migrations on first start)
say "Starting local Supabase…"
npx -y supabase@latest start >/dev/null || fail "Supabase didn't start. Run 'npx supabase start' to see why."

# 4. Keep the Supabase keys in .env.local in step with the local stack; other lines are left alone.
STATUS="$(npx -y supabase@latest status -o env 2>/dev/null)"
val() { printf '%s\n' "$STATUS" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p" | head -1; }
SB_URL="$(val API_URL)"; SB_PUB="$(val PUBLISHABLE_KEY)"; SB_SECRET="$(val SECRET_KEY)"
[ -n "$SB_URL" ] && [ -n "$SB_PUB" ] && [ -n "$SB_SECRET" ] || fail "Couldn't read the local Supabase keys."
touch "$ENV_FILE"; chmod 600 "$ENV_FILE"
set_env() {
  local key="$1" value="$2" tmp
  tmp="$(mktemp)"
  grep -v "^$key=" "$ENV_FILE" > "$tmp" || true
  printf '%s=%s\n' "$key" "$value" >> "$tmp"
  mv "$tmp" "$ENV_FILE"; chmod 600 "$ENV_FILE"
}
set_env NEXT_PUBLIC_SUPABASE_URL "$SB_URL"
set_env NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY "$SB_PUB"
set_env SUPABASE_SECRET_KEY "$SB_SECRET"
grep -q '^AI_API_KEY=.\+' "$ENV_FILE" || say "No AI_API_KEY in $ENV_FILE: OtterBrain will run in demo mode."

# 5. Dev server
if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  say "Dev server already running (pid $(cat "$PID_FILE"))."
else
  if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    fail "Port $PORT is busy with another program. Stop it, or run PORT=4000 ./build.sh"
  fi
  say "Starting the dev server on port ${PORT}…"
  PORT="$PORT" nohup npm run dev > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"
  for _ in $(seq 1 60); do
    curl -s -o /dev/null "http://localhost:$PORT" && break
    kill -0 "$(cat "$PID_FILE")" 2>/dev/null || fail "Dev server stopped. See $LOG_FILE"
    sleep 1
  done
  curl -s -o /dev/null "http://localhost:$PORT" || fail "Dev server didn't answer. See $LOG_FILE"
fi

LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | cut -d" " -f1 || true)"
cat <<EOF

  OtterBrain    http://localhost:$PORT${LAN_IP:+   (phone: http://$LAN_IP:$PORT)}
  Sign-in mail  http://127.0.0.1:54324
  Database      http://127.0.0.1:54323
  Logs          $LOG_FILE
  Stop          ./stop.sh

EOF
