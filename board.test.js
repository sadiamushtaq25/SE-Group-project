// Unit tests for Board and Rules (NFR-5, NFR-9). Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROWS, COLS, EMPTY, HUMAN, AI, LINES, createBoard, cloneBoard, isLegal, isValidColumn,
  legalMoves, dropDisc, checkResult, isFull, otherPlayer, isWinAt,
} from '../src/board.js';

test('there are exactly 69 lines of four: 24 horizontal, 21 vertical, 24 diagonal', () => {
  const kind = ([[r1, c1], [r2, c2]]) => (r1 === r2 ? 'h' : c1 === c2 ? 'v' : 'd');
  const count = { h: 0, v: 0, d: 0 };
  for (const line of LINES) count[kind(line)]++;
  assert.equal(LINES.length, 69);
  assert.deepEqual(count, { h: 24, v: 21, d: 24 });
});

test('a win is detected on every one of the 69 lines, for both colours, from every disc of the line', () => {
  for (const player of [HUMAN, AI]) {
    for (const line of LINES) {
      const board = createBoard();
      for (const [r, c] of line) board[r][c] = player;
      for (const [r, c] of line) {
        const res = checkResult(board, r, c);
        assert.equal(res.status, 'win', `line ${JSON.stringify(line)} from ${r},${c}`);
        assert.equal(res.winner, player);
        const got = new Set(res.cells.map((x) => x.join(',')));
        for (const cell of line) assert.ok(got.has(cell.join(',')));
      }
    }
  }
});

test('three in a row is not a win', () => {
  const board = createBoard();
  for (const c of [0, 1, 2]) dropDisc(board, c, HUMAN);
  assert.equal(checkResult(board, 5, 2).status, 'playing');
});

test('a line broken by the other colour is not a win', () => {
  const board = createBoard();
  for (const [c, p] of [[0, HUMAN], [1, HUMAN], [2, AI], [3, HUMAN], [4, HUMAN]]) dropDisc(board, c, p);
  assert.equal(checkResult(board, 5, 4).status, 'playing');
});

test('a full board with no line of four is a draw', () => {
  const A = [1, 1, 2, 2, 1, 1, 2];
  const B = A.map((v) => (v === 1 ? 2 : 1));
  const board = [A, B, A, B, A, B].map((r) => r.slice());
  for (const line of LINES) {
    const vals = line.map(([r, c]) => board[r][c]);
    assert.ok(!vals.every((v) => v === vals[0]), 'test board must not contain a line of four');
  }
  assert.ok(isFull(board));
  assert.equal(checkResult(board, 0, 6).status, 'draw');
});

test('a move that fills the board AND completes a line is a win, not a draw', () => {
  const A = [1, 1, 2, 2, 1, 1, 2];
  const B = A.map((v) => (v === 1 ? 2 : 1));
  const board = [A, B, A, B, A, B].map((r) => r.slice());
  board[0][3] = 1; board[0][2] = 1; // row 0: 1 1 1 1 1 1 2 -> win through (0,3)
  assert.equal(checkResult(board, 0, 3).status, 'win');
});

test('discs fall to the lowest free cell and stack', () => {
  const board = createBoard();
  assert.equal(dropDisc(board, 3, HUMAN), ROWS - 1);
  assert.equal(dropDisc(board, 3, AI), ROWS - 2);
  assert.equal(board[ROWS - 1][3], HUMAN);
  assert.equal(board[ROWS - 2][3], AI);
});

test('a full column is rejected and the board does not change', () => {
  const board = createBoard();
  for (let i = 0; i < ROWS; i++) dropDisc(board, 0, i % 2 ? AI : HUMAN);
  const before = cloneBoard(board);
  assert.equal(isLegal(board, 0), false);
  assert.equal(dropDisc(board, 0, HUMAN), -1);
  assert.deepEqual(board, before);
  assert.deepEqual(legalMoves(board), [1, 2, 3, 4, 5, 6]);
});

test('invalid column numbers are rejected (NFR-12)', () => {
  const board = createBoard();
  for (const bad of [-1, 7, 3.5, '3', null, undefined, NaN]) {
    assert.equal(isValidColumn(bad), false);
    assert.equal(dropDisc(board, bad, HUMAN), -1);
  }
  assert.deepEqual(board, createBoard());
});

test('one move completing two lines highlights both (FR-7 A1)', () => {
  const board = createBoard();
  // bottom row: H H H _ ; column 3: H H H stacked above row 5
  for (const c of [0, 1, 2]) board[5][c] = HUMAN;
  for (const r of [2, 3, 4]) board[r][3] = HUMAN;
  board[5][3] = HUMAN;
  const res = checkResult(board, 5, 3);
  assert.equal(res.status, 'win');
  assert.equal(res.cells.length, 7);
});

test('a line of five is highlighted in full (EXC-8-1)', () => {
  const board = createBoard();
  for (const c of [0, 1, 3, 4]) board[5][c] = AI;
  board[5][2] = AI;
  const res = checkResult(board, 5, 2);
  assert.equal(res.cells.length, 5);
});

test('helpers', () => {
  assert.equal(otherPlayer(HUMAN), AI);
  assert.equal(otherPlayer(AI), HUMAN);
  assert.equal(createBoard().flat().every((v) => v === EMPTY), true);
  assert.equal(createBoard().length * createBoard()[0].length, ROWS * COLS);
  assert.equal(checkResult(createBoard(), 0, 0).status, 'playing');
  const b = createBoard();
  const c = cloneBoard(b);
  c[0][0] = HUMAN;
  assert.equal(b[0][0], EMPTY);
});

test('isWinAt (used by the AI) agrees with checkResult on every line', () => {
  for (const line of LINES) {
    const board = createBoard();
    for (const [r, c] of line) board[r][c] = AI;
    for (const [r, c] of line) assert.equal(isWinAt(board, r, c), true);
    board[line[0][0]][line[0][1]] = HUMAN;
    const [r, c] = line[1];
    assert.equal(isWinAt(board, r, c), checkResult(board, r, c).status === 'win');
  }
  assert.equal(isWinAt(createBoard(), 0, 0), false);
});
