import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { History, LogOut, Sparkles, Trophy, X } from 'lucide-react';
import type { PlayerSession, RoomState, WinnerRecord } from '../types';
import {
  LETTERS,
  LETTER_STYLES,
  PATTERN_LABELS,
  getLetterForNumber,
} from '../lib/socket';
import { playBingoFanfare, playError, playTap } from '../lib/sound';
import { IconControls } from './IconControls';

interface PlayerViewProps {
  room: RoomState;
  player: PlayerSession;
  connected: boolean;
  dark: boolean;
  onToggleDark: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  onToggleCell: (row: number, col: number) => void;
  onClaimBingo: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
  latestWinner: WinnerRecord | null;
}

export function PlayerView({
  room,
  player,
  connected,
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
  onToggleCell,
  onClaimBingo,
  onLeave,
  latestWinner,
}: PlayerViewProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shakeBtn, setShakeBtn] = useState(false);

  const isWinner = room.winners.some((w) => w.playerId === player.playerId);
  const myWinRecord = room.winners.find((w) => w.playerId === player.playerId);

  useEffect(() => {
    if (latestWinner?.playerId === player.playerId) {
      playBingoFanfare(soundOn);
      confetti({ particleCount: 95, spread: 70, origin: { y: 0.65 } });
    }
  }, [latestWinner, player.playerId, soundOn]);

  const recentCalled = useMemo(() => {
    return [...room.calledNumbers].reverse().map((n) => ({
      number: n,
      letter: getLetterForNumber(n),
    }));
  }, [room.calledNumbers]);

  async function handleBingoClick() {
    if (claiming || isWinner) return;
    setClaiming(true);
    setFeedback(null);
    const res = await onClaimBingo();
    setClaiming(false);
    if (!res.ok) {
      playError(soundOn);
      setShakeBtn(true);
      setFeedback(res.error ?? 'Not a valid Bingo yet!');
      setTimeout(() => setShakeBtn(false), 400);
      setTimeout(() => setFeedback(null), 3200);
    }
  }

  function handleCellTap(r: number, c: number) {
    if (r === 2 && c === 2) return;
    const nextState = !player.marked[r][c];
    playTap(soundOn, nextState);
    onToggleCell(r, c);
  }

  const latestBall = room.latestBall;
  const latestStyle = latestBall ? LETTER_STYLES[latestBall.letter] : null;

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col justify-between px-3.5 py-3 select-none">
      {/* Slim Mobile Top Bar */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              connected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
            }`}
            title={connected ? 'Connected' : 'Reconnecting…'}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {player.name}
            </p>
            <p className="font-mono text-[11px] font-semibold text-slate-400">
              PIN {room.pin} • {PATTERN_LABELS[room.pattern].label}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <IconControls
            dark={dark}
            onToggleDark={onToggleDark}
            soundOn={soundOn}
            onToggleSound={onToggleSound}
          />
          <button
            type="button"
            onClick={onLeave}
            title="Leave room"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Current Call / Lobby Status Strip */}
      <div className="my-2">
        {room.status === 'lobby' ? (
          <div className="flex items-center justify-between rounded-2xl border border-indigo-200/80 bg-indigo-50/80 px-4 py-2.5 dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              Waiting for host to start Round {room.round}…
            </div>
            <span className="font-mono text-[11px] font-bold text-indigo-500">Card ready</span>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Latest
              </span>
              {latestBall && latestStyle ? (
                <span
                  key={latestBall.number}
                  className={`animate-pop-in inline-flex items-center gap-1.5 rounded-xl px-3 py-1 font-mono text-sm font-extrabold ${latestStyle.badge}`}
                >
                  <span>{latestBall.letter}</span>
                  <span>{latestBall.number}</span>
                </span>
              ) : (
                <span className="text-xs font-semibold text-slate-400">No numbers yet</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <History className="h-3.5 w-3.5" />
              <span>{room.calledNumbers.length} called</span>
            </button>
          </div>
        )}

        {/* Winner Banner if someone else won */}
        {room.winners.length > 0 && (
          <div className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <Trophy className="h-3.5 w-3.5" />
            {isWinner
              ? 'You got BINGO this round!'
              : `${room.winners[room.winners.length - 1].name} hit BINGO!`}
          </div>
        )}
      </div>

      {/* 5x5 Bingo Card */}
      <main className="my-auto flex flex-col justify-center">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-3 shadow-lg shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none sm:p-4">
          {/* Column Headers */}
          <div className="mb-2 grid grid-cols-5 gap-2">
            {LETTERS.map((l) => (
              <div
                key={l}
                className={`flex h-8 items-center justify-center rounded-xl text-sm font-extrabold tracking-wider ${LETTER_STYLES[l].badge}`}
              >
                {l}
              </div>
            ))}
          </div>

          {/* 25 Cells */}
          <div className="grid grid-cols-5 gap-2">
            {player.card.map((row, r) =>
              row.map((num, c) => {
                const isFree = r === 2 && c === 2;
                const isMarked = player.marked[r][c];
                const isWinCell = myWinRecord?.winningCells.some(([wr, wc]) => wr === r && wc === c);

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellTap(r, c)}
                    className={`relative flex aspect-square items-center justify-center rounded-2xl font-mono text-lg font-extrabold tabular-nums transition-all active:scale-92 cursor-pointer sm:text-xl ${
                      isWinCell
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 ring-2 ring-emerald-300'
                        : isFree
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70'
                        : isMarked
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                        : 'bg-slate-100/90 text-slate-800 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {isFree ? (
                      <span className="text-[11px] font-sans font-extrabold tracking-wide">
                        ★ FREE
                      </span>
                    ) : (
                      num
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </main>

      {/* Sticky Bottom Claim Button */}
      <footer className="relative pt-2 pb-1">
        {feedback && (
          <div className="animate-pop-in absolute -top-11 left-1/2 w-max max-w-[92%] -translate-x-1/2 rounded-xl bg-slate-900 px-3.5 py-2 text-center text-xs font-semibold text-white shadow-lg dark:bg-slate-800">
            {feedback}
          </div>
        )}

        <button
          type="button"
          disabled={claiming || isWinner || room.status === 'lobby'}
          onClick={handleBingoClick}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-extrabold tracking-wide shadow-lg transition-all cursor-pointer ${
            shakeBtn ? 'animate-shake' : ''
          } ${
            isWinner
              ? 'bg-emerald-600 text-white shadow-emerald-600/25'
              : room.status === 'lobby'
              ? 'bg-slate-200 text-slate-400 shadow-none dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
              : 'bg-indigo-600 text-white shadow-indigo-600/25 hover:bg-indigo-500 active:scale-[0.98]'
          }`}
        >
          <Trophy className="h-5 w-5" />
          {isWinner ? 'BINGO VERIFIED!' : claiming ? 'Checking…' : 'BINGO!'}
        </button>
      </footer>

      {/* Called Numbers History Drawer */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => setShowHistory(false)}
        >
          <div
            className="animate-pop-in w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Called Numbers ({recentCalled.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {recentCalled.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">No numbers drawn yet.</p>
            ) : (
              <div className="flex max-h-64 flex-wrap gap-2 overflow-y-auto py-1">
                {recentCalled.map((b, idx) => (
                  <span
                    key={b.number}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-mono text-xs font-extrabold ${
                      idx === 0 ? LETTER_STYLES[b.letter].badge : LETTER_STYLES[b.letter].soft
                    }`}
                  >
                    <span>{b.letter}</span>
                    <span>{b.number}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
