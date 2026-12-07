import { useCallback, useEffect, useState } from 'react';
import { showToast } from '@devvit/web/client';
import type { GameState, GuessRecord, GuessResponse, StateResponse } from '../../shared/api';
import {
  MAX_GUESSES,
  hexOf,
  scoreGuess,
  targetForDate,
} from '../../shared/puzzle';
import type { RGB } from '../../shared/puzzle';

export type Mode = 'daily' | 'practice';

type PracticeState = {
  target: RGB;
  guesses: GuessRecord[];
  won: boolean;
  finished: boolean;
};

const newPractice = (): PracticeState => ({
  target: targetForDate(`practice-${Date.now()}-${Math.random()}`),
  guesses: [],
  won: false,
  finished: false,
});

export const buildShareText = (
  day: string,
  guesses: GuessRecord[],
  won: boolean,
  streak: number
): string => {
  const lines = [`🎨 Hue of the Day — ${day}`];
  if (won) {
    lines.push(`Matched in ${guesses.length}/${MAX_GUESSES}! 🔥 streak ${streak}`);
  } else {
    lines.push(`No match today — streak reset.`);
  }
  for (const g of guesses) {
    lines.push(`${hexOf(g.rgb)} — ${g.similarity}%`);
  }
  lines.push('Play on Reddit: r/hueoftheday');
  return lines.join('\n');
};

export const useHueGame = () => {
  const [state, setState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<Mode>('daily');
  const [practice, setPractice] = useState<PracticeState>(() => newPractice());

  const loadState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: StateResponse = await res.json();
      if (data.type !== 'state') throw new Error('Unexpected response');
      setState(data.state);
      setError(null);
    } catch (err) {
      console.error('Failed to load state', err);
      setError('Could not load the game. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial load on mount: the game state must come from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadState();
  }, [loadState]);

  const submitGuess = useCallback(
    async (rgb: RGB): Promise<boolean> => {
      if (mode === 'practice') {
        const score = scoreGuess(rgb, practice.target);
        const record: GuessRecord = {
          rgb,
          similarity: score.similarity,
          deltaE: score.deltaE,
          hints: score.hints,
        };
        const guesses = [...practice.guesses, record];
        const finished = score.won || guesses.length >= MAX_GUESSES;
        setPractice({ ...practice, guesses, won: practice.won || score.won, finished });
        return true;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rgb),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { message?: string } | null;
          throw new Error(data?.message ?? `HTTP ${res.status}`);
        }
        const data: GuessResponse = await res.json();
        if (data.type !== 'guess') throw new Error('Unexpected response');
        await loadState();
        return true;
      } catch (err) {
        console.error('Failed to submit guess', err);
        showToast(err instanceof Error ? err.message : 'Could not submit guess.');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [mode, practice, loadState]
  );

  const resetPractice = useCallback(() => setPractice(newPractice()), []);

  const shareResult = useCallback(async () => {
    if (!state) return;
    const text = buildShareText(state.day, state.guesses, state.won, state.streak);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Result copied — paste it in the comments!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Result copied — paste it in the comments!');
    }
  }, [state]);

  return {
    state,
    loading,
    error,
    submitting,
    mode,
    setMode,
    practice,
    resetPractice,
    submitGuess,
    shareResult,
    reload: loadState,
  } as const;
};
