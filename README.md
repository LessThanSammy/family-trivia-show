# 🎄 Stella's Family Trivia Show (`family-trivia-show`)

A multi-device, themeable, teams-focused family trivia game show driven by a **Master Google Sheet** (1 reusable `Themes` tab + many selectable Question Deck tabs), built with **React + Vite + TypeScript + Node.js + Socket.IO**.

---

## ✨ Features

### 3-Screen Real-Time Sync
- **📺 TV / Big Screen Display (`/tv/:roomCode`)** — Safe to cast to the living room TV (zero spoilers until reveal). Shows show title/theme animations, giant QR Code + 4-letter Room Code, custom team mascots, live question & speed feed, `"All Answers In!"` freeze, answer reveal with background explanation, animated Scoreboard every 3 rounds, TV-routed audio, and Final Podium.
- **🎙️ Host Controller (`/host/:roomCode`)** — Protected by a **Host PIN** (`HOST_PIN`, default `1234`). Full show controls (Start, Next, Pause, `+15s`, Reveal, Skip, Lock Room, Auto-Reveal toggle), private Answer Key & Host Notes, Short-Answer grading (`Correct / Partial / Wrong`), Manual Score Override (with `"Are you sure?"` safety guard), Host Soundboard (with realistic multi-clap studio applause), Chat moderation, and a private **Final Review Gate** before publishing the Final Podium.
- **📱 Team Phone View (`/play/:roomCode`)** — Zero installs or accounts. Join via QR/code, build a custom **Kahoot-style Animal Mascot** (10 core animals + seasonal Reindeer & Turkey, 6 accessories including a theme-rotating Seasonal Hat, 6 sleeved/detailed outfits, and unique animal + unique theme color locks), buzz in on Multiple Choice / True-False / Short Answer / Picture-Emoji / Final Wager questions, unlock post-answer chat & live standings, and bounce your mascot live on TV with 7 facial expressions + confetti!

### 🎨 3-Tab Theme & Media Studio
- **Live 16:9 TV Preview** as you edit.
- **Tab 1 — Themes & Style**: Save Changes in-place, Save as New Theme, `+ New Custom Theme`, Delete with confirm, Reset Preset, **Export / Import `family-trivia-themes.json`**, Display Fonts, Animated Overlays (`Snow`, `Leaves`, `Confetti`, `Studio Glow`), and a safe **Edit Colors Modal**.
- **Tab 2 — Logo & Contest Background**: Slot-first Show Logo (emoji or photo/GIF) and Contest-Wide TV Background.
- **Tab 3 — Per-Question Backgrounds**: Override the TV background for any question (`Q1`–`QN`), with a shared 16:9 Media Picker (Wikimedia Commons search + local upload + Question Number dropdown).

### 📊 Master Google Sheet & AI Fact-Checker
- Maintain **ONE Master Google Sheet** in Google Drive:
  - **`Themes` Tab** (1 row per theme — reusable across every trivia night)
  - **Many Question Deck Tabs** (e.g., `Christmas 2026`, `Thanksgiving 2026`, `Family Classics`) — every non-`Themes` tab automatically appears in the Host screen's **Deck Switcher**, and Stella can mix & match any question deck with any theme!
  - Only `question_background` and `media` travel with the questions.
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

```bash
pnpm install
cp .env.example .env
pnpm dev
```

- **App & Home**: `http://localhost:5173`
- **Built-in Multi-Screen Simulator**: `http://localhost:5173/sim` (TV + Host + 2 Team Phones side-by-side + **Spawn Bot Team**)
- **Production Build**: `pnpm build && pnpm start`

---

## ☁️ Free Cloud Deploy (Render.com)

This repo includes [`render.yaml`](./render.yaml), [`Dockerfile`](./Dockerfile), and full step-by-step instructions in [`DEPLOY.md`](./DEPLOY.md).

1. Connect this GitHub repo as a **Web Service** on [Render.com](https://render.com) (free tier).
2. Set your environment variables:
   - `HOST_PIN` — Stella's secret PIN to unlock `/host`
   - `MASTER_SHEET_URL` — Shareable Google Sheet URL (*Anyone with the link can view*) to auto-load all themes and question decks on startup
   - `GEMINI_API_KEY` *(optional)* — Free key from [Google AI Studio](https://aistudio.google.com/apikey) for live AI Fact-Checking
   - `ALLOWED_IPS` *(optional)* — Comma-separated IP allowlist
3. Cast `/tv/:roomCode` to the living room TV, open `/host/:roomCode` on Stella's laptop/iPad, and have family teams scan the QR code on their phones!
