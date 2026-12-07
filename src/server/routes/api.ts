import { Hono } from 'hono';
import { context, redis } from '@devvit/web/server';
import {
  MAX_GUESSES,
  scoreGuess,
  targetForDate,
  todayDateString,
  yesterdayDateString,
} from '../../shared/puzzle';
import type {
  Distribution,
  ErrorResponse,
  GameState,
  GuessRecord,
  GuessResponse,
  StateResponse,
} from '../../shared/api';
import type { RGB } from '../../shared/puzzle';

export const api = new Hono();

type DayState = {
  guesses: GuessRecord[];
  won: boolean;
  finished: boolean;
};

type Profile = {
  streak: number;
  bestStreak: number;
  played: number;
  won: number;
  lastPlayedDay: string;
};

const emptyDayState = (): DayState => ({ guesses: [], won: false, finished: false });

const emptyProfile = (): Profile => ({
  streak: 0,
  bestStreak: 0,
  played: 0,
  won: 0,
  lastPlayedDay: '',
});

const dayKey = (day: string, userId: string): string => `hue:day:${day}:u:${userId}`;
const profileKey = (userId: string): string => `hue:u:${userId}`;
const playedKey = (day: string): string => `hue:day:${day}:played`;
const wonKey = (day: string): string => `hue:day:${day}:won`;
const distKey = (day: string, n: number): string => `hue:day:${day}:dist:${n}`;

const parseJson = <T>(raw: string | null | undefined, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const loadDistribution = async (day: string): Promise<Distribution> => {
  const dist: Distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (let n = 1; n <= MAX_GUESSES; n++) {
    const raw = await redis.get(distKey(day, n));
    dist[n as keyof Distribution] = raw ? parseInt(raw, 10) || 0 : 0;
  }
  return dist;
};

const loadState = async (day: string, userId: string): Promise<GameState> => {
  const [dayRaw, profileRaw, distribution, playedRaw, wonRaw] = await Promise.all([
    redis.get(dayKey(day, userId)),
    redis.get(profileKey(userId)),
    loadDistribution(day),
    redis.get(playedKey(day)),
    redis.get(wonKey(day)),
  ]);
  const dayState = parseJson<DayState>(dayRaw, emptyDayState());
  const profile = parseJson<Profile>(profileRaw, emptyProfile());
  return {
    day,
    guesses: dayState.guesses,
    won: dayState.won,
    finished: dayState.finished,
    target: dayState.finished ? targetForDate(day) : null,
    streak: profile.streak,
    bestStreak: profile.bestStreak,
    played: profile.played,
    wonCount: profile.won,
    distribution,
    playedToday: playedRaw ? parseInt(playedRaw, 10) || 0 : 0,
    wonToday: wonRaw ? parseInt(wonRaw, 10) || 0 : 0,
  };
};

api.get('/state', async (c) => {
  const { userId } = context;
  if (!userId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Log in to Reddit to play.' }, 401);
  }
  const day = todayDateString();
  try {
    const state = await loadState(day, userId);
    return c.json<StateResponse>({ type: 'state', state });
  } catch (error) {
    console.error(`Hue state error for ${userId}:`, error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Could not load game state.' }, 500);
  }
});

type GuessBody = {
  r?: unknown;
  g?: unknown;
  b?: unknown;
};

const validChannel = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 255;

api.post('/guess', async (c) => {
  const { userId } = context;
  if (!userId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Log in to Reddit to play.' }, 401);
  }
  const day = todayDateString();
  const body = await c.req.json<GuessBody>().catch(() => ({} as GuessBody));
  if (!validChannel(body.r) || !validChannel(body.g) || !validChannel(body.b)) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Guess must be r, g, b integers 0-255.' },
      400
    );
  }
  const guessRgb: RGB = { r: body.r, g: body.g, b: body.b };

  try {
    const dayState = parseJson<DayState>(await redis.get(dayKey(day, userId)), emptyDayState());
    if (dayState.finished) {
      return c.json<ErrorResponse>(
        { status: 'error', message: "Today's game is already finished." },
        400
      );
    }
    if (dayState.guesses.length >= MAX_GUESSES) {
      return c.json<ErrorResponse>({ status: 'error', message: 'No guesses left today.' }, 400);
    }

    const target = targetForDate(day);
    const score = scoreGuess(guessRgb, target);
    const record: GuessRecord = {
      rgb: guessRgb,
      similarity: score.similarity,
      deltaE: score.deltaE,
      hints: score.hints,
    };
    dayState.guesses.push(record);
    const guessesUsed = dayState.guesses.length;
    const finished = score.won || guessesUsed >= MAX_GUESSES;
    dayState.won = dayState.won || score.won;
    dayState.finished = finished;
    await redis.set(dayKey(day, userId), JSON.stringify(dayState));

    const profile = parseJson<Profile>(await redis.get(profileKey(userId)), emptyProfile());
    if (finished) {
      const prevLastPlayed = profile.lastPlayedDay;
      profile.played += 1;
      profile.lastPlayedDay = day;
      if (score.won) {
        profile.won += 1;
        profile.streak = prevLastPlayed === yesterdayDateString() ? profile.streak + 1 : 1;
        profile.bestStreak = Math.max(profile.bestStreak, profile.streak);
        await redis.incrBy(wonKey(day), 1);
        await redis.incrBy(distKey(day, guessesUsed), 1);
      } else {
        profile.streak = 0;
      }
      await redis.set(profileKey(userId), JSON.stringify(profile));
      await redis.incrBy(playedKey(day), 1);
    }

    const distribution = await loadDistribution(day);
    return c.json<GuessResponse>({
      type: 'guess',
      guess: record,
      won: dayState.won,
      finished,
      guessesLeft: MAX_GUESSES - guessesUsed,
      target: finished ? target : null,
      streak: profile.streak,
      bestStreak: profile.bestStreak,
      played: profile.played,
      wonCount: profile.won,
      distribution,
    });
  } catch (error) {
    console.error(`Hue guess error for ${userId}:`, error);
    return c.json<ErrorResponse>({ status: 'error', message: 'Could not record guess.' }, 500);
  }
});
