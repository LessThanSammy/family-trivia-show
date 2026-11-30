#!/usr/bin/env bash
set -euo pipefail

# One-time setup script for ChromeOS Linux (Crostini)
SOURCE="${BASH_SOURCE[0]}"
while [ -L "$SOURCE" ]; do
  DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
  SOURCE="$(readlink "$SOURCE")"
  [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" >/dev/null 2>&1 && pwd)"
REPO_DIR="$(cd -P "$SCRIPT_DIR/.." >/dev/null 2>&1 && pwd)"
cd "$REPO_DIR"

echo "=================================================="
echo "  Stella's Family Trivia Show — Chromebook Setup"
echo "=================================================="
echo ""

# 1. Ensure curl & ca-certificates exist
if ! command -v curl >/dev/null 2>&1; then
  echo "Installing curl..."
  sudo apt-get update
  sudo apt-get install -y curl ca-certificates
fi

# 2. Ensure Node.js 20+ (prefers Node 22 LTS)
NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if [ "$NODE_MAJOR" -lt 20 ]; then
    NEED_NODE=1
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  echo "Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
else
  echo "Node.js $(node -v) is already installed."
fi

# 3. Ensure pnpm is installed
if ! command -v pnpm >/dev/null 2>&1; then
  echo "Installing pnpm..."
  if command -v corepack >/dev/null 2>&1; then
    sudo corepack enable || true
    corepack prepare pnpm@latest --activate || sudo npm install -g pnpm
  else
    sudo npm install -g pnpm
  fi
else
  echo "pnpm $(pnpm -v) is already installed."
fi

# 4. Create .env from .env.example if missing
if [ ! -f "$REPO_DIR/.env" ]; then
  cp "$REPO_DIR/.env.example" "$REPO_DIR/.env"
  echo "Created .env from .env.example (edit .env to add your HOST_PIN, Google Sheet, and Gemini key)."
else
  echo ".env already exists (keeping your existing settings)."
fi

# 5. Install dependencies and build production bundle
echo ""
echo "Installing app dependencies..."
pnpm install

echo ""
echo "Building app for fast single-port Chromebook mode..."
pnpm build

# 6. Make scripts executable
chmod +x "$REPO_DIR/chromebook/start-trivia-show.sh" \
         "$REPO_DIR/chromebook/update-trivia-show.sh" \
         "$REPO_DIR/chromebook/setup-chromebook.sh"

# 7. Install native ChromeOS App Launcher shortcut ("Linux apps" folder)
APPS_DIR="$HOME/.local/share/applications"
mkdir -p "$APPS_DIR"
DESKTOP_FILE="$APPS_DIR/stellas-trivia-show.desktop"

cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Type=Application
Name=Stella's Trivia Show
Comment=Launch Stella's Family Trivia Show on this Chromebook
Exec=bash -lc '"${REPO_DIR}/chromebook/start-trivia-show.sh"'
Icon=${REPO_DIR}/chromebook/trivia-icon.svg
Terminal=true
Categories=Game;Utility;
StartupNotify=true
EOF

chmod +x "$DESKTOP_FILE"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

echo ""
echo "=================================================="
echo "  Setup Complete!"
echo "=================================================="
echo ""
echo "Next steps:"
echo "  1. Edit .env with your HOST_PIN, MASTER_SHEET_URL, SHEET_WEBHOOK_URL, etc."
echo "  2. In ChromeOS Settings -> About ChromeOS -> Developers -> Linux -> Port forwarding:"
echo "     Add port 3001 (TCP) so family phones on Wi-Fi can scan the QR code."
echo "  3. Open the Chromebook App Launcher -> Linux apps -> right-click"
echo "     'Stella's Trivia Show' -> Pin to shelf!"
echo ""
echo "To launch right now from terminal, run:"
echo "  ./chromebook/start-trivia-show.sh"
echo ""
