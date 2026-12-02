import { randomInt } from 'node:crypto';

export const LETTERS = ['B', 'I', 'N', 'G', 'O'];

export const PATTERNS = {
  line: 'Any Line',
  corners: '4 Corners',
  blackout: 'Blackout',
};

/**
 * Maps a Bingo ball number (1..75) to its B-I-N-G-O letter.
 * @param {number} num
 * @returns {'B'|'I'|'N'|'G'|'O'}
 */
export function getLetterForNumber(num) {
  const idx = Math.floor((num - 1) / 15);
  return LETTERS[idx] ?? 'B';
}

/**
 * Fisher-Yates shuffle returning a new array.
 * @template T
 * @param {T[]} items
 * @returns {T[]}
 */
export function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a shuffled 75-ball deck (1..75).
 * @returns {number[]}
 */
export function createShuffledDeck() {
  return shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
}

/**
 * Generates a standard 5x5 B-I-N-G-O card.
 * card[row][col], where card[2][2] === 0 (FREE space).
 * @returns {number[][]}
 */
export function generateCard() {
  const columns = LETTERS.map((_, colIdx) => {
    const start = colIdx * 15 + 1;
    const pool = Array.from({ length: 15 }, (_, i) => start + i);
    return shuffle(pool).slice(0, 5);
  });

  const card = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (__, c) => columns[c][r])
  );

  card[2][2] = 0; // FREE space
  return card;
}

/**
 * Creates a fresh 5x5 marked grid with only the center FREE space marked.
 * @returns {boolean[][]}
 */
export function createEmptyMarked() {
  const marked = Array.from({ length: 5 }, () => Array(5).fill(false));
  marked[2][2] = true;
  return marked;
}

/**
 * Checks whether a single cell is both marked by the player and validly called (or FREE).
 * @param {number[][]} card
 * @param {boolean[][]} marked
 * @param {Set<number>} calledSet
 * @param {number} r
 * @param {number} c
 * @returns {boolean}
 */
function isCellVerified(card, marked, calledSet, r, c) {
  if (r === 2 && c === 2) return true;
  return Boolean(marked?.[r]?.[c]) && calledSet.has(card[r][c]);
}

/**
 * Validates whether a player's marked cells satisfy the active Bingo pattern
 * against the server's list of actually called numbers.
 *
 * @param {number[][]} card
 * @param {boolean[][]} marked
 * @param {number[]} calledNumbers
 * @param {'line'|'corners'|'blackout'} pattern
 * @returns {{ valid: boolean, winningCells: [number, number][], reason?: string }}
 */
export function validateBingo(card, marked, calledNumbers, pattern = 'line') {
  const calledSet = new Set(calledNumbers);

  if (pattern === 'corners') {
    const corners = [
      [0, 0],
      [0, 4],
      [4, 0],
      [4, 4],
    ];
    const allHit = corners.every(([r, c]) => isCellVerified(card, marked, calledSet, r, c));
    if (allHit) {
      return { valid: true, winningCells: corners };
    }
    return { valid: false, winningCells: [], reason: 'All 4 corner squares must be called and marked.' };
  }

  if (pattern === 'blackout') {
    const cells = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (!isCellVerified(card, marked, calledSet, r, c)) {
          return {
            valid: false,
            winningCells: [],
            reason: 'Every square on your card must be called and marked for Blackout.',
          };
        }
        cells.push([r, c]);
      }
    }
    return { valid: true, winningCells: cells };
  }

  // Default: 'line' (5 in a row horizontally, vertically, or diagonally)
  const lines = [];
  for (let i = 0; i < 5; i++) {
    lines.push(Array.from({ length: 5 }, (_, c) => [i, c])); // row i
    lines.push(Array.from({ length: 5 }, (_, r) => [r, i])); // col i
  }
  lines.push(Array.from({ length: 5 }, (_, i) => [i, i])); // main diagonal
  lines.push(Array.from({ length: 5 }, (_, i) => [i, 4 - i])); // anti-diagonal

  for (const line of lines) {
    if (line.every(([r, c]) => isCellVerified(card, marked, calledSet, r, c))) {
      return { valid: true, winningCells: line };
    }
  }

  return {
    valid: false,
    winningCells: [],
    reason: 'No complete line of called & marked numbers yet.',
  };
}
