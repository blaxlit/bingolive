import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyMarked,
  createShuffledDeck,
  generateCard,
  getLetterForNumber,
  validateBingo,
} from './game.mjs';

test('getLetterForNumber maps 1..75 to B I N G O', () => {
  assert.equal(getLetterForNumber(1), 'B');
  assert.equal(getLetterForNumber(15), 'B');
  assert.equal(getLetterForNumber(16), 'I');
  assert.equal(getLetterForNumber(31), 'N');
  assert.equal(getLetterForNumber(46), 'G');
  assert.equal(getLetterForNumber(61), 'O');
  assert.equal(getLetterForNumber(75), 'O');
});

test('createShuffledDeck contains all 75 unique numbers', () => {
  const deck = createShuffledDeck();
  assert.equal(deck.length, 75);
  assert.equal(new Set(deck).size, 75);
  for (let n = 1; n <= 75; n++) {
    assert.ok(deck.includes(n));
  }
});

test('generateCard adheres to B-I-N-G-O ranges and FREE center', () => {
  const card = generateCard();
  assert.equal(card.length, 5);
  assert.equal(card[2][2], 0);

  const seen = new Set();
  for (let c = 0; c < 5; c++) {
    const min = c * 15 + 1;
    const max = (c + 1) * 15;
    for (let r = 0; r < 5; r++) {
      if (r === 2 && c === 2) continue;
      const val = card[r][c];
      assert.ok(val >= min && val <= max, `col ${c} val ${val} out of [${min},${max}]`);
      assert.ok(!seen.has(val), `duplicate value ${val}`);
      seen.add(val);
    }
  }
});

test('validateBingo verifies line pattern only if numbers were actually called', () => {
  const card = generateCard();
  const marked = createEmptyMarked();

  // Mark entire middle row (row 2) which uses FREE center [2][2]
  for (let c = 0; c < 5; c++) {
    marked[2][c] = true;
  }

  // Only call 3 of the 4 non-free numbers -> must fail
  const partialCalls = [card[2][0], card[2][1], card[2][3]];
  const failRes = validateBingo(card, marked, partialCalls, 'line');
  assert.equal(failRes.valid, false);

  // Now call the 4th number -> must pass
  const fullCalls = [...partialCalls, card[2][4]];
  const passRes = validateBingo(card, marked, fullCalls, 'line');
  assert.equal(passRes.valid, true);
  assert.equal(passRes.winningCells.length, 5);
});

test('validateBingo verifies 4 corners pattern', () => {
  const card = generateCard();
  const marked = createEmptyMarked();
  const corners = [
    [0, 0],
    [0, 4],
    [4, 0],
    [4, 4],
  ];
  for (const [r, c] of corners) {
    marked[r][c] = true;
  }

  const missingOne = [card[0][0], card[0][4], card[4][0]];
  assert.equal(validateBingo(card, marked, missingOne, 'corners').valid, false);

  const allCorners = [...missingOne, card[4][4]];
  const res = validateBingo(card, marked, allCorners, 'corners');
  assert.equal(res.valid, true);
  assert.equal(res.winningCells.length, 4);
});

test('validateBingo verifies blackout pattern', () => {
  const card = generateCard();
  const marked = Array.from({ length: 5 }, () => Array(5).fill(true));
  const allOnCard = card.flat().filter((n) => n !== 0);

  assert.equal(validateBingo(card, marked, allOnCard.slice(0, 23), 'blackout').valid, false);
  const res = validateBingo(card, marked, allOnCard, 'blackout');
  assert.equal(res.valid, true);
  assert.equal(res.winningCells.length, 25);
});
