# Hue of the Day — Deploy & Submit Guide

Everything below needs the Reddit/Devvit account track (separate from this
build). Nothing here has been submitted yet.

## 0. Prerequisites
- A Reddit account (the developer account; a separate account for dev is fine).
- Node.js ≥ 24, npm, the Devvit CLI (`devvit` 0.15.4, installed via `npm install`).
- This repo, with `npm install` done and `npm run build` passing.

## 1. Log in + register the app
```bash
npx devvit login          # browser OAuth — log in, click Allow
npx devvit init --force   # registers the app name `hue-of-the-day`
```
If playtest says the app doesn't exist, `npx devvit init --force` fixes it
(the name comes from `devvit.json`).

## 2. Playtest (local dev loop)
```bash
npm run dev               # = devvit playtest
```
Devvit creates a private test subreddit and installs the app there.
Open the playtest URL (`reddit.com/r/<app>_dev/?playtest=hue-of-the-day`),
play a full daily game (win + lose paths), check streaks, distribution,
and the share button. Watch logs with `npx devvit logs r/<app>_dev`.

Acceptance checklist for playtest:
- [ ] Splash (inline) loads fast in the feed, shows date + streak + Play.
- [ ] Game opens in expanded mode, sliders + live swatch work.
- [ ] A guess returns similarity % + correct R/G/B hints.
- [ ] Win at ≥95% reveals the target; loss after 6 guesses reveals it too.
- [ ] Refresh keeps today's state (no replay after finishing).
- [ ] Practice mode works with random targets, no streak change.
- [ ] Distribution bars update after finishing.
- [ ] Share button copies a result card.

## 3. Upload (private — do NOT publish)
```bash
npm run deploy            # type-check + lint + devvit upload
```
The app stays private. **Do not run `devvit publish`** — the hackathon
explicitly asks to wait until after it concludes.

## 4. Demo post (what the judges will play)
1. Install the app on a public subreddit with **fewer than 200 members**
   that you moderate (create one for the demo if needed).
2. In that subreddit, use the mod menu **"Create a new post"** (Hue of the Day)
   — it creates the evergreen post `🎨 Hue of the Day — guess today’s hidden color`.
3. Open the post, play once to confirm it works live, then leave it alone
   (the puzzle refreshes itself every UTC day).
4. Copy the post URL — this is the demo link for Devpost.

## 5. Demo video (< 1 min, optional but recommended)
Screen-record: feed → tap Play → one guess with hints → end card with
streak + distribution. Keep it under 1 minute, upload to YouTube (Public
or Unlisted), copy the link.

## 6. Submit to Devpost (before 9 Dec 2026 09:00 WIB)
- Devpost project: https://redditgameofday2026.devpost.com/ → "Enter a submission".
- **App listing:** link to the app on developers.reddit.com
  (`developers.reddit.com/apps/hue-of-the-day`).
- **Demo post:** link to the subreddit post from step 4.
- **Description:** what the game is, how the daily loop works: daily hidden
  color, 6 guesses, server-side Delta E scoring, streaks, distribution,
  practice mode. Note that it is built with Devvit Web (React + Hono + Redis).
- **Video:** the demo video link (optional).
- **Devpost account:** the submitter needs a Devpost account (free).
- Do NOT submit the app for publishing on Reddit (step 3 warning stands).

## 7. After submitting
- Judging 9–16 Dec, winners ~17 Dec. The post keeps serving a fresh puzzle
  every day on its own — no maintenance needed.
- If the app is played from multiple posts, state is per user per day, so
  no double-counting.
