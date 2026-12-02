export type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O';

export type WinPattern = 'line' | 'corners' | 'blackout';

export interface BingoBall {
  number: number;
  letter: BingoLetter;
}

export interface PlayerSummary {
  playerId: string;
  name: string;
  connected: boolean;
  joinedAt: number;
}

export interface WinnerRecord {
  playerId: string;
  name: string;
  card: number[][];
  marked: boolean[][];
  winningCells: [number, number][];
  calledCount: number;
  timestamp: number;
}

export interface RoomState {
  pin: string;
  status: 'lobby' | 'playing';
  pattern: WinPattern;
  round: number;
  calledNumbers: number[];
  latestBall: BingoBall | null;
  remainingCount: number;
  players: PlayerSummary[];
  winners: WinnerRecord[];
}

export interface PlayerSession {
  pin: string;
  playerId: string;
  name: string;
  card: number[][];
  marked: boolean[][];
}

export interface HostSession {
  pin: string;
  hostToken: string;
}
