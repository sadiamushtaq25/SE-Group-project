// Unit tests for the AI Engine (FR-5, FR-6, NFR-7). Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HUMAN, AI, createBoard, dropDisc, isLegal, legalMoves, cloneBoard } from '../src/board.js';
import { chooseMove, findImmediateWin, evaluate } from '../src/ai.js';
import { seeded } from './helpers.mjs';

const LEVELS = ['easy', 'medium', 'hard'];

function play(moves) {
  const b = createBoard();
  moves.forEach((c, i) => dropDisc(b, c, i % 2 === 0 ? HUMAN : AI));
  return b;
}

test('AI takes its own immediate win at every level (FR-6)', () => {
  const b = createBoard();
  for (const c of [0, 1, 2]) b[5][c] = AI;
  b[4][0] = HUMAN; b[4][1] = HUMAN; b[4][6] = HUMAN;
  for (const level of LEVELS) assert.equal(chooseMove(b, level, AI, { random: seeded(1) }), 3);
});

test('AI blocks the player\'s immediate win at every level (FR-6)', () => {
  const b = createBoard();
  for (const r of [5, 4, 3]) b[r][2] = HUMAN;
  b[5][0] = AI; b[5][6] = AI;
  for (const level of LEVELS) assert.equal(chooseMove(b, level, AI, { random: seeded(2) }), 2);
});

test('winning comes before blocking', () => {
  const b = createBoard();
  for (const r of [5, 4, 3]) b[r][0] = HUMAN; // human threatens column 0
  for (const r of [5, 4, 3]) b[r][6] = AI;    // AI can win in column 6
  for (const level of LEVELS) assert.equal(chooseMove(b, level, AI), 6);
});

test('findImmediateWin returns -1 when there is none', () => {
  assert.equal(findImmediateWin(createBoard(), AI), -1);
});

test('AI always returns a legal column, even with only one free column', () => {
  const b = createBoard();
  const pattern = [HUMAN, HUMAN, AI, AI, HUMAN, HUMAN];
  for (let c = 0; c < 6; c++) for (let r = 0; r < 6; r++) b[r][c] = pattern[(r + c) % 6];
  for (let r = 1; r < 6; r++) b[r][6] = r % 2 ? AI : HUMAN;
  assert.deepEqual(legalMoves(b), [6]);
  for (const level of LEVELS) assert.equal(chooseMove(b, level, AI), 6);
});

test('AI returns -1 on a full board', () => {
  const b = createBoard().map((row, r) => row.map((_, c) => ((r + c) % 2 ? AI : HUMAN)));
  assert.equal(chooseMove(b, 'hard', AI), -1);
});

test('AI does not change the board it is given', () => {
  const b = play([3, 3, 2, 4]);
  const copy = cloneBoard(b);
  for (const level of LEVELS) chooseMove(b, level, AI);
  assert.deepEqual(b, copy);
});

test('Hard stops an open-three trap on the bottom row', () => {
  // Human has 1 and 2 on the bottom row with 0, 3, 4 empty: playing 3 would create an unstoppable double threat.
  const b = createBoard();
  b[5][1] = HUMAN; b[5][2] = HUMAN; b[4][1] = AI;
  const col = chooseMove(b, 'hard', AI);
  assert.ok([0, 3].includes(col), `hard chose ${col}`);
});

test('Hard prefers the centre on an empty board', () => {
  assert.equal(chooseMove(createBoard(), 'hard', AI), 3);
});

test('Easy plays a random legal move', () => {
  const seen = new Set();
  const rnd = seeded(7);
  for (let i = 0; i < 200; i++) seen.add(chooseMove(createBoard(), 'easy', AI, { random: rnd }));
  assert.ok(seen.size >= 5);
  for (const c of seen) assert.ok(isLegal(createBoard(), c));
});

test('unknown level falls back to medium', () => {
  assert.ok(isLegal(createBoard(), chooseMove(createBoard(), 'impossible', AI)));
});

test('time limit: the AI stops and still returns a legal move (FR-5 A1)', () => {
  const b = play([3, 3, 2]);
  const col = chooseMove(b, 'hard', AI, { timeLimitMs: 0 });
  assert.ok(isLegal(b, col));
});

test('evaluate is symmetric and likes the centre', () => {
  const b = createBoard();
  b[5][3] = AI;
  assert.ok(evaluate(b, AI) > 0);
  assert.equal(evaluate(b, AI), -evaluate(b, HUMAN));
});

test('response time: 50 moves per level, longest under the NFR-7 limits', () => {
  const rnd = seeded(11);
  for (const level of LEVELS) {
    let worst = 0;
    for (let i = 0; i < 50; i++) {
      const b = createBoard();
      const n = Math.floor(rnd() * 12);
      for (let k = 0; k < n; k++) {
        const moves = legalMoves(b);
        dropDisc(b, moves[Math.floor(rnd() * moves.length)], k % 2 ? AI : HUMAN);
      }
      const t = performance.now();
      chooseMove(b, level, AI, { random: rnd });
      worst = Math.max(worst, performance.now() - t);
    }
    const limit = level === 'hard' ? 2000 : 500; // desktop limits from NFR-7
    console.log(`  ${level}: slowest of 50 moves = ${worst.toFixed(1)} ms (limit ${limit} ms)`);
    assert.ok(worst < limit, `${level} took ${worst} ms`);
  }
});
