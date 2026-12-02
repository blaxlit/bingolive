import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  LogOut,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { BingoBall, RoomState, WinPattern, WinnerRecord } from '../types';
import {
  LETTERS,
  LETTER_STYLES,
  PATTERN_LABELS,
  getLetterForNumber,
} from '../lib/socket';
import { playBingoFanfare, playReveal, playTick } from '../lib/sound';
import { BrandMark, IconControls } from './IconControls';

interface HostViewProps {
  room: RoomState;
  dark: boolean;
  onToggleDark: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  onSetPattern: (pattern: WinPattern) => void;
  onStartGame: () => void;
  onDrawNumber: () => Promise<BingoBall | null>;
  onNewRound: () => void;
  onExit: () => void;
  latestWinner: WinnerRecord | null;
  onDismissWinner: () => void;
}

export function HostView({
  room,
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
  onSetPattern,
  onStartGame,
  onDrawNumber,
  onNewRound,
  onExit,
  latestWinner,
  onDismissWinner,
}: HostViewProps) {
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [useLanUrl, setUseLanUrl] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [displayBall, setDisplayBall] = useState<BingoBall | null>(room.latestBall);
  const [autoDraw, setAutoDraw] = useState(false);

  const spinTimerRef = useRef<number | null>(null);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  // Sync display ball when room resets or reconnects
  useEffect(() => {
    if (!spinning) {
      setDisplayBall(room.latestBall);
    }
  }, [room.latestBall, room.round, spinning]);

  // Fetch LAN IP when hosted on localhost so local phone testing works cleanly
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ) {
      fetch('/api/lan-info')
        .then((r) => r.json())
        .then((d: { lanIp?: string | null }) => {
          if (d.lanIp) setLanIp(d.lanIp);
        })
        .catch(() => {});
    }
  }, []);

  // Confetti & fanfare when a winner is verified
  useEffect(() => {
    if (!latestWinner) return;
    setAutoDraw(false);
    playBingoFanfare(soundRef.current);
    confetti({
      particleCount: 110,
      spread: 75,
      origin: { y: 0.58 },
    });
  }, [latestWinner]);

  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocalhost && lanIp && useLanUrl) {
      const portPart = window.location.port ? `:${window.location.port}` : '';
      return `${window.location.protocol}//${lanIp}${portPart}/?pin=${room.pin}`;
    }
    return `${window.location.origin}/?pin=${room.pin}`;
  }, [lanIp, useLanUrl, room.pin]);

  const triggerDraw = useCallback(async () => {
    if (spinning || room.remainingCount === 0) return;
    setSpinning(true);

    const calledSet = new Set(room.calledNumbers);
    const uncalledPool = Array.from({ length: 75 }, (_, i) => i + 1).filter(
      (n) => !calledSet.has(n)
    );

    const finalBallPromise = onDrawNumber();

    let step = 0;
    const totalTicks = 11;
    const tick = async () => {
      step += 1;
      if (step < totalTicks && uncalledPool.length > 0) {
        const randNum = uncalledPool[Math.floor(Math.random() * uncalledPool.length)];
        setDisplayBall({ number: randNum, letter: getLetterForNumber(randNum) });
        playTick(soundRef.current, step * 25);
        const delay = 45 + step * 9;
        spinTimerRef.current = window.setTimeout(tick, delay);
      } else {
        const finalBall = await finalBallPromise;
        if (finalBall) {
          setDisplayBall(finalBall);
          playReveal(soundRef.current);
        }
        setSpinning(false);
      }
    };

    tick();
  }, [spinning, room.remainingCount, room.calledNumbers, onDrawNumber]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  // Auto-draw interval
  useEffect(() => {
    if (!autoDraw || room.status !== 'playing' || room.remainingCount === 0 || latestWinner) {
      return;
    }
    const id = window.setInterval(() => {
      triggerDraw();
    }, 5500);
    return () => window.clearInterval(id);
  }, [autoDraw, room.status, room.remainingCount, latestWinner, triggerDraw]);

  // Spacebar shortcut to draw
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && room.status === 'playing' && !latestWinner && !showQrModal) {
        if ((e.target as HTMLElement)?.tagName === 'BUTTON') return;
        e.preventDefault();
        triggerDraw();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [room.status, latestWinner, showQrModal, triggerDraw]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  const calledSet = useMemo(() => new Set(room.calledNumbers), [room.calledNumbers]);
  const recentBalls = useMemo(() => {
    return room.calledNumbers
      .slice(-6)
      .reverse()
      .map((n) => ({ number: n, letter: getLetterForNumber(n) }));
  }, [room.calledNumbers]);

  const activeStyle = displayBall ? LETTER_STYLES[displayBall.letter] : null;

  return (
    <div className="min-h-dvh flex flex-col px-4 py-4 sm:px-6 lg:px-8">
      {/* Top Projector Bar */}
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-2.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-4">
          <BrandMark />
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">PIN</span>
            <button
              type="button"
              onClick={handleCopyLink}
              title="Copy join link"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-1 font-mono text-lg font-extrabold tracking-widest text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {room.pin}
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <QrCode className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            QR Join
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Pattern Selector */}
          <div className="hidden md:flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-950">
            {(Object.keys(PATTERN_LABELS) as WinPattern[]).map((p) => {
              const active = room.pattern === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSetPattern(p)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {PATTERN_LABELS[p].label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Users className="h-3.5 w-3.5" />
            <span className="font-mono">{room.players.filter((p) => p.connected).length}</span>
            <span className="hidden sm:inline">online</span>
          </div>

          {room.status === 'playing' && (
            <button
              type="button"
              onClick={() => {
                setAutoDraw(false);
                onNewRound();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Round
            </button>
          )}

          <IconControls
            dark={dark}
            onToggleDark={onToggleDark}
            soundOn={soundOn}
            onToggleSound={onToggleSound}
          />

          <button
            type="button"
            onClick={onExit}
            title="Leave host room"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      {room.status === 'lobby' ? (
        <main className="mx-auto my-auto grid w-full max-w-6xl gap-6 py-6 lg:grid-cols-12">
          {/* Left: QR + PIN Invite */}
          <section className="flex flex-col items-center justify-between rounded-3xl border border-slate-200/90 bg-white p-7 text-center shadow-lg shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none lg:col-span-5">
            <div className="w-full">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                Round {room.round} Lobby
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Scan to join
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Or enter PIN <span className="font-mono font-bold text-slate-900 dark:text-white">{room.pin}</span> at{' '}
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {joinUrl.replace(/^https?:\/\//, '').split('/?')[0]}
                </span>
              </p>
            </div>

            <div className="my-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700">
              <QRCodeSVG value={joinUrl} size={210} level="M" includeMargin={false} />
            </div>

            {lanIp && (
              <button
                type="button"
                onClick={() => setUseLanUrl((v) => !v)}
                className="mb-4 text-xs font-medium text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
              >
                {useLanUrl ? `Using LAN IP (${lanIp}) for phone scan` : 'Using localhost URL'} • Switch
              </button>
            )}

            <div className="w-full space-y-3">
              {/* Mobile/tablet pattern selector */}
              <div className="flex md:hidden items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
                {(Object.keys(PATTERN_LABELS) as WinPattern[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSetPattern(p)}
                    className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-bold cursor-pointer ${
                      room.pattern === p
                        ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {PATTERN_LABELS[p].label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onStartGame}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                Start Game
              </button>
            </div>
          </section>

          {/* Right: Live Player Roster */}
          <section className="flex flex-col rounded-3xl border border-slate-200/90 bg-white p-7 shadow-lg shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Players in Lobby
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Win mode: <strong className="text-slate-700 dark:text-slate-200">{PATTERN_LABELS[room.pattern].label}</strong> ({PATTERN_LABELS[room.pattern].hint})
                </p>
              </div>
              <span className="rounded-2xl bg-slate-100 px-3.5 py-1.5 font-mono text-sm font-extrabold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                {room.players.length} joined
              </span>
            </div>

            {room.players.length === 0 ? (
              <div className="my-auto flex flex-col items-center justify-center py-16 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                  <Users className="h-6 w-6" />
                </div>
                <p className="text-base font-bold text-slate-700 dark:text-slate-200">
                  Waiting for players to scan in…
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-400">
                  Players receive a unique randomized 5×5 card as soon as they enter the PIN.
                </p>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap content-start gap-2.5 overflow-y-auto max-h-[380px]">
                {room.players.map((p) => (
                  <div
                    key={p.playerId}
                    className={`animate-pop-in inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-bold transition-opacity ${
                      p.connected
                        ? 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
                        : 'border-slate-200/60 bg-slate-50/50 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        p.connected ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    {p.name}
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      ) : (
        /* Active Game 16:9 Projector Layout */
        <main className="mx-auto my-auto grid w-full max-w-7xl gap-5 py-4 lg:grid-cols-12 lg:items-stretch">
          {/* Left Stage: Ball Tumbler Spotlight & Draw Controls */}
          <section className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-lg shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Round {room.round} • {PATTERN_LABELS[room.pattern].label}
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">
                {room.calledNumbers.length} / 75 called
              </span>
            </div>

            {/* Ball Spotlight */}
            <div className="my-6 flex flex-col items-center justify-center">
              {displayBall && activeStyle ? (
                <div
                  key={spinning ? 'spinning' : displayBall.number}
                  className={`relative flex h-52 w-52 flex-col items-center justify-center rounded-full border-8 border-white bg-slate-50 shadow-2xl ring-8 dark:border-slate-800 dark:bg-slate-950 ${
                    activeStyle.ring
                  } ${!spinning ? 'animate-pop-in' : 'scale-95 transition-transform'}`}
                >
                  <span
                    className={`mb-1 rounded-full px-4 py-0.5 text-sm font-extrabold tracking-widest ${activeStyle.badge}`}
                  >
                    {displayBall.letter}
                  </span>
                  <span className="font-mono text-7xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {displayBall.number}
                  </span>
                </div>
              ) : (
                <div className="flex h-52 w-52 flex-col items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50/70 text-center dark:border-slate-700 dark:bg-slate-950/50">
                  <span className="text-sm font-bold text-slate-400">Ready to draw</span>
                  <span className="mt-1 text-xs text-slate-400">Press Space or Draw</span>
                </div>
              )}

              {/* Recent 5 History */}
              <div className="mt-6 flex min-h-9 flex-wrap items-center justify-center gap-2">
                {recentBalls.slice(1).map((b) => (
                  <span
                    key={b.number}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono text-xs font-bold ${LETTER_STYLES[b.letter].soft}`}
                  >
                    <span>{b.letter}</span>
                    <span>{b.number}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Draw Controls */}
            <div className="space-y-3">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={spinning || room.remainingCount === 0}
                  onClick={triggerDraw}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {room.remainingCount === 0
                    ? 'All 75 Drawn'
                    : spinning
                    ? 'Drawing…'
                    : 'Draw Number'}
                  {!spinning && room.remainingCount > 0 && (
                    <kbd className="ml-1 hidden rounded-md bg-indigo-500/60 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-100 sm:inline">
                      Space
                    </kbd>
                  )}
                </button>

                <button
                  type="button"
                  disabled={room.remainingCount === 0}
                  onClick={() => setAutoDraw((v) => !v)}
                  title={autoDraw ? 'Pause auto-draw' : 'Auto-draw every 5.5s'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-4 py-4 text-xs font-bold transition-colors cursor-pointer ${
                    autoDraw
                      ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {autoDraw ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span className="hidden sm:inline">{autoDraw ? 'Auto On' : 'Auto'}</span>
                </button>
              </div>

              {room.winners.length > 0 && (
                <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="h-4 w-4" />
                    Winners: {room.winners.map((w) => w.name).join(', ')}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Right Master 5x15 Board */}
          <section className="flex flex-col justify-center rounded-3xl border border-slate-200/90 bg-white p-5 shadow-lg shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none lg:col-span-7 sm:p-6">
            <div className="space-y-2.5">
              {LETTERS.map((letter, rowIdx) => {
                const style = LETTER_STYLES[letter];
                const start = rowIdx * 15 + 1;
                const nums = Array.from({ length: 15 }, (_, i) => start + i);
                return (
                  <div key={letter} className="grid grid-cols-16 items-center gap-1.5">
                    <div
                      className={`flex aspect-square items-center justify-center rounded-xl font-extrabold text-sm sm:text-base ${style.badge}`}
                    >
                      {letter}
                    </div>
                    {nums.map((n) => {
                      const isCalled = calledSet.has(n);
                      const isLatest = !spinning && displayBall?.number === n;
                      return (
                        <div
                          key={n}
                          className={`flex aspect-square items-center justify-center rounded-xl font-mono text-xs font-bold tabular-nums transition-all sm:text-sm ${
                            isLatest
                              ? `${style.badge} ring-4 ${style.ring} scale-105 shadow-md`
                              : isCalled
                              ? `${style.soft} font-extrabold`
                              : 'bg-slate-100/70 text-slate-300 dark:bg-slate-800/50 dark:text-slate-600'
                          }`}
                        >
                          {n}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* QR Modal for mid-game latecomers */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="animate-pop-in relative w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Join Room {room.pin}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Scan to receive a card immediately</p>
            <div className="my-5 inline-block rounded-2xl border border-slate-200 bg-white p-3">
              <QRCodeSVG value={joinUrl} size={200} level="M" />
            </div>
            <p className="break-all rounded-xl bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {joinUrl}
            </p>
          </div>
        </div>
      )}

      {/* Verified Winner Celebration Overlay */}
      {latestWinner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="animate-pop-in w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
              <Trophy className="h-7 w-7" />
            </div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              Verified Bingo!
            </p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {latestWinner.name} wins!
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Completed {PATTERN_LABELS[room.pattern].label} in {latestWinner.calledCount} calls
            </p>

            {/* Verified mini card preview */}
            <div className="mx-auto my-5 max-w-[260px] rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-1.5 grid grid-cols-5 gap-1">
                {LETTERS.map((l) => (
                  <div key={l} className="text-center text-[11px] font-extrabold text-slate-400">
                    {l}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {latestWinner.card.map((row, r) =>
                  row.map((val, c) => {
                    const isWinCell = latestWinner.winningCells.some(([wr, wc]) => wr === r && wc === c);
                    const isMarked = latestWinner.marked[r][c];
                    return (
                      <div
                        key={`${r}-${c}`}
                        className={`flex aspect-square items-center justify-center rounded-lg font-mono text-xs font-bold ${
                          isWinCell
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : isMarked
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                            : 'bg-white text-slate-400 dark:bg-slate-900 dark:text-slate-600'
                        }`}
                      >
                        {val === 0 ? '★' : val}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onDismissWinner}
                className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismissWinner();
                  onNewRound();
                }}
                className="flex-1 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition-colors cursor-pointer"
              >
                New Round
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
