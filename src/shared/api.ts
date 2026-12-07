import type { Hints, RGB } from './puzzle';

export type GuessRecord = {
  rgb: RGB;
  similarity: number;
  deltaE: number;
  hints: Hints;
};

export type Distribution = {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
  6: number;
};

export type GameState = {
  day: string;
  guesses: GuessRecord[];
  won: boolean;
  finished: boolean;
  /** Revealed only when the game is finished, otherwise null. */
  target: RGB | null;
  streak: number;
  bestStreak: number;
  played: number;
  wonCount: number;
  distribution: Distribution;
  playedToday: number;
  wonToday: number;
};

export type StateResponse = {
  type: 'state';
  state: GameState;
};

export type GuessResponse = {
  type: 'guess';
  guess: GuessRecord;
  won: boolean;
  finished: boolean;
  guessesLeft: number;
  /** Revealed only when the game is finished, otherwise null. */
  target: RGB | null;
  streak: number;
  bestStreak: number;
  played: number;
  wonCount: number;
  distribution: Distribution;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
