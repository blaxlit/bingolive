import { io, type Socket } from 'socket.io-client';
import type { BingoLetter, HostSession, WinPattern } from '../types';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
    });
  }
  return socket;
}

export const LETTERS: BingoLetter[] = ['B', 'I', 'N', 'G', 'O'];

export const PATTERN_LABELS: Record<WinPattern, { label: string; hint: string }> = {
  line: { label: 'Any Line', hint: 'Row, column, or diagonal' },
  corners: { label: '4 Corners', hint: 'All four outer corners' },
  blackout: { label: 'Blackout', hint: 'Every square on the card' },
};

export function getLetterForNumber(num: number): BingoLetter {
  const idx = Math.floor((num - 1) / 15);
  return LETTERS[idx] ?? 'B';
}

export const LETTER_STYLES: Record<
  BingoLetter,
  { badge: string; ring: string; text: string; soft: string }
> = {
  B: {
    badge: 'bg-indigo-600 text-white',
    ring: 'ring-indigo-500/30',
    text: 'text-indigo-600 dark:text-indigo-400',
    soft: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  I: {
    badge: 'bg-rose-600 text-white',
    ring: 'ring-rose-500/30',
    text: 'text-rose-600 dark:text-rose-400',
    soft: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  N: {
    badge: 'bg-amber-500 text-white',
    ring: 'ring-amber-500/30',
    text: 'text-amber-600 dark:text-amber-400',
    soft: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  G: {
    badge: 'bg-emerald-600 text-white',
    ring: 'ring-emerald-500/30',
    text: 'text-emerald-600 dark:text-emerald-400',
    soft: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  O: {
    badge: 'bg-sky-600 text-white',
    ring: 'ring-sky-500/30',
    text: 'text-sky-600 dark:text-sky-400',
    soft: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
};

const HOST_KEY = 'bingolive:host';
const PLAYER_KEY = 'bingolive:player';

export function saveHostSession(session: HostSession | null) {
  if (!session) {
    localStorage.removeItem(HOST_KEY);
    return;
  }
  localStorage.setItem(HOST_KEY, JSON.stringify(session));
}

export function loadHostSession(): HostSession | null {
  try {
    const raw = localStorage.getItem(HOST_KEY);
    return raw ? (JSON.parse(raw) as HostSession) : null;
  } catch {
    return null;
  }
}

export function savePlayerIdentity(data: { pin: string; playerId: string; name: string } | null) {
  if (!data) {
    localStorage.removeItem(PLAYER_KEY);
    return;
  }
  localStorage.setItem(PLAYER_KEY, JSON.stringify(data));
}

export function loadPlayerIdentity(): { pin: string; playerId: string; name: string } | null {
  try {
    const raw = localStorage.getItem(PLAYER_KEY);
    return raw ? (JSON.parse(raw) as { pin: string; playerId: string; name: string }) : null;
  } catch {
    return null;
  }
}
