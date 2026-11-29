#!/usr/bin/env bash
set -euo pipefail

# Resolve the real directory of this script (works even via symlinks or Finder aliases)
SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done
REPO_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
cd "$REPO_DIR"

# Ensure common macOS Node / pnpm / Homebrew locations are on PATH
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/Library/pnpm:$HOME/.local/share/pnpm:$HOME/.volta/bin:$HOME/.nodenv/shims:$HOME/.asdf/shims:$PATH"

# Load nvm or fnm if installed
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --shell bash)" >/dev/null 2>&1 || true
fi

HOST_URL="http://localhost:5173/host"

open_chrome_host() {
  if [ -d "/Applications/Google Chrome.app" ] || [ -d "$HOME/Applications/Google Chrome.app" ]; then
    open -na "Google Chrome" --args --new-window "$HOST_URL"
  else
    open "$HOST_URL"
  fi
}

clear
echo "=================================================="
echo "  Stella's Family Trivia Show"
echo "=================================================="
echo ""

# Check if already running (e.g. accidental double-click)
if curl -fsS "http://localhost:5173" >/dev/null 2>&1 && curl -fsS "http://localhost:3001/api/network-info" >/dev/null 2>&1; then
  echo "The trivia server is already running!"
  echo "Opening a new Chrome window to: $HOST_URL"
  open_chrome_host
  sleep 2
  exit 0
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "ERROR: Could not find 'pnpm' on your Mac."
  echo "Please ask Dad to check Node/pnpm installation."
  echo ""
  read -r -p "Press Enter to close..."
  exit 1
fi

if [ ! -d "$REPO_DIR/node_modules" ]; then
  echo "First-time setup: installing packages..."
  pnpm install
  echo ""
fi

echo "Starting the trivia show server..."
echo ""

SERVER_PID=""
cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    echo ""
    echo "Stopping Stella's Family Trivia Show..."
    # Kill child processes cleanly
    pkill -P "$SERVER_PID" 2>/dev/null || true
    kill "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup INT TERM EXIT

pnpm dev &
SERVER_PID=$!

# Wait until both backend (3001) and frontend (5173) are ready
READY=0
for _ in $(seq 1 60); do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo ""
    echo "ERROR: The server stopped unexpectedly. See messages above."
    echo ""
    read -r -p "Press Enter to close..."
    exit 1
  fi
  if curl -fsS "http://localhost:3001/api/network-info" >/dev/null 2>&1 && curl -fsS "http://localhost:5173" >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.5
done

if [ "$READY" -eq 1 ]; then
  echo ""
  echo "=================================================="
  echo "  READY! Opening Chrome to Host Page..."
  echo "  $HOST_URL"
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
