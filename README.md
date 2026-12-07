# Hue of the Day — Reddit's Game of the Day Hackathon

A daily color-matching game built on **Devvit Web** (React 19 + Hono +
Redis, hosted entirely on Reddit). One hidden color a day, 6 guesses,
server-side scoring, streaks, and a global distribution.

- **Hackathon:** [Reddit's Game of the Day](https://redditgameofday2026.devpost.com/)
  ($35,000 cash). Submit deadline **8 Dec 2026 18:00 PT = 9 Dec 09:00 WIB**.
- **App name:** `hue-of-the-day1` (u/Man467) — uploaded version 0.0.2.
- **Live demo post:** https://www.reddit.com/r/hue_of_the_day1_dev/comments/1ycc6qm/hue_of_the_day_guess_todays_hidden_color/ (verified playable on Reddit, 4 Dec 2026).
- **Demo video:** [`demo-video.mp4`](demo-video.mp4) (34 s, real gameplay recorded on the live post).
- **Design doc:** [`GAME-DESIGN.md`](GAME-DESIGN.md)
- **Deploy guide:** [`DEPLOY.md`](DEPLOY.md)

## How to play
1. Open the post — today's hidden color is the same for everyone.
2. Move the red / green / blue sliders and submit. You have 6 guesses.
3. After each guess you see a similarity % and per-channel hints
   (too high / too low / spot on).
4. Match at 95% or better to win the day and keep your streak alive.
5. Practice mode is unlimited and doesn't touch your streak.

## Project layout
```
devvit.json            # app manifest (name, entrypoints, permissions, menu)
src/shared/puzzle.ts   # pure game logic: seed, target, Delta E, scoring
src/shared/puzzle.test.ts  # unit tests incl. bot playability simulation
src/shared/api.ts      # typed API contracts
src/server/routes/api.ts   # GET /api/state, POST /api/guess (Redis)
src/server/core/post.ts    # evergreen demo-post creator
src/client/splash.tsx  # inline feed view
src/client/game.tsx    # expanded game view
src/client/hooks/useHueGame.ts  # state + practice mode + share
```

## Commands
```bash
npm install
npm run test:unit    # game-logic tests (node --test, no Reddit needed)
npm run test:types   # tsc
npm run lint         # eslint
npm run build        # vite build (client + server bundles)
npm run dev          # devvit playtest (needs Reddit login)
npm run deploy       # type-check + lint + devvit upload
```

## Notes
- The app does **not** need to be published for the hackathon — upload +
  playtest only, keep it private (per Devpost instructions).
- The daily target is generated server-side from the UTC date and is never
  sent to the client until the game ends. Scoring is server-side.
- One play per user per day (state keyed by user + date, not by post).
