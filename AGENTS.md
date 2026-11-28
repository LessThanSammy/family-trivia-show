# AGENTS.md — `family-trivia-show`

## Project Overview
Multi-device, themeable, teams-focused family trivia game show designed by Stella & Dad.
- **TV Display (`/tv/:roomCode`)**: Zero-spoiler big screen for casting + TV audio.
- **Host Controller (`/host/:roomCode`)**: Private host controls, answer key, timer, short-answer grading.
- **Team Phone (`/play/:roomCode`)**: Custom animal avatar builder (unique animal per team), answer buzzers, post-answer scoreboard & live expressions.
- **Local Simulator (`/sim`)**: Side-by-side TV + Host + 2 Team Phones for local testing without extra devices.

## Key Engineering Rules
1. **Zero-spoiler guarantee**: Never send `correctAnswer`, `answerExplanation`, or `hostNote` to `/tv` or `/play` clients until `phase === 'reveal' | 'scoreboard' | 'finished'`.
2. **Server-authoritative clock**: Always compute response speed (`elapsedMs`), speed bonuses, and automatic win streaks on the server in `server/gameEngine.ts`.
3. **Animal uniqueness**: Enforce one animal mascot per team per room on the server and reflect locks live in `AvatarBuilder.tsx`.
4. **Verification**: Run `pnpm build` (`tsc --noEmit && vite build`) before committing any milestone.
