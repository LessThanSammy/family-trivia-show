# Agent Context & Workflow Guide — `family-trivia-show`

Read this file together with `SPEC.md` and `README.md` at the start of every session.

## Project & Team
- **Product Manager & Host**: Stella (12, 7th grade — keep UI/UX intuitive, visual, and fun).
- **Engineering Lead**: Dad (Data Engineering lead, MacBook user — peer-to-peer technical clarity).
- **GitHub Repo**: `LessThanSammy/family-trivia-show` (Private, `main` branch).
- **Live Production URL (Render.com + Cloudflare DNS)**: `https://trivia.lessthansammy.com` (CNAME → `family-trivia-show.onrender.com`; Free tier, single instance; `MASTER_SHEET_URL` configured, `ALLOWED_IPS` blank for open remote/cellular access, `SHEET_WEBHOOK_URL` not yet set on Render).
- **User's Local MacBook Path**: `~/Projects/family-trivia-show` (not inside a Google Drive-synced folder).

## Google Drive Organization & IDs
- **Root Workspace Folder**: `Antigravity/` (ID: `1T9BGdb1pPl5McNuJD5NQbkhp9lr45DND`)
- **Project Subfolder**: `Antigravity/family-trivia-show/` (ID: `1KnCgIcaY6BWraJ7rS1xwDEV6Fv9PJD9a`)
  - **Rule**: Never upload project files to the root of `Antigravity/`; always place them inside `Antigravity/<project-name>/`.
  - **Rule**: Never run `gdrive mutate` commands without explicit user permission.
- **Master Google Sheet**: `Stella's Family Trivia Show` (ID: `1ygFJEwNiqh0jmYOMdyNjjvrqg4PJh5xDnr_-ZH1tptY`)
  - Structure (Option A): 1 reusable `Themes` tab (1 row per theme) + many selectable Question Deck tabs (`Christmas 2026`, `Family Classics`, `December Trivia`, `Data Holiday Town Hall`, etc.). Only `question_background` and `media` travel with the questions.

## Key Files in This Repo
- `SPEC.md` — Single authoritative living design specification (always keep updated when decisions change).
- `README.md` — Project overview, scoring formula, local quick start, and Render.com deploy guide.
- `docs/family_trivia_simulator.html` — Standalone, zero-server HTML simulator for testing UI/UX directly in Safari.
- `google-apps-script/Code.gs` — Google Apps Script Web App webhook for 1-click write-back (`Push to Google Sheet`).
- `render.yaml`, `Dockerfile`, `.env.example`, `DEPLOY.md` — Free Render.com deployment config (`HOST_PIN`, `MASTER_SHEET_URL`, `SHEET_WEBHOOK_URL`, `SHEET_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `ALLOWED_IPS`).

## Local MacBook Dev & Testing
- Run locally: `cd ~/projects/family-trivia-show && git pull origin main && pnpm install && pnpm dev`
- Built-in multi-screen simulator: `http://localhost:5173/sim`
- TV Lobby QR code auto-detects the MacBook's home Wi-Fi LAN IP via `/api/network-info` + Vite `host: true` so family phones on Wi-Fi can scan the TV screen directly.

## Standing Workflow Rules
1. **Sync first**: Run `git pull --rebase origin main` if other sessions or the MacBook may have pushed commits.
2. **Browser Previews**: Never tell the user to open a remote VM `localhost` URL. For UI/UX previews, update `docs/family_trivia_simulator.html` and present it as a standalone HTML artifact in the conversation so the user can test in Safari.
3. **Verify before committing**: Always run `pnpm build` (`tsc --noEmit && vite build`) and confirm exit code `0`.
4. **Git push approval**: Wait for the user's explicit okay before running `git push`, unless they ask you to push in their prompt.
5. **Communication**: Keep responses concise; prefer natural chat over interactive multiple-choice modals (the user often dictates with Stella).
