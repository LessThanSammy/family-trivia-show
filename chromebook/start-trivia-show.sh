#!/usr/bin/env bash
set -euo pipefail

# Resolve the real directory of this script
SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
REPO_DIR="$(cd -P "$SCRIPT_DIR/.." >/dev/null 2>&1 && pwd)"
cd "$REPO_DIR"

# Ensure common Linux / Crostini Node & pnpm paths are on PATH
export PATH="$HOME/.local/share/pnpm:$HOME/.local/bin:$HOME/.volta/bin:$HOME/.nodenv/shims:/usr/local/bin:$PATH"

if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --shell bash)" >/dev/null 2>&1 || true
fi

# Load PORT from .env if set (defaults to 3001)
PORT_NUM="3001"
if [ -f "$REPO_DIR/.env" ]; then
  ENV_PORT="$(grep -E '^PORT=' "$REPO_DIR/.env" | tail -n 1 | cut -d '=' -f 2- | tr -d '[:space:]"'"'" || true)"
  if [ -n "$ENV_PORT" ]; then
    PORT_NUM="$ENV_PORT"
  fi
fi

HOST_URL="http://localhost:${PORT_NUM}/host"
HEALTH_URL="http://localhost:${PORT_NUM}/api/health"

open_chrome_host() {
  # On ChromeOS Linux (Crostini), garcon-url-handler opens the native ChromeOS Chrome browser!
  if command -v garcon-url-handler >/dev/null 2>&1; then
    garcon-url-handler "$HOST_URL" >/dev/null 2>&1 &
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$HOST_URL" >/dev/null 2>&1 &
  else
    echo "Open this link in Chrome: $HOST_URL"
  fi
}

clear || true
echo "=================================================="
echo "  Stella's Family Trivia Show (Chromebook)"
echo "=================================================="
echo ""

# Check if already running (e.g. accidental double-click)
if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
  echo "The trivia server is already running!"
  echo "Opening Chrome to: $HOST_URL"
  open_chrome_host
  sleep 2
  exit 0
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "ERROR: Could not find 'pnpm' on this Chromebook."
  echo "Run ./chromebook/setup-chromebook.sh once to install everything."
  echo ""
  read -r -p "Press Enter to close..."
  exit 1
fi

if [ ! -d "$REPO_DIR/node_modules" ]; then
  echo "Installing packages..."
  pnpm install
  echo ""
fi

if [ ! -f "$REPO_DIR/dist/index.html" ]; then
  echo "Building app for fast Chromebook mode (single port ${PORT_NUM})..."
  pnpm build
  echo ""
fi

echo "Starting Stella's Family Trivia Show on port ${PORT_NUM}..."
echo ""

SERVER_PID=""
cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    echo ""
    echo "Stopping Stella's Family Trivia Show..."
    pkill -P "$SERVER_PID" 2>/dev/null || true
    kill "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup INT TERM EXIT

NODE_ENV=production PORT="$PORT_NUM" pnpm start &
SERVER_PID=$!

# Wait until server is ready
READY=0
for _ in $(seq 1 60); do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo ""
    echo "ERROR: The server stopped unexpectedly. See messages above."
    echo ""
    read -r -p "Press Enter to close..."
    exit 1
  fi
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.5
done

if [ "$READY" -eq 1 ]; then
  echo ""
  echo "=================================================="
  echo "  READY! Opening Chrome to Host Page..."
  echo "  Host:      $HOST_URL"
  echo "  Simulator: http://localhost:${PORT_NUM}/sim"
  echo ""
  echo "  Phone QR tip (Chromebook):"
  echo "  Make sure port ${PORT_NUM} (TCP) is forwarded in"
  echo "  ChromeOS Settings -> Linux -> Port forwarding."
  echo ""
  echo "  Keep this window open while playing."
  echo "  Close this window (or press Ctrl+C) to stop."
  echo "=================================================="
  echo ""
  open_chrome_host
else
  echo ""
  echo "Server is taking longer than expected to start."
  echo "Once it finishes, open: $HOST_URL"
fi

wait "$SERVER_PID"
