import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode } from '@devvit/web/client';
import { useHueGame } from './hooks/useHueGame';

export const Splash = () => {
  const { state, loading } = useHueGame();

  return (
    <div className="flex relative flex-col justify-center items-center min-h-screen gap-4 bg-white dark:bg-gray-900 px-4">
      <div className="w-full max-w-[420px] rounded-3xl overflow-hidden shadow-lg border border-gray-200 dark:border-gray-700">
        <div className="h-2 bg-gradient-to-r from-red-500 via-amber-400 via-emerald-500 to-blue-500" />
        <div className="flex flex-col items-center gap-2 px-4 py-6 bg-gradient-to-b from-amber-50 to-white dark:from-gray-800 dark:to-gray-900">
          <span className="text-5xl" role="img" aria-label="Artist palette">
            🎨
          </span>
          <h1 className="text-2xl font-black text-center text-gray-900 dark:text-white">
            Hue of the Day
          </h1>
          <p className="text-sm text-center text-gray-600 dark:text-gray-300">
            One hidden color a day. Six guesses. Can you match it?
          </p>
          <p className="text-xs font-mono font-bold text-gray-500 dark:text-gray-400">
            {state?.day ?? (loading ? '…' : '')}
          </p>
          {state && state.streak > 0 && (
            <p className="text-sm font-bold text-orange-600 dark:text-orange-400">
              🔥 {state.streak}-day streak
            </p>
          )}
          {state?.finished && (
            <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {state.won ? '✅ You matched today’s hue!' : 'You already played today — come back tomorrow.'}
            </p>
          )}
          <button
            className="flex items-center justify-center bg-[#d93900] dark:bg-orange-600 text-white w-auto h-11 rounded-full cursor-pointer transition-colors px-6 mt-2 font-bold hover:bg-[#c23300] dark:hover:bg-orange-700"
            onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          >
            {state?.finished ? 'See results' : '▶ Play today’s hue'}
          </button>
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
            Hey {context.username ?? 'player'} — same color for everyone, new one tomorrow.
          </p>
        </div>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
