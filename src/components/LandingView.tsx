import { useEffect, useRef, useState } from 'react';
import { ArrowRight, MonitorPlay, RotateCcw, Sparkles } from 'lucide-react';
import { BrandMark, IconControls } from './IconControls';

interface LandingViewProps {
  initialPin: string;
  dark: boolean;
  onToggleDark: () => void;
  onJoinRoom: (pin: string, name: string) => Promise<string | null>;
  onCreateHostRoom: () => Promise<string | null>;
  savedSession: { type: 'host'; pin: string } | { type: 'player'; pin: string; name: string } | null;
  onResumeSession: () => void;
  onClearSavedSession: () => void;
}

export function LandingView({
  initialPin,
  dark,
  onToggleDark,
  onJoinRoom,
  onCreateHostRoom,
  savedSession,
  onResumeSession,
  onClearSavedSession,
}: LandingViewProps) {
  const [pin, setPin] = useState(initialPin);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'join' | 'host' | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialPin) {
      setPin(initialPin);
      nameInputRef.current?.focus();
    }
  }, [initialPin]);

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanPin = pin.trim();
    const cleanName = name.trim();
    if (!cleanPin) {
      setError('Enter the Room PIN shown on the host screen.');
      return;
    }
    if (!cleanName) {
      setError('Pick a nickname to join.');
      return;
    }
    setBusy('join');
    const err = await onJoinRoom(cleanPin, cleanName);
    setBusy(null);
    if (err) setError(err);
  }

  async function handleHostClick() {
    setError(null);
    setBusy('host');
    const err = await onCreateHostRoom();
    setBusy(null);
    if (err) setError(err);
  }

  return (
    <div className="min-h-dvh flex flex-col justify-between px-4 py-5 sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <BrandMark />
        <IconControls dark={dark} onToggleDark={onToggleDark} />
      </header>

      <main className="mx-auto my-auto w-full max-w-md py-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-900/70 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Live Multiplayer Bingo
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Join a live game
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Enter the room PIN from the big screen, or host your own room in one click.
          </p>
        </div>

        {savedSession && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm dark:border-indigo-900/60 dark:bg-indigo-950/40">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 dark:text-white truncate">
                {savedSession.type === 'host'
                  ? `Host Room ${savedSession.pin}`
                  : `${savedSession.name} • PIN ${savedSession.pin}`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Previous session found</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onResumeSession}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resume
              </button>
              <button
                type="button"
                onClick={onClearSavedSession}
                className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none sm:p-7">
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="pin-input"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Room PIN
              </label>
              <input
                id="pin-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="4829"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-center font-mono text-2xl font-extrabold tracking-[0.28em] text-slate-900 placeholder:text-slate-300 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-700 dark:focus:border-indigo-400 dark:focus:bg-slate-950 transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="name-input"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Your Nickname
              </label>
              <input
                ref={nameInputRef}
                id="name-input"
                type="text"
                maxLength={20}
                placeholder="e.g. Alex"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-600 dark:focus:border-indigo-400 dark:focus:bg-slate-950 transition-all"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy !== null}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
            >
              {busy === 'join' ? 'Joining…' : 'Join Game'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={busy !== null}
            onClick={handleHostClick}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-100 active:scale-[0.99] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            <MonitorPlay className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            {busy === 'host' ? 'Creating Room…' : 'Host a New Game (Projector View)'}
          </button>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-400 dark:text-slate-500">
        No accounts required • Cards &amp; wins verified server-side
      </footer>
    </div>
  );
}
