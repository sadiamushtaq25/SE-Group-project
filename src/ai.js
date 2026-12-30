// AI Engine (D3 section 3.1, FR-5, FR-6)
// Receives a board and a difficulty level, returns a column. No screen code here (NFR-9).

import {
  COLS, EMPTY, LINES, cloneBoard, legalMoves, dropDisc, isWinAt, isFull, otherPlayer, isLegal,
} from './board.js';

export const DEPTH = { easy: 0, medium: 3, hard: 5 }; // search depth per level (D3 2.3)
export const TIME_LIMIT_MS = 2000;                     // FR-5 / NFR-7

const WIN_SCORE = 1_000_000;
const CENTRE_FIRST = [3, 2, 4, 1, 5, 0, 6]; // trying the centre first makes alpha-beta prune more
const TIMEOUT = Symbol('timeout');

/**
 * Returns a column where `player` wins at once, or -1 if there is none (FR-6).
 */
export function findImmediateWin(board, player) {
  for (const col of legalMoves(board)) {
    const b = cloneBoard(board);
    const row = dropDisc(b, col, player);
    if (isWinAt(b, row, col)) return col;
  }
  return -1;
}

/**
 * Chooses the AI's move (FR-5).
 * Inputs: board, level ("easy" | "medium" | "hard"), aiPlayer (1 or 2),
 *         options.random (for tests), options.timeLimitMs.
 * Output: a legal column 0..6, or -1 if the board is full.
 */
export function chooseMove(board, level, aiPlayer, options = {}) {
  const random = options.random ?? Math.random;
  const timeLimitMs = options.timeLimitMs ?? TIME_LIMIT_MS;
  const moves = legalMoves(board);
  if (moves.length === 0) return -1;

  // FR-6: take a win first, then block the opponent's win. Applies at every level.
  const win = findImmediateWin(board, aiPlayer);
  if (win !== -1) return win;
  const block = findImmediateWin(board, otherPlayer(aiPlayer));
  if (block !== -1) return block;

  const depth = DEPTH[level] ?? DEPTH.medium;
  if (depth === 0) return moves[Math.floor(random() * moves.length)]; // Easy: random legal move

  // Iterative deepening: search depth 1, 2, ... up to the level's depth.
  // If the time limit is hit, keep the best move of the last finished depth (FR-5 A1).
  const deadline = Date.now() + timeLimitMs;
  let best = CENTRE_FIRST.find((c) => isLegal(board, c));
  for (let d = 1; d <= depth; d++) {
    try {
      best = searchRoot(board, d, aiPlayer, deadline);
    } catch (e) {
      if (e === TIMEOUT) break;
      throw e;
    }
  }
  return best;
}

/** Best column at a fixed depth. Depth counts moves of both players (D3 definition). */
function searchRoot(board, depth, player, deadline) {
  const b = cloneBoard(board);
  let bestCol = -1;
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;
  for (const col of CENTRE_FIRST) {
    if (!isLegal(b, col)) continue;
    const row = dropDisc(b, col, player);
    let score;
    if (isWinAt(b, row, col)) score = WIN_SCORE;
    else if (isFull(b)) score = 0;
    else score = -negamax(b, depth - 1, -beta, -alpha, otherPlayer(player), 1, deadline);
    b[row][col] = EMPTY;
    if (score > bestScore) { bestScore = score; bestCol = col; }
    if (score > alpha) alpha = score;
  }
  return bestCol;
}

/** Minimax in negamax form with alpha-beta pruning. Score is from `player`'s view. */
function negamax(board, depth, alpha, beta, player, ply, deadline) {
  if (Date.now() > deadline) throw TIMEOUT;
  if (depth === 0) return evaluate(board, player);
  let best = -Infinity;
  let anyMove = false;
  for (const col of CENTRE_FIRST) {
    if (!isLegal(board, col)) continue;
    anyMove = true;
    const row = dropDisc(board, col, player);
    let score;
    if (isWinAt(board, row, col)) score = WIN_SCORE - ply; // prefer faster wins
    else if (isFull(board)) score = 0;
    else score = -negamax(board, depth - 1, -beta, -alpha, otherPlayer(player), ply + 1, deadline);
    board[row][col] = EMPTY;
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return anyMove ? best : 0;
}

/**
 * Scores a position for `player` (higher is better).
 * Counts open lines of two and three, and gives a bonus for the centre column.
 */
export function evaluate(board, player) {
  const opp = otherPlayer(player);
  let score = 0;
  for (const line of LINES) {
    let mine = 0;
    let theirs = 0;
    for (let i = 0; i < 4; i++) {
      const v = board[line[i][0]][line[i][1]];
      if (v === player) mine++;
      else if (v === opp) theirs++;
    }
    if (theirs === 0) score += mine === 3 ? 50 : mine === 2 ? 10 : 0;
    else if (mine === 0) score -= theirs === 3 ? 60 : theirs === 2 ? 10 : 0;
  }
  const centre = Math.floor(COLS / 2);
  for (const row of board) {
    if (row[centre] === player) score += 6;
    else if (row[centre] === opp) score -= 6;
  }
  return score;
}
