# Deploying `family-trivia-show` to the Cloud (Render.com)

> **Live Production URL**: `https://trivia.lessthansammy.com` (Cloudflare DNS CNAME → `family-trivia-show.onrender.com`, running on Render Free Tier, single instance, with `MASTER_SHEET_URL` configured and `ALLOWED_IPS` blank for open remote/cellular access).

Because `family-trivia-show` runs as a single Node.js + Socket.IO server serving both the React app and real-time WebSockets, deployment takes ~3 minutes and supports **both in-room and remote participants** simultaneously.

---

## Option 1 (Recommended): Render.com

1. Push this repo to GitHub (`family-trivia-show`).
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** → select your `family-trivia-show` repo.
3. Render automatically reads [`render.yaml`](./render.yaml) (with `/api/health` health checks) and prompts you for environment variables:
   - **`HOST_PIN`**: Pick a strong secret Host PIN (e.g., `2026` for family, or a 6-digit PIN for work events).
   - **`MASTER_SHEET_URL`**: Shareable Google Sheet URL (*Anyone with the link can view*) to auto-load all themes and question decks on startup.
   - **`SHEET_WEBHOOK_URL` & `SHEET_WEBHOOK_SECRET`** *(optional)*: Enable live write-back from Theme Studio & Question Editor back to your Google Sheet.
   - **`GEMINI_API_KEY`** *(optional)*: Free key from [Google AI Studio](https://aistudio.google.com/apikey) for live AI Fact-Checking. *(Leave blank for private work town halls if you don't want internal company questions sent to an external LLM.)*
   - **`ALLOWED_IPS`** *(optional)*: Leave blank so remote participants and cellular phones can join freely.
4. Click **Apply** — in ~2 minutes you'll have a live HTTPS URL (e.g. `https://family-trivia-show.onrender.com`).

> **Free Tier vs. \$7/mo Starter Plan for Work Town Halls:**
> - **Free Tier**: Great for family game nights and dry runs (spins down after 15 min of inactivity; wakes up in ~30s on first visit).
> - **Starter (\$7/mo — can downgrade right after your event)**: Zero cold starts and dedicated RAM/CPU — recommended for a live company town hall. Always keep **1 instance** (single replica) since live game rooms stay in memory; 1 instance easily handles **200–500 concurrent players**.

---

## 🏟️ Hybrid Work Town Hall Checklist (Local + Remote)

1. **Separate Work Sheet**: Point `MASTER_SHEET_URL` at a dedicated work Master Google Sheet (keep family & work trivia decks separate).
2. **Pre-Flight Check (10 min before)**:
   - Open `https://your-app.onrender.com/host` on your laptop and unlock with `HOST_PIN`.
   - In **Show Setup**, turn on **🏟️ Large Crowd / Town Hall Mode** (allows 10+ players to share animals & colors, and keeps the TV display cleanly showing Top 8/12 + Top 6 leaderboard).
   - Optionally uncheck **💬 Enable Post-Answer Team Chat** if you want to keep chat muted for a large all-hands.
3. **Share the TV Display (`/tv/:roomCode`)**:
   - Click **Open TV Screen** and put that tab on the **conference room TV/projector** AND **screen-share that same tab in Zoom / Teams / Google Meet** (share tab audio if you want remote folks to hear sound effects!).
   - Paste the join link (`https://your-app.onrender.com/play/ROOMCODE`) in the Zoom/Teams chat so remote participants can click directly, while in-room folks scan the giant QR code on the big screen.
4. **Fair Speed Bonuses Across Zoom Lag**: Questions and answer buttons are pushed directly to every player's phone/browser via WebSockets at the exact same millisecond — remote players are never disadvantaged by video screen-share lag!
5. **Lock Room**: Once everyone is in, click **🔒 Lock Room** on the Host screen and start the show.

---

## Option 2: Run Locally on MacBook or Chromebook

- **MacBook**: Double-click `Start Trivia Show.command` (or run `pnpm install && pnpm dev`).
- **Chromebook (Personal Chromebook via ChromeOS Linux)**: See [`CHROMEBOOK.md`](./CHROMEBOOK.md).
