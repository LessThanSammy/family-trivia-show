# 🎄 Stella's Family Trivia Show (`family-trivia-show`)

A multi-device, themeable, teams-focused family trivia game show driven by a **Master Google Sheet** (1 reusable `Themes` tab + many selectable Question Deck tabs), built with **React + Vite + TypeScript + Node.js + Socket.IO**.

---

## ✨ Features

### 3-Screen Real-Time Sync
- **📺 TV / Big Screen Display (`/tv/:roomCode`)** — Safe to cast to the living room TV (zero spoilers until reveal). Shows show title/theme animations, giant QR Code + 4-letter Room Code, custom team mascots, live question & speed feed, `"All Answers In!"` freeze, answer reveal with background explanation, animated Scoreboard every 3 rounds, TV-routed audio, and Final Podium.
- **🎙️ Host Controller (`/host/:roomCode`)** — Protected by a **Host PIN** (`HOST_PIN`, default `1234`). Full show controls (Start, Next, Pause, `+15s`, Reveal, Skip, Lock Room, Auto-Reveal toggle), private Answer Key & Host Notes, Short-Answer grading (`Correct / Partial / Wrong`), Manual Score Override (with `"Are you sure?"` safety guard), Host Soundboard (with realistic multi-clap studio applause), Chat moderation, and a private **Final Review Gate** before publishing the Final Podium.
- **📱 Team Phone View (`/play/:roomCode`)** — Zero installs or accounts. Join via QR/code, build a custom **Kahoot-style Animal Mascot** (10 core animals + seasonal Reindeer & Turkey, 6 accessories including a theme-rotating Seasonal Hat, 6 sleeved/detailed outfits, and unique animal + unique theme color locks), buzz in on Multiple Choice / True-False / Short Answer / Picture-Emoji / Final Wager questions, unlock post-answer chat & live standings, and bounce your mascot live on TV with 7 facial expressions + confetti!

### 🎨 Theme Studio (`Themes` Tab Only) & 📝 Question Editor Modal
- **🎨 Theme Studio (2 Tabs — `Themes` Tab Only)**:
  - **Live 16:9 TV Theme Preview** as you edit.
  - **Tab 1 — Themes, Style & Team Colors**: Built-in Presets vs. Custom Themes, Save & Sync in-place, Save as New Theme, `+ New Custom Theme`, Delete with confirm, Reset Preset, **Export / Import `family-trivia-themes.json`**, Show Title & Subtitle, Display Fonts, Primary / Surface / Accent / Highlight colors, Animated Overlays (`Snow`, `Leaves`, `Confetti`, `Studio Glow`), and **Team Colors (`team_colors`)** editor.
  - **Tab 2 — Show Logo & Contest Background**: Slot-first Show Logo (emoji or photo/GIF) and Contest-Wide TV Background.
- **📝 Question Editor Modal (Active Question Deck Tab — Full CRUD)**:
  - **Live 16:9 TV Question Mini-Preview** at the top.
  - **Add, Edit, Delete & Reorder** questions (`Q1`–`QN`), editing all 16 Question Deck columns (Type, Round, Timer, Question, Options A–D, Correct Answer, Answer Explanation, Private Host Note, Double Points, Final Wager, Family Insider).
  - **Clue Media & Per-Question TV Background** via the shared **16:9 Media Picker** (Wikimedia Commons search, Paste URL, or Upload from Computer — uploaded images are automatically hosted in a `Family Trivia Images` folder in Google Drive via Apps Script).

### 📊 Master Google Sheet & AI Fact-Checker
- Maintain **ONE Master Google Sheet** in Google Drive:
  - **`Themes` Tab** (1 row per theme — reusable across every trivia night)
  - **Many Question Deck Tabs** (e.g., `Christmas 2026`, `Thanksgiving 2026`, `Family Classics`) — every non-`Themes` tab automatically appears in the Host screen's **Deck Switcher**, and Stella can mix & match any question deck with any theme!
  - All edits in Theme Studio and Question Editor persist locally (`data/themes.json`, `data/decks.json`) and **auto-sync back to Google Sheets on Save** once the webhook is configured.
- **Gemini AI Fact-Check**: Verifies every non-`family_insider` question, answer, *and* `answer_explanation` server-side via `gemini-2.5-flash` with 1-click **Accept Suggested Fix** or **Keep Mine**.

### 🏆 Scoring Formula
```text
Round Points = (Base + Speed Bonus + Streak Bonus) × Multiplier
```
- **Base**: `1,000` pts (Correct) · `500` pts (Partial) · `0` pts (Wrong)
- **Speed Bonus**: `round(200 × remainingTime / totalTime)` (up to `+200` pts)
- **Automatic Win Streak**: `+150 × (streak - 1)` starting at 2x streak (capped at `+600` pts)
- **Double Points**: `2×` when `double_points = TRUE`
- **Final Wager**: `+wager` if Correct / `-wager` if Wrong (wager `0` up to current score)

---

## 🚀 Quick Start (Local MacBook)

### 1-Click Launch (Recommended for Stella)
Double-click **`Start Trivia Show.command`** in Finder. It automatically starts the server and opens a **new Google Chrome window** directly to the Host page (`http://localhost:5173/host`).
- **Put it on the Desktop**: Right-click `Start Trivia Show.command` → **Make Alias** → drag the alias to the Desktop (you can rename it to *Stella's Trivia Show*).
- **First-time Mac security prompt**: If macOS blocks it on the first double-click, right-click → **Open** → **Open** once and macOS will remember it.
- **To stop**: Just close the Terminal window when the show is over.

### Terminal Commands (Dev)
```bash
cd ~/projects/family-trivia-show
git pull origin main
pnpm install
cp .env.example .env   # First time only (.env is gitignored so secrets stay local)
pnpm dev
```

- **App & Home**: `http://localhost:5173`
- **Built-in Multi-Screen Simulator**: `http://localhost:5173/sim` (TV + Host + 2 Team Phones side-by-side + **Spawn Bot Team**)
- **Standalone Zero-Server Safari Simulator**: `open -a Safari docs/family_trivia_simulator.html`
- **Production Build**: `pnpm build && pnpm start`

### 💻 Chromebook (Personal Chromebook via ChromeOS Linux)
Run locally with a **1-click shelf icon** (`Stella's Trivia Show`) and single-port mode (`3001`) — see the full step-by-step guide in [`CHROMEBOOK.md`](./CHROMEBOOK.md):
```bash
./chromebook/setup-chromebook.sh    # One-time setup (installs Node/pnpm, builds app, adds Launcher icon)
./chromebook/start-trivia-show.sh   # Launch Host on http://localhost:3001/host
./chromebook/update-trivia-show.sh  # Pull latest GitHub updates & rebuild
```

---

## 🔄 Two-Way Google Sheet Sync & `.env` Setup (2 Minutes)

`.env` is gitignored so your secrets never get committed to GitHub. Create it once from `.env.example` (`cp .env.example .env`) — the server automatically loads `.env` on startup.

1. Open **Stella's Family Trivia Show** in Google Sheets → **Extensions → Apps Script**.
2. Paste the entire contents of [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) into `Code.gs` and click **Save**.
3. Change `SHARED_SECRET` at the top of `Code.gs` to any secret phrase you choose.
4. Click **Deploy → New deployment → Web app**:
   - **Execute as**: *Me*
   - **Who has access**: *Anyone*
5. Approve the **Google Sheets + Google Drive** permissions prompt (Drive access is used to save uploaded images into a `Family Trivia Images` folder and write clean URLs into Sheet cells).
6. Copy the **Web app URL** and add it to your local `.env`:
   ```env
   MASTER_SHEET_URL=https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit
   SHEET_WEBHOOK_URL=https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec
   SHEET_WEBHOOK_SECRET=your-matching-secret
   ```
7. Restart `pnpm dev`. Saving in **Theme Studio** or **Question Editor** (or clicking **☁️ Push to Google Sheet**) will now sync straight back to Stella's Google Sheet!

---

## ☁️ Free Cloud Deploy (Render.com)

This repo includes [`render.yaml`](./render.yaml), [`Dockerfile`](./Dockerfile), and full step-by-step instructions in [`DEPLOY.md`](./DEPLOY.md).

1. Connect this GitHub repo as a **Web Service** on [Render.com](https://render.com) (free tier).
2. Set your environment variables:
   - `HOST_PIN` — Stella's secret PIN to unlock `/host`
   - `MASTER_SHEET_URL` — Shareable Google Sheet URL (*Anyone with the link can view*) to auto-load all themes and question decks on startup
   - `SHEET_WEBHOOK_URL` & `SHEET_WEBHOOK_SECRET` *(optional)* — Enable live write-back & Drive image hosting from the deployed app
   - `GEMINI_API_KEY` *(optional)* — Free key from [Google AI Studio](https://aistudio.google.com/apikey) for live AI Fact-Checking
   - `ALLOWED_IPS` *(optional)* — Comma-separated IP allowlist
3. Cast `/tv/:roomCode` to the living room TV, open `/host/:roomCode` on Stella's laptop/iPad, and have family teams scan the QR code on their phones!
