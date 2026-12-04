# 🎄 Stella's Family Trivia Show (`family-trivia-show`)

A multi-device, themeable, teams-focused live trivia game show driven by a **Master Google Sheet** (1 reusable `Themes` tab + many selectable Question Deck tabs), built with **React + Vite + TypeScript + Node.js + Socket.IO**.

Works equally well for **family game nights** (living room TV + phones) and **hybrid team events / quarterly town halls** (conference room screen + Zoom/Teams/Meet screen-share + remote & in-room phones).

---

## 📸 Screenshots

### 📺 TV / Big Screen Display (`/tv/:roomCode`) — Safe to Cast or Screen-Share

| Lobby (Giant QR Code + Live Mascots) | Live Question (Broadcast Timer + Speed Feed) |
| --- | --- |
| ![TV Lobby](./docs/screenshots/tv-lobby.png) | ![TV Live Question](./docs/screenshots/tv-question.png) |

**Answer Reveal Spotlight & "Did You Know?" Ribbon:**
![TV Answer Reveal](./docs/screenshots/tv-reveal.png)

### 🎙️ Private Host Controller (`/host`) & 📱 Team Phone View (`/play/:roomCode`)

| Host Controller (PIN-Protected, Answer Key & Soundboard) | Team Phone: Mascot Builder | Team Phone: Live Buzzer & TV Reactions |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/host-controller.png" alt="Host Controller" width="480" /> | <img src="./docs/screenshots/player-avatar.png" alt="Team Phone Avatar Builder" width="210" /> | <img src="./docs/screenshots/player-buzzer.png" alt="Team Phone Buzzer" width="210" /> |

### 🎨 Theme Studio & 📝 Question Editor (Live 16:9 Previews + Google Sheet Sync)

| Theme Studio (`Themes` Tab) | Question Editor (Active Question Deck Tab) |
| --- | --- |
| ![Theme Studio](./docs/screenshots/theme-studio.png) | ![Question Editor](./docs/screenshots/question-editor.png) |

---

## ✨ Features

### 3-Screen Real-Time Sync
- **📺 TV / Big Screen Display (`/tv/:roomCode`)** — Safe to cast to a living room TV or share over Zoom/Teams/Meet (zero spoilers until reveal). Features a locked 16:9 broadcast layout, giant QR Code + 4-letter Room Code, live TV Text Size (`Normal / Large / XL`), optional 2–5s clean photo intro, custom team mascots, live speed feed, `"All Answers In!"` freeze, emerald spotlight Answer Reveal with *"Did You Know?"* explanation ribbon, animated Scoreboard every 3 rounds, TV-routed audio, and Final Podium.
- **🎙️ Host Controller (`/host/:roomCode`)** — Protected by a **Host PIN** (`HOST_PIN`, default `1234`). Full show controls (Start, Next, Pause, `+15s`, Reveal, Skip, Lock Room, Reset/End Game, Remove Team, Auto-Reveal toggle, Review Prior Question), private Answer Key & Host Notes, Short-Answer grading (`Correct / Partial / Wrong`), Final Wager review/override gate, Manual Score Override (with `"Are you sure?"` guard), Host Soundboard (with realistic multi-clap studio applause), Chat moderation, and a private **Final Review Gate** before publishing the Final Podium.
- **📱 Team Phone View (`/play/:roomCode`)** — Zero installs or accounts. Join via QR/code (with seamless rejoin if a phone refreshes), build a custom **Kahoot-style Animal Mascot** (10 core animals + seasonal Reindeer & Turkey, 6 accessories including a theme-rotating Seasonal Hat, 6 detailed outfits, and unique animal + unique theme color locks), buzz in on Multiple Choice / True-False / Short Answer / Picture-Emoji / Final Wager questions, unlock post-answer chat & live standings, and react live on TV with 7 facial expressions + confetti!

### 🎨 Theme Studio (`Themes` Tab Only) & 📝 Question Editor Modal
- **🎨 Theme Studio (2 Tabs — `Themes` Tab Only)**: Live 16:9 TV preview, Built-in Presets vs. Custom Themes, Save & Sync in-place, Save as New Theme, Export/Import JSON, Show Title & Subtitle, Display Fonts, Primary/Surface/Accent/Highlight colors, Animated Overlays (`Snow`, `Leaves`, `Confetti`, `Studio Glow`), **Team Colors (`team_colors`)**, Show Logo, and Contest-Wide TV Background.
- **📝 Question Editor Modal (Active Question Deck Tab — Full CRUD)**: Live 16:9 TV Question preview, Add/Edit/Delete/Reorder questions (`Q1`–`QN`), Clue Media & Per-Question TV Background via the shared **16:9 Media Picker** (Wikimedia Commons search, Paste URL, or Upload from Computer with automatic Google Drive hosting via Apps Script), and inline **✨ Verify with AI** fact-checking.

---

## 📊 Master Google Sheet Examples

Maintain **ONE Master Google Sheet** in Google Drive with a reusable `Themes` tab plus as many Question Deck tabs as you want (e.g., `Christmas 2026`, `Q4 Town Hall`, `Family Classics`).

### Example `Themes` Tab Row
| `theme_id` | `theme_name` | `show_title` | `subtitle` | `logo_emoji` | `bg_primary` | `accent` | `background_style` | `team_colors` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `christmas` | `Christmas` | `Stella's Christmas Trivia` | `Cozy Holiday Family Showdown` | `🎄` | `#132a1e` | `#c8342b` | `snow` | `#15803d,#c8342b,#f3f4f6,#94a3b8,#d99b26` |
| `townhall` | `Q4 Town Hall` | `Data Engineering Trivia` | `Q4 Hybrid All-Hands Showdown` | `🚀` | `#0f172a` | `#2563eb` | `confetti` | `#2563eb,#10b981,#f59e0b,#ec4899,#8b5cf6` |

### Example Question Deck Tab Rows (`Christmas 2026` or `Q4 Town Hall`)
| `round` | `type` | `timer_sec` | `question` | `option_a` | `option_b` | `option_c` | `option_d` | `correct_answer` | `answer_explanation` | `double_points` | `final_wager` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `1` | `mc` | `25` | `Which department store created Rudolph in 1939?` | `Macy's` | `Montgomery Ward` | `Sears` | `Bloomingdale's` | `Montgomery Ward` | `Copywriter Robert L. May wrote Rudolph as a 1939 giveaway book.` | `FALSE` | `FALSE` |
| `2` | `tf` | `15` | `"Jingle Bells" was originally written for Thanksgiving.` | `True` | `False` | | | `True` | `James Lord Pierpont published it in 1857 for Thanksgiving.` | `FALSE` | `FALSE` |
| `3` | `short` | `30` | `What was our highest-volume pipeline this quarter?` | | | | | `Clickstream Events` | `Processed 4.2B events/day with 99.98% SLA!` | `TRUE` | `FALSE` |

---

## 🏆 Scoring Formula & Example

```text
Round Points = (Base + Speed Bonus + Streak Bonus) × Multiplier
```
- **Base**: `1,000` pts (Correct) · `500` pts (Partial) · `0` pts (Wrong)
- **Speed Bonus**: `round(200 × remainingTime / totalTime)` (up to `+200` pts)
- **Automatic Win Streak**: `+150 × (streak - 1)` starting at 2x streak (capped at `+600` pts)
- **Double Points**: `2×` when `double_points = TRUE`
- **Final Wager**: `+wager` if Correct / `-wager` if Wrong (wager `0` up to current score)

**Worked Example:** Team *Snow Cats* answers a `25s` Double Points question correctly in `3.5s` (`21.5s` remaining) on a `3x` win streak:
- Base: `1,000`
- Speed Bonus: `round(200 × 21.5 / 25)` = `+172`
- Streak Bonus (`3x`): `150 × (3 - 1)` = `+300`
- Double Points (`2×`): `(1,000 + 172 + 300) × 2` = **`+2,944 pts`**

---

## 🚀 Quick Start (Local)

### 🍎 MacBook — 1-Click Launch (Recommended for Stella)
Double-click **`Start Trivia Show.command`** in Finder. It automatically starts the server and opens a **new Google Chrome window** directly to the Host page (`http://localhost:5173/host`).
- **Put it on the Desktop**: Right-click `Start Trivia Show.command` → **Make Alias** → drag the alias to the Desktop (rename to *Stella's Trivia Show*).
- **First-time Mac security prompt**: Right-click → **Open** → **Open** once and macOS will remember it.
- **To stop**: Close the Terminal window when the show is over.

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
Run locally with a **1-click shelf icon** (`Stella's Trivia Show`) and lightweight single-port mode (`3001`) — see the full step-by-step guide in [`CHROMEBOOK.md`](./CHROMEBOOK.md):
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
7. Restart `pnpm dev`. Saving in **Theme Studio** or **Question Editor** (or clicking **☁️ Push to Google Sheet**) will now sync straight back to your Google Sheet!

---

## ☁️ Publishing for Public / Hybrid Events (Local + Remote)

Because this app runs as a single Node.js + Express + Socket.IO server (`Dockerfile` + `render.yaml` included), publishing it to HTTPS lets **in-room participants** (scanning the TV/projector QR code) and **remote participants** (scanning the QR on Zoom/Teams/Meet or clicking the link in chat) play together in real time with zero VPN or Wi-Fi restrictions.

- **Quick Cloud Deploy**: Connect this repo to **Render.com** (via [`render.yaml`](./render.yaml)), **Railway**, **Fly.io**, or **Google Cloud Run** (via [`Dockerfile`](./Dockerfile)). See [`DEPLOY.md`](./DEPLOY.md) for step-by-step instructions.
- **Required Env Vars**: `HOST_PIN`, `MASTER_SHEET_URL` (optional: `SHEET_WEBHOOK_URL`, `SHEET_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `ALLOWED_IPS`).
- **Important for Stateful WebSockets**: Run **1 instance** (single replica) during a live event since active room state lives in memory — a single small Node.js container easily handles **200–500+ concurrent players** over Socket.IO.
