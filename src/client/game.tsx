import './index.css';

import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useHueGame } from './hooks/useHueGame';
import type { Mode } from './hooks/useHueGame';
import { ColorOrb } from './components/ColorOrb';
import {
  MAX_GUESSES,
  cssOf,
  hexOf,
  warmthLabel,
} from '../shared/puzzle';
import type { RGB } from '../shared/puzzle';
import type { GuessRecord } from '../shared/api';

const CHANNELS = [
  { key: 'r', label: 'Red', color: '#ef4444' },
  { key: 'g', label: 'Green', color: '#22c55e' },
  { key: 'b', label: 'Blue', color: '#3b82f6' },
] as const;

type ChannelKey = (typeof CHANNELS)[number]['key'];

const hintText = (h: 'high' | 'low' | 'ok'): string =>
  h === 'high' ? 'too high ↓' : h === 'low' ? 'too low ↑' : 'spot on ✓';

const GuessRow = ({ guess, index }: { guess: GuessRecord; index: number }) => (
  <div className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2">
    <span className="text-xs font-bold text-gray-400 w-4">#{index + 1}</span>
    <span
      className="w-9 h-9 rounded-lg border border-black/10 shrink-0"
      style={{ backgroundColor: cssOf(guess.rgb) }}
      aria-label={`Guess color ${hexOf(guess.rgb)}`}
    />
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-semibold text-gray-900 dark:text-white">
          {hexOf(guess.rgb)}
        </span>
        <span className="text-sm font-bold text-gray-900 dark:text-white">
          {guess.similarity}% · {warmthLabel(guess.similarity)}
        </span>
      </div>
      <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 mt-1 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-violet-600"
          style={{ width: `${guess.similarity}%` }}
        />
      </div>
      <div className="flex gap-2 mt-1 text-[11px] text-gray-500 dark:text-gray-400">
        <span>R {hintText(guess.hints.r)}</span>
        <span>G {hintText(guess.hints.g)}</span>
        <span>B {hintText(guess.hints.b)}</span>
      </div>
    </div>
  </div>
);

const Slider = ({
  channel,
  value,
  onChange,
  disabled,
}: {
  channel: (typeof CHANNELS)[number];
  value: number;
  onChange: (v: number) => void;
  disabled: boolean;
}) => (
  <label className="block">
    <span className="flex justify-between text-sm font-semibold text-gray-700 dark:text-gray-200">
      <span>{channel.label}</span>
      <span className="font-mono">{value}</span>
    </span>
    <input
      type="range"
      min={0}
      max={255}
      value={value}
      disabled={disabled}
      aria-label={`${channel.label} channel`}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-2 cursor-pointer"
      style={{ accentColor: channel.color }}
    />
  </label>
);

const DistributionBars = ({ dist }: { dist: Record<number, number> }) => {
  const max = Math.max(1, ...Object.values(dist));
  return (
    <div className="space-y-1">
      {[1, 2, 3, 4, 5, 6].map((n) => {
        const count = dist[n] ?? 0;
        return (
          <div key={n} className="flex items-center gap-2 text-xs">
            <span className="w-3 font-bold text-gray-500">{n}</span>
            <div className="flex-1 h-4 rounded bg-gray-100 dark:bg-gray-700 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-rose-500"
                style={{ width: `${Math.max(count > 0 ? 8 : 0, (count / max) * 100)}%` }}
              />
            </div>
            <span className="w-6 text-right font-mono text-gray-500">{count}</span>
          </div>
        );
      })}
    </div>
  );
};

export const App = () => {
  const {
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
  } = useHueGame();

  const [rgb, setRgb] = useState<RGB>({ r: 128, g: 128, b: 128 });

  const setChannel = (key: ChannelKey, v: number) =>
    setRgb((prev) => ({ ...prev, [key]: v }));

  const dailyFinished = state?.finished ?? false;
  const dailyGuesses = state?.guesses ?? [];
  const isPractice = mode === 'practice';
  const guesses = isPractice ? practice.guesses : dailyGuesses;
  const finished = isPractice ? practice.finished : dailyFinished;
  const won = isPractice ? practice.won : (state?.won ?? false);
  const guessesLeft = MAX_GUESSES - guesses.length;

  const handleSubmit = async () => {
    const ok = await submitGuess(rgb);
    if (ok && !isPractice) setRgb({ r: 128, g: 128, b: 128 });
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setRgb({ r: 128, g: 128, b: 128 });
  };

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 text-gray-900 dark:text-white">
      <div className="h-1.5 bg-gradient-to-r from-red-500 via-amber-400 via-emerald-500 to-blue-500" />
      <div className="max-w-md mx-auto px-4 py-4 flex flex-col gap-4">
        <header className="text-center">
          <h1 className="text-2xl font-black tracking-tight">🎨 Hue of the Day</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {state?.day ?? ''} · Match the hidden color in {MAX_GUESSES} guesses
          </p>
          {state && state.streak > 0 && (
            <p className="text-sm font-bold text-orange-600 dark:text-orange-400 mt-1">
              🔥 {state.streak}-day streak
              {state.bestStreak > state.streak ? ` (best ${state.bestStreak})` : ''}
            </p>
          )}
        </header>

        <div className="flex rounded-full bg-gray-100 dark:bg-gray-800 p-1">
          {(
            [
              { key: 'daily', label: 'Daily' },
              { key: 'practice', label: 'Practice' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => switchMode(t.key)}
              className={`flex-1 py-1.5 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                mode === t.key
                  ? 'bg-white dark:bg-gray-900 shadow text-gray-900 dark:text-white'
                  : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <details className="text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded-xl px-3 py-2">
          <summary className="cursor-pointer font-semibold text-gray-800 dark:text-gray-100">
            How to play
          </summary>
          <p className="mt-1">
            Every day hides one color. Move the sliders, watch your 3D orb,
            and submit. After each guess you see how close you are (similarity %)
            and whether each channel is too high, too low, or spot on. Match at
            95% or better to win. Practice mode is unlimited and doesn’t touch
            your streak.
          </p>
        </details>

        {loading && <p className="text-center text-gray-500 py-8">Loading today’s hue…</p>}
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 px-3 py-2 text-sm">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="flex items-center gap-3">
              <ColorOrb
                rgb={rgb}
                size={96}
                celebrate={finished && won}
                label="Your current color preview"
              />
              <div className="flex-1 space-y-2">
                {CHANNELS.map((ch) => (
                  <Slider
                    key={ch.key}
                    channel={ch}
                    value={rgb[ch.key]}
                    onChange={(v) => setChannel(ch.key, v)}
                    disabled={finished || submitting}
                  />
                ))}
                <p className="font-mono text-sm font-bold">{hexOf(rgb)}</p>
              </div>
            </div>

            <button
              onClick={() => void handleSubmit()}
              disabled={finished || submitting}
              className="w-full py-3 rounded-full bg-[#d93900] hover:bg-[#c23300] disabled:opacity-40 text-white font-bold cursor-pointer disabled:cursor-default transition-colors"
            >
              {submitting
                ? 'Checking…'
                : finished
                  ? isPractice
                    ? 'Practice round over'
                    : 'Come back tomorrow'
                  : `Submit guess (${guessesLeft} left)`}
            </button>

            {guesses.length > 0 && (
              <div className="space-y-2">
                {guesses.map((g, i) => (
                  <GuessRow key={`${hexOf(g.rgb)}-${i}`} guess={g} index={i} />
                ))}
              </div>
            )}

            {finished && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-4 space-y-3">
                <h2 className="text-lg font-black text-center">
                  {won
                    ? `🎉 Matched in ${guesses.length}/${MAX_GUESSES}!`
                    : '😢 No match today'}
                </h2>
                <div className="flex items-center justify-center gap-3">
                  <ColorOrb
                    rgb={isPractice ? practice.target : (state?.target ?? { r: 0, g: 0, b: 0 })}
                    size={56}
                    label="Today's hidden color"
                  />
                  <div className="text-sm">
                    <p className="text-gray-500 dark:text-gray-400">Today’s hue was</p>
                    <p className="font-mono font-bold text-base">
                      {hexOf(isPractice ? practice.target : (state?.target ?? { r: 0, g: 0, b: 0 }))}
                    </p>
                  </div>
                </div>
                {!isPractice && state && (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-center text-sm">
                      <div className="rounded-xl bg-white dark:bg-gray-900 py-2">
                        <p className="text-lg font-black">{state.streak}</p>
                        <p className="text-gray-500">Streak</p>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-gray-900 py-2">
                        <p className="text-lg font-black">
                          {state.played > 0 ? Math.round((state.wonCount / state.played) * 100) : 0}%
                        </p>
                        <p className="text-gray-500">Win rate</p>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-gray-900 py-2">
                        <p className="text-lg font-black">{state.played}</p>
                        <p className="text-gray-500">Played</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-500 mb-1">
                        How everyone did today ({state.playedToday} played)
                      </p>
                      <DistributionBars dist={state.distribution} />
                    </div>
                    <button
                      onClick={() => void shareResult()}
                      className="w-full py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer transition-colors"
                    >
                      📋 Copy result to share in comments
                    </button>
                  </>
                )}
                {isPractice && (
                  <button
                    onClick={() => {
                      resetPractice();
                      setRgb({ r: 128, g: 128, b: 128 });
                    }}
                    className="w-full py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer transition-colors"
                  >
                    🎲 New random color
                  </button>
                )}
              </div>
            )}

            <p className="text-center text-[11px] text-gray-400 dark:text-gray-500">
              One hidden color a day · same for everyone · scores are checked
              server-side
            </p>
          </>
        )}
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
