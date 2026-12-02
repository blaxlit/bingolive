import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';

interface IconControlsProps {
  dark: boolean;
  onToggleDark: () => void;
  soundOn?: boolean;
  onToggleSound?: () => void;
}

export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 font-extrabold text-lg tracking-tight">
        B
      </div>
      <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
        Bingo<span className="text-indigo-600 dark:text-indigo-400">Live</span>
      </span>
    </div>
  );
}

export function IconControls({
  dark,
  onToggleDark,
  soundOn,
  onToggleSound,
}: IconControlsProps) {
  return (
    <div className="flex items-center gap-2">
      {typeof soundOn === 'boolean' && onToggleSound && (
        <button
          type="button"
          onClick={onToggleSound}
          title={soundOn ? 'Mute sounds' : 'Unmute sounds'}
          aria-label={soundOn ? 'Mute sounds' : 'Unmute sounds'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
      )}
      <button
        type="button"
        onClick={onToggleDark}
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    </div>
  );
}
