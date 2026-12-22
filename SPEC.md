# `family-trivia-show` — Design Specification (v4)

> **Project / Repo Name**: `family-trivia-show`  
> **Product Manager & Host**: Stella  
> **Engineering Lead**: Dad  
> **Goal**: A multi-device, themeable, teams-focused family trivia game show driven by a Master Google Sheet (with 1 `Themes` tab + many selectable Question Deck tabs), with a dedicated TV display, private Host controller, phone buzzers, custom animal avatars, post-answer chat, AI fact-checking, and a built-in local simulator.

---

## 1. System Architecture (3-Screen Real-Time Sync)

```mermaid
flowchart LR
    Sheet["Master Google Sheet (Themes Tab + Many Question Tabs)"] -->|"Import + Deck Picker + AI Fact-Check"| Server["Game Server (Authoritative Timer & State)"]
    Host["Host Controller (Stella's Laptop/Tablet)"] <-->|"WebSocket (PIN Protected)"| Server
    Server -->|"WebSocket (No Answers Until Reveal)"| TV["TV Display (Cast to Living Room TV + Audio)"]
    Server <-->|"WebSocket (Room Code + Team)"| Phones["Team Phones (Join via QR / Code)"]
    Sim["Local Simulator (/sim)"] -.->|"Side-by-Side TV + Host + Bot/Test Phones"| Server
```

- **Server-authoritative clock**: The server tracks exact question start timestamps and submission times so speed bonuses are fair across all phones.
- **Zero-spoiler guarantee**: Correct answers, explanations, and host notes are *only* sent to the authenticated Host socket — never to the TV or Player clients until Reveal.

---

## 2. Core Experience by Screen

### A. TV / Big Screen Display (`/tv/:roomCode`)
Safe to cast to the living room TV (Chromecast, AirPlay, HDMI) with a **locked 16:9 (`100vh`) broadcast layout** so nothing ever clips off the bottom:
- **Cinematic 35% Frosted Glass & TV Text Scaling**: Background images remain clear and vibrant through a subtle edge vignette and 35% dark smoked frosted-glass panels positioned in a lower-stage broadcast composition. Supports live **TV Text Scale (`Normal / Large / XL`)** controlled from the Host screen for readability across big living rooms or conference rooms.
- **Lobby**: Show title, custom theme visuals/animations, extra-large **QR Code** + **4-letter Room Code** (with optional live `LAN_IP` override for local Wi-Fi / Chromebook Crostini), and teams popping in with their **customizable Animal Avatars** (showing live expressions and accessories).
- **Synced Photo Intro & Live Question**: Optional configurable **clean background photo intro (`0–5s`, default `2s`)** synced across screens before the question card fades in, followed by a prominent full-width broadcast **countdown timer** (turns pulsing red at `<= 5s`), high-visibility glowing **2X Double Points / Final Wager** callout pills, optional **per-question unique background** (falls back to overall contest background), optional **photo, GIF, or emoji clue**, and sleek dark-glass answer lozenges.
- **Unified Contestant Podium Dock & Large Crowd Mode**: Combines the live speed feed and live team mascots into a single compact bottom bar — showing each team's live animal mascot (with expressions & reactions), name, buzz-in speed (`⚡ 2.4s`), and revealed round points (`+1,335`). In **Large Crowd / Town Hall Mode** (10+ teams), the TV automatically caps visible mascots and leaderboard rows cleanly so the 16:9 layout never overflows.
- **All-Answered Moment**: As soon as the final team submits, the timer freezes automatically with an animated **"All Answers In!"** celebration + chime (with optional auto-reveal toggle).
- **Answer Reveal & Explanation**: Displays the glowing emerald/gold **correct answer** alongside a compact gold-accented **"Did You Know?"** explanation ribbon, awards base + speed + automatic streak + double-points bonuses, and plays player/host celebration animations (like confetti).
- **Scoreboard Cadence**: Automatically displays the full animated **TV Scoreboard** once at the end of each round when questions are grouped into multi-question rounds (`round` = `1,1,1,2,2,2...`), or every 3 questions when each question has its own `round` (`1,2,3,4...`) — and anytime the Host clicks "Show Scoreboard". When more than 6 teams are playing, the scoreboard renders all teams and smoothly auto-scrolls through the full standings.
- **Suspense Hold → Final Podium**: After the last question's reveal, displays a suspenseful **"Drumroll Please — Finalizing Results..."** screen while Stella completes her **Host Final Review**, then unveils the **Final Podium** when she clicks **Publish Final Podium!**.
- **Audio Output**: All game-show sound effects and Stella's **Host Soundboard** triggers play directly through the TV speakers.

### B. Host Controller (`/host`)
Protected by a **Host PIN** (so players can't peek):
- **Game Controls**: Start, Next Question, **Pause Timer**, **+15s Add Time**, Reveal Answer, Show Scoreboard, Skip, **Lock Room**, **End Game / Reset Game**, **Remove Team**, **Auto-Reveal when all answers are in** toggle, **TV Text Scale (`Normal / Large / XL`)**, **Photo Intro duration (`0–5s`)**, **Large Crowd / Town Hall Mode** toggle (allows 10+ teams to share animals & colors), live **QR `LAN_IP` override**, and **⏮️ Review Prior Question** (jump back to any previously revealed question + answers across TV & phones, then **Resume Live Show** right where you left off).
- **Final Wager Review & Override Gate**: Wager rounds hold on the wager screen (never auto-starting the question) so Stella can review every team's bet, directly **Set/Override** any team's wager amount, or **Unlock** a team's bet so they can re-submit on their phone before clicking **Show Final Question & Start Timer**.
- **Deck & Theme Switching**: Pick any Question Deck tab loaded from the Master Google Sheet and pair it with any Theme from the `Themes` tab.
- **Live Intel**: Sees the correct answer, explanation/host notes, and every team's live submission status + answer text + response time.
- **Short-Answer Grading**: Quick **Correct / Partial / Wrong** buttons for each team's typed response before finalizing scores.
- **Scoring & Game-Show Twists**:
  - **Speed Bonus & Win Streaks**: Calculated **automatically** into team scores (see Section 3 for exact editable formula).
  - **Host-Triggered Twists**: Enable/trigger **Double Points**, **Final Wager** (Final Jeopardy style), and **Sound Effects / Confetti** on demand.
- **Host Soundboard**: One-tap buttons (Drumroll, realistic multi-clap studio Applause, Wrong Buzzer, Airhorn, Fanfare, Clock Tick) synced across TV, Host, and unmuted phones (each screen has its own mute toggle).
- **Chat Participation & Moderation**: Participate in the post-answer chat, delete messages, or toggle chat on/off.
- **Manual Score Override (with Safety Guard)**: Add/subtract points for any team anytime (bonus points, tie-breakers, or typo fixes) — protected by an **"Are you sure?" confirmation dialog** before any change is applied.
- **Final Review Gate (Before Final Podium)**: After the last question is revealed, Stella enters a private **Final Review** screen where she can audit all team totals, make any final manual score adjustments (with the "Are you sure?" guard), and click **"Publish Final Podium!"** to reveal the winners on the TV and all contestant phones simultaneously.
- **Seamless Multi-Game Hosting (Keep Teams Connected)**: After the Final Podium is live, Stella can click **🔄 Host New Game (Reset Scores to 0)** or **🏆 Host Next Round (Keep Cumulative Scores)** to return to Show Setup, switch Question Decks, change Themes, or edit questions — while every family team stays logged in with their custom animal avatar (no need to re-join or re-scan the QR code).

### C. Team Phone View (`/play`)
No accounts or app installs required:
- Scan QR code or enter 4-letter Room Code → pick a **Team Name** and build a **Custom Animal Avatar** (with **seamless auto-rejoin on browser refresh** so players don't lose their team or score if their phone screen locks or reloads).
- Clean, thumb-friendly input matching the active question type (including **emoji clues and photo/GIF clue media** rendered right above the answer choices):
  - **Multiple Choice** (4 big colored tiles)
  - **True / False** (2 big tiles)
  - **Short Answer** (text box + submit)
  - **Picture / GIF / Emoji** (supports either multiple-choice or short-answer response)
  - **Final Wager** (slider/input to wager `0` up to current score before seeing the final question)
- **Post-Answer Experience** (unlocks immediately after a team submits their answer):
  - Shows their lock-in speed (`Answered in 2.8s!`) and, on Reveal (or whenever the Host pulls up a prior question to review), displays the **question, clue media, their exact submitted answer (`Your Answer: ...`), the correct answer, explanation, and points breakdown** (`base + speed + streak`).
  - **Live Scoreboard Tab**: Teams can check the current standings on their phone after answering any question.
  - **Post-Answer Chat**: Teams can chat and react with other teams who have already answered (plus the Host), preventing spoilers for teams still thinking.
  - **Live Avatar Reactions & Animations**: Teams can change their **avatar's facial expression** (happy, thinking, shocked, confident, cheering, sweating, mad) and trigger fun **animations** (like confetti bursts) that appear on the TV!
- **Synced Scoreboard & Final Podium View on Phones**: Whenever the game enters the **Scoreboard** phase (every 3 rounds or Host-triggered) or **Final Podium** phase (after Host Final Review), every Team Phone automatically displays the full **Scoreboard / Final Podium** highlighting their team's placement, score, and celebration!

---

## 3. Scoring, Speed & Win Streak Formula (Editable)

All points are computed authoritatively on the server so every team is judged on the same clock. Each component below can be edited in this spec or adjusted in game settings:

| Component | Rule / Default Value | Notes |
| --- | --- | --- |
| **Base Points** | `1,000` pts (Correct) / `500` pts (Partial) / `0` pts (Wrong) | Partial applies to Host-graded Short Answer questions |
| **Speed Bonus** | `round(200 × (remainingTime / totalTime))` (starts at `+200` pts and decreases the slower you answer) | Half scale (up to `+100`) for Partial credit |
| **Automatic Win Streak** | `+150 × (streak - 1)` starting at 2 consecutive right answers | `2x = +150`, `3x = +300`, `4x = +450`, capped at `+600`. Resets to `0` on Wrong/Partial/No Answer |
| **Double Points** | `× 2` multiplier | Applies to `(Base + Speed + Streak)` when `double_points = TRUE` |
| **Final Wager** | `+wager` if Correct / `-wager` if Wrong | Team wagers `0` up to their current score before seeing the final question |

**Standard Question Formula**:
$$\text{Round Points} = \big(\text{Base} + \text{Speed Bonus} + \text{Streak Bonus}\big) \times \text{Multiplier}$$

On **Reveal**, each team's phone displays the exact breakdown (e.g., `+1,310 pts (1,000 base + 160 speed + 150 streak)`).

---

## 4. Custom Kahoot-Style Animal Mascots (Editable Catalog)

Built as a layered vector (SVG) character creator right in the Team Join flow. **Uniqueness Lock**: in standard family mode, once a team claims an animal or color, it is locked out for other teams in that room so every team has a unique mascot. When **Large Crowd / Town Hall Mode** is enabled by the Host, animal and color uniqueness locks are relaxed so 10+ players/teams can freely share mascots and colors.

### A. Current Animal Mascots (10 Core + Seasonal Theme Exclusives)

| Animal | Availability | Shape & Silhouette | Colors | Signature Details |
| --- | --- | --- | --- | --- |
| **Fox** | All themes | Pointed triangular face + sleek body | Orange fur (`#e06324`), cream belly & cheek tufts (`#fff5e9`), dark ear tips (`#2c1b12`) | Tall pointed ears, fluffy white cheek tufts, dark oval nose |
| **Bear** | All themes | Broad sturdy shoulders + round head | Warm brown fur (`#8b5a34`), tan muzzle & belly (`#e5c6a8`) | Round ears with dark inner ear (`#5e3b21`), cozy broad snout |
| **Cat** | All themes | Rounded feline head + slim body | Golden-orange fur (`#f2a83b`), cream belly (`#fff3d6`), pink ear insides (`#f48fb1`) | 3 whiskers on each cheek, pointy ears, pink triangle nose |
| **Dog** | All themes | Friendly puppy head + medium body | Warm tan fur (`#b97d4b`), dark brown ears (`#6b4226`), cream muzzle (`#f7e5d0`) | Big floppy side ears, cute brown eye patch over left eye, larger dog nose |
| **Bunny** | All themes | Round soft head + fluffy body | Off-white fur (`#efe9e2`), white belly, pink ear insides (`#f3a6b8`) | Tall slightly tilted long ears, rosy pink cheeks, pink triangle nose |
| **Owl** | All themes | Pear-shaped feathered body + round head | Warm taupe feathers (`#7c6652`), dark brown wings (`#5c4a3c`), cream chest (`#efe6d8`) | Side wings (tucked inside sleeves when wearing hoodie/sweater), V-shaped chest feather markings, ear feather tufts, big circular facial discs, orange beak (`#f59e0b`) |
| **Penguin** | All themes | Tall sleek oval tuxedo body + rounded head | Slate-navy (`#23303d`), snow-white belly & face mask (`#ffffff`), orange accents (`#f59e0b`) | Angled side flippers (tucked inside sleeves with flipper tips at cuffs when wearing hoodie/sweater), heart-shaped white face mask, orange beak, little orange feet |
| **Panda** | All themes | Chubby round head + sturdy torso | Snow-white fur (`#ffffff`), charcoal-black ears, patches & shoulders (`#1f2328`) | Tilted oval black eye patches with white pupils, black shoulder/arm band |
| **Frog** | All themes | Wide flattened head + plump body | Bright green (`#4aa045`), pale green belly (`#d5f0b8`), rosy cheeks (`#f472b6`) | Two big protruding eyes perched right on top of the head, twin dot nostrils, wide frog grin |
| **Lion** | All themes | Round face framed by large scalloped mane | Golden fur (`#e5a432`), burnt-orange mane (`#a85517`), cream muzzle (`#fdf0d2`) | Fluffy scalloped mane outline, round ears peeking through mane |
| **Reindeer** 🦌 | **Christmas theme only** | Sleek deer head + branching antlers | Warm chestnut (`#8d5524`), dark antlers (`#4a2c11`), cream chest (`#f5e6d3`), glowing red nose (`#dc2626`) | Branching antlers, cute side ears, bright Rudolph-red nose |
| **Turkey** 🦃 | **Thanksgiving theme only** | Plump feathered body + fanned tail | Rich brown (`#7c4a24`), fanned autumn tail feathers (`#c8342b`, `#d97706`, `#eab308`), red wattle (`#dc2626`) | Colorful fanned tail plumage behind body, orange beak + red snood/wattle |

### B. Accessories (6 Options)

| Accessory | Description |
| --- | --- |
| **None** | Bare head / ears only |
| **Seasonal Hat** | Automatically rotates to match the active theme: **Santa Hat** (Christmas), **Pilgrim Hat** with gold buckle (Thanksgiving), **Party Hat** in team color (Birthday), or **Baseball Cap** in team color (Classic / default) |
| **Crown** | Gold 3-point royal crown (`#f59e0b`) |
| **Glasses** | Dark rounded rectangular frames (`#1f2937`) with lightly tinted lenses (auto-aligned to each animal's eyes, including Frog's top eyes!) |
| **Bow** | Side hair bow colored in the **team's assigned color** |
| **Headphones** | Over-ear dark headband with ear cups in the team's assigned color |

### C. Intricate Clothing (6 Options)

| Clothing | Description |
| --- | --- |
| **None** | Natural animal fur / feathers / tuxedo |
| **Hoodie** | Colored torso + angled sleeves with white cuffs, curved hood collar trim, white drawstrings, and front kangaroo pocket (Penguin flippers & Owl wings tuck cleanly inside sleeves) |
| **Cozy Sweater** | Colored knit torso + angled sleeves, ribbed white collar, and festive white zigzag knit stripe (Penguin flippers & Owl wings tuck cleanly inside sleeves) |
| **Scarf** | Striped knit neck wrap + hanging scarf tail with white fringes |
| **Bowtie** | White shirt collar tips + pleated bowtie in the team's assigned color |
| **Hero Cape** | Wide flowing cape behind the body + gold clasp medallion at the collar |

### D. Theme-Specific Team Colors (Customizable + Unique Lock + Auto-Overflow)

- **Edited in Theme Studio**: The Host Lobby displays a read-only preview strip of the active theme's team colors. Editing `team_colors` (add, remove with explicit **🗑️ Remove** buttons, reset) lives directly inside **🎨 Theme Studio** alongside every other `Themes`-tab column, and syncs back to Google Sheets on save.
- **Uniqueness Lock**: Just like animals, once a team claims a color, no other team in the room can pick that same color.
- **Smart Overflow Generation**: If more teams join than there are colors in the theme palette, the app automatically generates harmonious overflow colors that match the theme vibe and avoid already-claimed colors.

| Theme | Default Team Color Palette |
| --- | --- |
| **Christmas** 🎄 | Pine Green (`#15803d`), Festive Red (`#c8342b`), Snow White (`#f3f4f6`), Silver (`#94a3b8`), Gold (`#d99b26`) |
| **Thanksgiving** 🦃 | Warm Brown (`#8b5a34`), Cranberry Red (`#b91c1c`), Harvest Orange (`#d95f18`), Golden Yellow (`#eab308`) |
| **Birthday Bash** 🎂 | Coral Red (`#e85d4a`), Sky Blue (`#0284c7`), Sunny Yellow (`#f2b705`), Mint Green (`#10b981`), Berry Pink (`#db2777`) |
| **Classic Game Show** 🎙️ | Crimson (`#c8342b`), Royal Blue (`#1d6396`), Golden Amber (`#d97706`), Forest Green (`#15803d`), Deep Teal (`#0f766e`) |

### E. Live Facial Expressions on TV (7 Reactions)
A dedicated **Live Team Mascots** strip stays visible on the TV — tapping any expression on a phone updates the mascot's face, plays a chime, and triggers an animated bounce + emoji bubble on the TV:
- **Happy 😊** — bright eyes + friendly smile
- **Thinking 🤔** — angled eyebrows + flat pondering mouth
- **Shocked 😮** — wide white eyes + open O-mouth
- **Confident 😎** — half-lidded eyes + side smirk
- **Cheering 🥳** — happy curved arc eyes + big open cheering mouth
- **Sweating 😅** — wavy nervous mouth + blue sweat drop
- **Mad 😠** — furrowed V-shaped angry eyebrows + stern frown

---

## 5. Theme Studio & Question Editor Modals (Clean Separation)

To keep Stella's workflow crystal clear and aligned 1:1 with the Master Google Sheet, **Theme editing** and **Question editing** live in two dedicated, matching modals launched from the Host Lobby — both sharing the same **16:9 Media Picker Modal** and automatically persisting + syncing changes back to Google Sheets on save.

```mermaid
flowchart TB
    Host["Host Lobby"] --> ThemeBtn["🎨 Theme Studio (Themes Tab Only)"]
    Host --> QBtn["📝 Question Editor (Active Deck Tab)"]
    ThemeBtn --> TS["2-Tab Theme Studio + Live 16:9 Theme Preview"]
    TS --> T1["Tab 1: Themes & Style (All Themes-Tab Fields)"]
    TS --> T2["Tab 2: Show Logo & Contest Background"]
    QBtn --> QE["Question Editor Modal + Live 16:9 TV Question Preview"]
    QE --> QCRUD["Add, Edit, Delete & Reorder Questions"]
    QE --> QMeta["Question Text, Type, Options, Answer, Explanation, Flags & Host Note"]
    QE --> QMedia["Clue Media (Photo/GIF/Emoji) & Per-Question Background"]
    T2 --> Picker["Shared Media Picker Modal (16:9 Previews + Search / Upload / URL)"]
    QMedia --> Picker
    TS -->|"Auto-Sync on Save → Themes Tab"| Sheet["Master Google Sheet"]
    QE -->|"Auto-Sync on Save → Active Deck Tab"| Sheet
    Picker -.->|"Local Upload → Apps Script"| Drive["Google Drive Images Folder"]
```

### A. Theme Studio Modal (`Themes` Tab Only — Zero Question Controls)
Clicking **🎨 Theme Studio** opens a focused **2-Tab Modal Workspace** with a **Live 16:9 TV Theme Preview** at the top. Every control maps strictly to a column on the **`Themes` tab** of the Master Google Sheet:
- **Tab 1 — Themes & Style**:
  - **Theme Library**: Clearly separates **Built-in Presets** (`🎄 Christmas`, `🦃 Thanksgiving`, `🎂 Birthday Bash`, `🎙️ Classic Game Show`) from **My Custom Themes** (`⭐`).
  - **Explicit Theme Actions**: **💾 Save Changes** (updates in place + auto-syncs `Themes` tab), **📄 Save as New Theme**, **➕ New Custom Theme**, **🗑️ Delete Theme** *(custom only, with "Are you sure?" guard)* / **↺ Reset Preset**, and **⬇️ Export JSON / ⬆️ Import JSON**.
  - **All `Themes`-Tab Style Controls**: Theme Name (`theme_name`), Show Title (`show_title`), Subtitle (`subtitle`), Display Font (`font_display`), Primary Background (`bg_primary`), Surface Panel Color (`bg_surface`), Accent (`accent`), Highlight (`accent_secondary`), Animated Overlay (`background_style`: `❄️ Snow`, `🍂 Leaves`, `🎉 Confetti`, `🎙️ Studio Glow`), and **Team Colors (`team_colors`)** editor (add color, explicit remove button, reset defaults).
- **Tab 2 — Show Logo & Contest-Wide Background**:
  - **Show Logo Slot** (`logo_emoji` / `logo_image_url`): Square preview with Emoji input, **🖼️ Choose Image / GIF...**, and **Reset to Emoji**.
  - **Contest-Wide Background Slot** (`contest_background_url`): 16:9 preview of the default TV background (Lobby, Scoreboard, and fallback for questions without a custom background) with **🖼️ Choose Photo / GIF...** and **Use Solid Color**.
- *No per-question controls appear anywhere in Theme Studio.*

### B. Question Editor Modal (Active Question Deck Tab — Full CRUD, Metadata & Images)
Clicking **📝 Edit Questions** on the Host screen opens a matching modal workspace designed for Stella to create, edit, reorder, and polish questions in the currently loaded Question Deck:
- **Live 16:9 TV Question Mini-Preview**: At the top of the modal, shows exactly how the selected question will look on the TV (active theme + per-question background override, question text, clue photo/GIF/emoji, answer tiles, timer pill, and Double Points / Final Wager badges).
- **Question Navigator & Full CRUD**:
  - Sidebar/list of `Q1`–`QN` with badges for custom background, clue media, Double Points, Final Wager, or Family Insider.
  - **➕ Add Question**: Appends a new blank question to the deck and opens it for editing.
  - **⬆️ / ⬇️ Reorder**: Move questions up or down in the deck (automatically updates order on save & sync).
  - **🗑️ Delete Question**: Protected by an inline **"Are you sure?"** confirmation bar.
- **Editable Metadata (Maps 1:1 to Question Deck Tab Columns)**:
  - **Core Content**: Question text (`question`), Question Type (`type`: Multiple Choice, True/False, Short Answer, Picture/GIF/Emoji), Round number (`round`), and Answer Options (`option_a`–`option_d`).
  - **Answer & Host Info**: Correct Answer (`correct_answer`), Answer Explanation (`answer_explanation`), Private Host Note (`host_note`), and `family_insider` toggle (skip AI fact-check).
  - **Gameplay Controls**: Timer (`timer_sec`), Double Points (`double_points`), and Final Wager (`final_wager`).
  - **Question Images & Media (Slot-First)**:
    - **Question Clue Media (`media`)**: Emoji text input OR **🖼️ Choose Photo / GIF...** via the Shared Media Picker (with live preview + Clear button).
    - **Per-Question TV Background (`question_background`)**: 16:9 preview (or *"Inherits Contest Background"*) with **🖼️ Choose Background...** via the Shared Media Picker + **Reset to Default**.
- **Inline AI Fact-Check & Alternative Suggestion (`✨ Verify with AI`)**: Right inside the Question Editor, Stella can click **✨ Verify with AI** on any new or edited question before saving. Gemini checks the question wording, options, correct answer, and explanation — showing **Verified ✅** or **Heads-Up ⚠️** with a ready-to-use **alternative example** (suggested question, options, answer, and explanation) and a 1-click **✨ Apply Suggested Alternative** button (or **Keep Mine**).
- **Auto-Save & Sync**: Clicking **💾 Save Changes** (and Delete/Reorder actions) updates the live room immediately, persists the deck locally on the server (`data/decks.json`), and automatically syncs the full updated Question Deck tab back to the Master Google Sheet (showing an inline sync status badge, with graceful local fallback if the webhook isn't configured).

### C. Shared Media Picker Modal & Google Drive Image Hosting
Used by both **Theme Studio** (Show Logo, Contest Background) and **Question Editor** (Question Clue Media, Per-Question Background):
- Clear context header (e.g., *"Choose Clue Image for Question 3"* or *"Choose Contest-Wide Background"*).
- **Two Clean Tabs**: **🔍 Search Photos & GIFs** (search bar + quick holiday chips + Wikimedia Commons & curated gallery) and **📤 Upload from Computer / Paste URL**.
- **Unsquished 16:9 Cards**: Every image uses `aspect-ratio: 16 / 9; object-fit: cover` with a single unmistakable **Apply** button at the bottom.
- **Google Drive Upload via Apps Script**: When Stella uploads a local image from her computer and the Google Sheet webhook is configured, the server sends the image to [`google-apps-script/Code.gs`](./google-apps-script/Code.gs), which saves it into a `Family Trivia Images` folder in Google Drive (shared view-only by link) and returns a clean `https://drive.google.com/thumbnail?id=...&sz=w1600` URL to store in the Sheet cell (avoiding Google Sheets' 50,000-character cell limit). When offline / without a webhook, local uploads still work immediately as local data URLs.

---

## 6. Master Google Sheet Architecture (Option A), Schema & AI Fact-Checker

Stella maintains **ONE Master Google Sheet** in Google Drive (e.g., **`Stella's Family Trivia Show`**) shared as *"Anyone with the link can view"*. She can paste its URL once in the Host screen — or Dad can set `MASTER_SHEET_URL` as an environment variable on Render.com so the app auto-loads all of Stella's themes and question decks on startup! (Standalone single-tab Question sheets or `.xlsx`/`.csv` uploads also work seamlessly.)

### A. Durable Configuration Saving (Two-Way Google Sheets Sync)
- **Local MacBook dev**: Custom themes automatically persist to `data/themes.json` and edited question decks persist to `data/decks.json` on disk.
- **Auto-Sync on Save (`☁️ Auto-Synced to Google Sheet`)**: Deploy the included [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) web app inside Stella's Google Sheet and set `SHEET_WEBHOOK_URL` + `SHEET_WEBHOOK_SECRET` in `.env` (or Render.com). Saving in **Theme Studio** auto-syncs the `Themes` tab; saving, adding, deleting, or reordering in the **Question Editor** auto-syncs the full active Question Deck tab (all 16 columns) and uploads any local `data:` images to Google Drive first so clean URLs are written to the Sheet. A manual **☁️ Push to Google Sheet** button remains available in the Sheet Loader too.
- **Safe Pull (No Silent Overwrite)**: Clicking **⬇️ Pull from Sheet** reads Question Deck tabs without overwriting your local Theme Studio edits unless you explicitly check *"Also overwrite my local Theme Studio settings from the Sheet's `Themes` tab"*.
- **Instant Backup (`📥 Export Updated .xlsx`)**: Anytime (with or without the webhook), download `Stellas-Family-Trivia-Updated.xlsx` containing all current Themes and edited Question Decks, plus **Export / Import `family-trivia-themes.json`** in the Theme Studio.
- **Master Google Sheet (`Themes` Tab + Many Question Deck Tabs)**: Stella maintains all her themes once on the `Themes` tab, and adds as many Question Deck tabs as she wants (e.g., `Christmas 2026`, `Thanksgiving 2026`, `Family Classics`). Every non-`Themes` tab automatically appears in the Host screen's **Question Deck Dropdown**, and all question metadata (including `question_background` and `media`) travels with its Question Deck tab.

### B. Master Google Sheet Structure (`1 Themes Tab + N Question Deck Tabs`)

#### 1. `Themes` Tab (1 Row per Theme — Reusable Across All Trivia Nights)
| Column | Example | Purpose |
| --- | --- | --- |
| `theme_id` | `christmas` | Unique slug ID (`christmas`, `thanksgiving`, `birthday`, `classic`, or any custom ID) |
| `theme_name` | `Christmas` | Display name in Theme Library |
| `show_title` | `Stella's Christmas Trivia` | Main title displayed on TV |
| `subtitle` | `Cozy Holiday Family Showdown` | Subtitle on TV Lobby |
| `logo_emoji` | `🎄` | Fallback emoji logo |
| `logo_image_url` | `https://...` | Optional custom logo photo/GIF URL |
| `contest_background_url` | `https://...` | Optional contest-wide TV background image/GIF URL |
| `bg_primary` | `#132a1e` | Primary background hex color |
| `bg_surface` | `#1c3d2c` | Secondary panel surface hex color |
| `accent` | `#c8342b` | Primary button & highlight hex color |
| `accent_secondary` | `#d99b26` | Secondary highlight hex color |
| `font_display` | `"Fredoka", sans-serif` | TV & heading font family (double-quoted on Sheet write-back so Google Sheets never strips a leading `'`; legacy stripped values are auto-repaired on parse) |
| `background_style` | `snow` | `snow`, `leaves`, `confetti`, or `warm-studio` |
| `team_colors` | `#15803d,#c8342b,#f3f4f6,#94a3b8,#d99b26` | Comma-separated unique team color swatches |

#### 2. Question Deck Tabs (e.g., `Christmas 2026`, `Thanksgiving 2026`, `Dad's Birthday` — 1 Row per Question)

Every tab other than `Themes` is automatically listed as a selectable Question Deck!

| Column | Example | Notes |
| --- | --- | --- |
| `round` | `1` | Groups questions into rounds (auto-shows scoreboard at the end of each grouped round, or every 3 questions if numbered 1 per question) |
| `type` | `multiple_choice` | `multiple_choice`, `true_false`, `short_answer`, `picture_emoji` (parser normalizes spaces/hyphens, e.g. `multiple choice` → `multiple_choice`) |
| `question` | `Which reindeer has a shiny red nose?` | Displayed on TV & phones |
| `media` | `🦌🔴✨` or image/GIF URL | Optional emoji clue, photo, or GIF (travels with the question) |
| `option_a`..`option_d` | `Dasher`, `Rudolph`, ... | Used for multiple choice |
| `correct_answer` | `Rudolph` | Only visible to Host until Reveal |
| `answer_explanation` | `Rudolph first appeared in a 1939 Montgomery Ward booklet...` | Displayed on TV & phones with the answer after Reveal |
| `timer_sec` | `25` | Overrides default timer |
| `double_points` | `TRUE` | Optional 2x points flag |
| `final_wager` | `FALSE` | Marks Final Jeopardy wager round |
| `question_background` | `https://...` or gradient | Optional per-question TV background (travels with the question) |
| `host_note` | `Ask Grandpa if he remembers the 1964 special!` | Private note for Stella only |
| `family_insider` | `FALSE` | If `TRUE`, skips AI fact-checking |

### C. AI Fact-Check Pass (On Import or On Demand)
When a Question Deck is loaded (or when Stella clicks **Run AI Fact-Check**):
- Every non-`family_insider` row has **its question, correct answer, AND `answer_explanation` / background info** checked server-side by **Gemini (`gemini-3.5-flash-lite`, with automatic 404 fallback across Flash models and optional `GEMINI_MODEL` override)** for factual accuracy, ambiguity, or outdated details.
- Stella sees a clean review list: **Verified ✅**, **Heads-Up ⚠️** (with suggested fix + 1-click **Accept Suggested Fix** or **Keep Mine**), and **Family Lore 🏠** (skipped).

---

## 7. Tech Stack, Security & Local Simulator Mode

- **Frontend**: React + Vite + TypeScript + Vanilla CSS (with theme custom properties).
- **Real-Time Backend**: Node.js + Express + **Socket.IO** (sub-100ms sync across TV, Host, and Phones; server-authoritative timers).
- **Persistence (Zero-Database Cloud Durable)**:
  - **Local dev**: Server persists custom themes automatically to `data/themes.json`.
  - **Cloud-durable (Render free tier)**: All themes live on the **`Themes` tab** of Stella's **Master Google Sheet** (auto-loaded via `MASTER_SHEET_URL` env var or pasted in-app), all question sets live as separate tabs in that same workbook, and **Export / Import `family-trivia-themes.json`** provides instant JSON backup/restore in Google Drive.
- **Spreadsheet Parsing**: Direct Google Sheets XLSX fetch + SheetJS (`xlsx`) for multi-tab workbooks and uploaded `.xlsx`/`.csv` files.
- **AI Fact-Checker**: Gemini API (`gemini-3.5-flash-lite` by default with automatic 404 model fallback, called server-side so API keys are never exposed to the browser).
- **Security**:
  - Host PIN required to access `/host`, import decks, or edit themes (`HOST_PIN`, default `1234`).
  - Ephemeral 4-letter Room Codes + Host **"Lock Room"** button once all family teams have joined.
  - Optional IP allowlist middleware via `ALLOWED_IPS` environment variable when deployed.
- **Local Multi-Screen Simulator Mode (`/sim`) & 1-Click Launchers**:
  - Built right into the app for development on MacBook: opens a single split-screen view showing the **TV Display**, **Host Controller**, and **2–3 interactive Team Phones** side-by-side — plus a **"Spawn Bot Teams"** button — so you can test the entire experience locally with `pnpm dev`.
  - **1-Click Launchers**: Double-clickable macOS launcher (`Start Trivia Show.command`) and ChromeOS Linux (Chromebook) setup/launch/update scripts (`CHROMEBOOK.md` + `chromebook/`) with live `LAN_IP` QR override.
- **Cloud Hosting**: Deployed and live on **Render.com** at `https://trivia.lessthansammy.com` (Cloudflare DNS CNAME → `family-trivia-show.onrender.com`; Free tier, single replica; `render.yaml`, `Dockerfile`, `.env.example`, and `DEPLOY.md` included in the repo). Active room state lives in memory, so cloud deploys must stay at **1 instance** during live events. `MASTER_SHEET_URL` is configured (auto-loading `Christmas 2026`, `Family Classics`, `December Trivia`, and `Data Holiday Town Hall`), `ALLOWED_IPS` is left blank for hybrid/remote access, and `SHEET_WEBHOOK_URL` is currently unset on Render (local-only write-back).

---

## 8. Build Status (All 4 Phases Complete)

- **Phase 1 — Playable Core & Simulator** ✅: Scaffolded `family-trivia-show`, Server + Lobby (QR/code + Custom Animal Avatar builder with unique animal & unique color locks + seasonal Reindeer & Turkey) + Live Question on TV + Phone buzzers + Automatic Speed & Streak scoring + `"All Answers In!"` trigger + Answer Reveal with Explanation + TV Scoreboard every 3 rounds + `/sim` Multi-Screen Simulator.
- **Phase 2 — Twists, Chat, Audio & Host Superpowers** ✅: Host Final Review gate before Final Podium, Synced Scoreboard & Final Podium views on contestant phones, Post-answer Team/Host Chat (with moderation), 7 Live Avatar Expressions + Player Confetti animations, Double Points, Final Wager (with Host review/override gate), Short-Answer host grading, Manual Score Override (with "Are you sure?" guard), End/Reset/Remove Team controls, Phone Rejoin on refresh, Pause/+15s, and TV-routed Host Soundboard with realistic multi-clap studio applause.
- **Phase 3 — Theme Studio & Question Editor** ✅: 2-Tab Theme Studio (`Themes` tab only) + dedicated Question Editor modal (Active Question Deck tab — full CRUD, reorder, inline `✨ Verify with AI`), both with Live 16:9 TV Previews, Shared 16:9 Media Picker (Wikimedia Commons search, URL, local upload with Google Drive hosting via Apps Script), and Export/Import JSON.
- **Phase 4 — Master Google Sheet Loader, AI Fact-Checker, Large Crowd Mode & Deploy** ✅: Multi-tab Master Google Sheet (`Themes` tab + selectable Question Deck tabs + `MASTER_SHEET_URL` auto-load + two-way Apps Script auto-sync), `.xlsx`/`.csv` upload, downloadable Master Starter Template (`.xlsx`), Gemini (`gemini-3.5-flash-lite`) fact-check review, Broadcast 16:9 TV redesign (TV Text Scale `Normal/Large/XL`, synced Photo Intro, Reveal Spotlight), Large Crowd / Town Hall Mode, Host PIN security, Room Lock, IP allowlist, 1-click MacBook & Chromebook launchers, and Render.com deployment config.

---

## 9. Backlog / Next Potential Steps

- **Full Native Cloudflare Migration (Workers + Durable Objects, no container)**: Move off Render.com so the entire app runs natively on Cloudflare under `trivia.lessthansammy.com` with **zero cold starts** on the Cloudflare Free plan:
  1. **Workers Static Assets**: Serve the built React/Vite SPA directly from Cloudflare's edge.
  2. **Durable Objects + SQLite Storage**: Run one Durable Object per room code to hold the authoritative `GameEngine` timer, scores, and room state, and persist themes/decks in Durable Object SQLite (replacing `data/themes.json` and `data/decks.json`).
  3. **Native WebSockets**: Swap Socket.IO for a thin WebSocket JSON wrapper (using Durable Object WebSocket Hibernation) so `GameEngine` and the React clients require minimal changes.
  4. **Worker API Routes**: Port the Express endpoints in `server/index.ts` (Master Google Sheet fetch, `.xlsx`/`.csv` parsing, Wikimedia Commons search, Gemini AI fact-check, Apps Script write-back) into the Worker.
  5. **Custom Domain Cutover**: Bind `trivia.lessthansammy.com` directly as a Cloudflare Worker Custom Domain (replacing the Render CNAME) and keep local MacBook/Chromebook dev scripts working alongside `cf dev`.
