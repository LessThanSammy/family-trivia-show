# 💻 Running Stella's Family Trivia Show on a Chromebook

This guide sets up **Stella's Family Trivia Show** to run **100% locally** on a personal Chromebook using ChromeOS's built-in **Linux development environment (Crostini)** — complete with a **1-click shelf icon** for Stella and live phone QR code joining over home Wi-Fi.

> **Why single-port mode (`3001`)?** On Chromebook, [`chromebook/start-trivia-show.sh`](./chromebook/start-trivia-show.sh) runs the lightweight production build on a single port (`3001`) instead of Vite dev mode. That uses far less RAM/battery and means you only need to forward **one port** in ChromeOS Settings.

---

## One-Time Setup (~5 Minutes)

### Step 1: Turn on Linux on the Chromebook
1. Open ChromeOS **Settings** → **About ChromeOS** → **Developers** (on older ChromeOS: **Settings → Advanced → Developers**).
2. Next to **Linux development environment**, click **Turn on** and follow the prompts (default 10 GB disk size is plenty).
3. Once finished, a **Terminal** window (`penguin`) opens automatically.

### Step 2: Clone the Repo & Run the Setup Script
In the Chromebook **Terminal** window, run:

```bash
sudo apt-get update && sudo apt-get install -y git
mkdir -p ~/projects
cd ~/projects
git clone https://github.com/LessThanSammy/family-trivia-show.git
cd family-trivia-show
./chromebook/setup-chromebook.sh
```

What `setup-chromebook.sh` does automatically:
- Installs **Node.js 22 LTS** and **pnpm** (if not already installed)
- Runs `pnpm install` and `pnpm build`
- Creates `.env` from `.env.example` (if missing)
- Installs a native **Stella's Trivia Show** app icon inside **App Launcher → Linux apps**

### Step 3: Copy Your `.env` Settings (Google Sheet + PIN + AI)
Open `.env` in the Chromebook terminal (`nano .env`) and paste the same values from your MacBook's `.env`:

```env
HOST_PIN=1234
MASTER_SHEET_URL=https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit
SHEET_WEBHOOK_URL=https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec
SHEET_WEBHOOK_SECRET=your-matching-secret
GEMINI_API_KEY=your-optional-gemini-key
PORT=3001
```

Save and exit `nano` (`Ctrl+O`, `Enter`, `Ctrl+X`).

### Step 4: Forward Port `3001` So Family Phones Can Join
ChromeOS Linux runs inside a secure container, so you enable one port-forward rule once so phones on your home Wi-Fi can reach the trivia server:

1. Open ChromeOS **Settings** → **About ChromeOS** → **Developers** → **Linux development environment** → **Port forwarding**.
2. Click **Add port**:
   - **Port number**: `3001`
   - **Protocol**: `TCP`
   - **Label**: `Trivia Show`
3. Toggle the switch **ON** next to port `3001`.

### Step 5: Pin the App Icon to Stella's Shelf
1. Press the **Search / Launcher** key on the Chromebook → open the **Linux apps** folder.
2. Right-click **Stella's Trivia Show** → **Pin to shelf**.

---

## 🎬 Game Night on the Chromebook (For Stella!)

1. Click **Stella's Trivia Show** on the Chromebook shelf.
   - A small Terminal window opens, starts the server, and automatically opens Chrome directly to **`http://localhost:3001/host`**.
2. **Set Chromebook Wi-Fi IP (first time or if your router IP changes):**
   - Click the **Wi-Fi icon** in the bottom-right corner of the Chromebook → click your home Wi-Fi network → note the **IP address** (e.g., `192.168.1.42`).
   - Paste it into the **📶 Chromebook Wi-Fi IP (for Phone QR)** box in the Host Lobby and click **Save IP**.
   - The app saves it and updates the TV QR code live — family phones can now scan the TV screen directly!
3. Click **Open TV Screen** and cast that tab to the living room TV (**Chrome menu ⋮ → Cast, save, and share → Cast...**, or connect HDMI).
4. **Built-in Simulator**: Open `http://localhost:3001/sim` anytime to practice solo with simulated phones.
5. **When the show is over**: Just close the Terminal window to stop the server cleanly.

---

## 🔄 Pulling Updates onto the Chromebook

Whenever new features are pushed to GitHub, open the Chromebook Terminal and run:

```bash
cd ~/projects/family-trivia-show && ./chromebook/update-trivia-show.sh
```

---

## Troubleshooting

- **Phones say "Can't reach this page" when scanning the QR code:**
  1. Check ChromeOS **Settings → Linux → Port forwarding** and confirm port **`3001` (TCP)** is toggled **ON** (ChromeOS sometimes toggles port forwarding off after a Chromebook reboot).
  2. Check that the IP in the Host Lobby's **📶 Chromebook Wi-Fi IP** box matches the Chromebook's current Wi-Fi IP (click Wi-Fi in bottom-right tray → network name → IP address).
  3. Make sure the phones and Chromebook are on the **same Wi-Fi network** (not Guest Wi-Fi).
- **App icon doesn't appear in Linux apps immediately:** Wait ~10 seconds or restart the Linux container once (right-click Terminal icon on shelf → *Shut down Linux*).
