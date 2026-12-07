# Hue of the Day — Game Design

## Concept
A daily color-matching game. Every day (UTC) Reddit hides one vivid color.
You get **6 guesses**. Each guess: set the red / green / blue sliders and submit.
The server scores your color against the hidden target with perceptual color
distance (CIE76 Delta E in CIELAB) and tells you:

- a **similarity %** (100 − Delta E),
- per-channel hints: each of R / G / B is **too high / too low / spot on**.

Match at **≥ 95% similarity (Delta E ≤ 5)** and you win the day.
Target is revealed when the game ends (win or lose). One play per user per day.

## Why this game
- **Daily loop:** a fresh target every day, streaks, and a global distribution
  ("how did everyone do today?") bring players back.
- **Not a clone:** not Wordle, not trivia, not a platformer, not a space
  shooter — the hackathon explicitly warns against those.
- **Visual craft:** the whole game *is* color — sliders, live swatch preview,
  similarity meter, guess history as a strip of swatches.
- **Reddit-y:** community distribution, streaks, and a copyable share card
  meant to be pasted into the comments.
- **Fair + honest:** the target is generated server-side from the date and is
  never sent to the client until the game ends; scoring is server-side.

## Calibration
- Target: vivid colors only (HSL saturation 45–95%, lightness 35–70%),
  seeded deterministically from the UTC date (mulberry32 over FNV-1a).
- Hints have a ±4 tolerance per channel, so a disciplined player can
  binary-search all three channels in parallel and win in ~5 guesses.
  Verified by the bot simulation in `src/shared/puzzle.test.ts`
  (hint-following bot wins within 6 guesses on sampled dates).
- Practice mode: unlimited, client-side random target, no streak — for
  onboarding and for learning the mechanic.

## Structure (Devvit Web, React template)
- `src/shared/puzzle.ts` — pure logic: seed, target, RGB→Lab, Delta E,
  similarity, hints. Used by server (daily target + scoring) and client
  (practice mode). Unit-tested.
- `src/server/routes/api.ts` — `GET /api/state`, `POST /api/guess`.
  Redis: per-user day state, per-user profile (streak/played/won),
  per-day counters + win distribution.
- `src/client/splash.tsx` — inline feed view: date, streak, Play button.
- `src/client/game.tsx` — expanded view: sliders, guess history,
  end card with stats, distribution, share button.
- One evergreen post serves every day — the puzzle itself is the fresh
  daily content (no scheduler needed for the demo post).

## Judging criteria mapping
- Delightful UX: one-tap from feed, sliders + live preview, no setup screens.
- Polish: near-launch quality, dark-mode aware, legible, responsive.
- Reddit-y: distribution, streaks, share-to-comments.
- Daily Content: new target + streak pressure every day.
