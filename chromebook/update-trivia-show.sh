#!/usr/bin/env bash
set -euo pipefail

# Pull latest updates from GitHub and rebuild for Chromebook
SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
REPO_DIR="$(cd -P "$SCRIPT_DIR/.." >/dev/null 2>&1 && pwd)"
cd "$REPO_DIR"

export PATH="$HOME/.local/share/pnpm:$HOME/.local/bin:/usr/local/bin:$PATH"

echo "Pulling latest updates for Stella's Family Trivia Show..."
git pull --rebase origin main

echo "Updating dependencies..."
pnpm install

echo "Rebuilding Chromebook app..."
pnpm build

echo ""
echo "Done! Click 'Stella's Trivia Show' on your Chromebook shelf to launch."
