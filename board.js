// Board and Rules (D3 section 3.1)
// Holds the 7x6 grid and enforces the rules. No screen code here (NFR-9).
// Row 0 is the TOP row, row 5 is the BOTTOM row. Columns are 0..6.

export const ROWS = 6;
export const COLS = 7;
export const EMPTY = 0;
export const HUMAN = 1; // red
export const AI = 2;    // yellow

/**
 * All 69 possible lines of four on a 7x6 board (NFR-5).
 * Each line is an array of four [row, col] pairs.
 */
export const LINES = (() => {
  const lines = [];
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]]; // horizontal, vertical, two diagonals
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of dirs) {
        const endR = r + 3 * dr;
        const endC = c + 3 * dc;
        if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) continue;
        lines.push([0, 1, 2, 3].map((i) => [r + i * dr, c + i * dc]));
      }
    }
  }
  return lines;
})();

/** Returns the other player. Input: 1 or 2. Output: 2 or 1. */
export function otherPlayer(player) {
  return player === HUMAN ? AI : HUMAN;
}

/** Returns a new empty board: 6 rows of 7 cells, all EMPTY. */
export function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

/** Returns a deep copy of a board. */
export function cloneBoard(board) {
  return board.map((row) => row.slice());
}

/** True if col is a whole number from 0 to 6 (input validation, NFR-12). */
export function isValidColumn(col) {
  return Number.isInteger(col) && col >= 0 && col < COLS;
}

/** True if a disc can be dropped in this column (column exists and is not full). */
export function isLegal(board, col) {
  return isValidColumn(col) && board[0][col] === EMPTY;
}

/** Returns the list of columns that are not full, e.g. [0, 1, 3, 4, 5, 6]. */
export function legalMoves(board) {
  const moves = [];
  for (let c = 0; c < COLS; c++) if (board[0][c] === EMPTY) moves.push(c);
  return moves;
}

/** True if all 42 cells hold a disc. */
export function isFull(board) {
  return board[0].every((cell) => cell !== EMPTY);
}

/**
 * Drops a disc for `player` into `col` (changes the board).
 * Output: the row where the disc landed, or -1 if the move is not legal.
 */
export function dropDisc(board, col, player) {
  if (!isLegal(board, col)) return -1;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === EMPTY) {
      board[r][col] = player;
      return r;
    }
  }
  return -1;
}

/**
 * Fast check used by the AI search: true if the disc at (row, col) is part of four in a row.
 * Same rule as checkResult, but creates no arrays, so the AI can call it many times.
 */
export function isWinAt(board, row, col) {
  const player = board[row][col];
  if (!player) return false;
  for (let d = 0; d < 4; d++) {
    const dr = d === 0 ? 0 : 1;
    const dc = d === 1 ? 0 : d === 3 ? -1 : 1;
    let count = 1;
    let r = row + dr; let c = col + dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === player) { count++; r += dr; c += dc; }
    r = row - dr; c = col - dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === player) { count++; r -= dr; c -= dc; }
    if (count >= 4) return true;
  }
  return false;
}

/**
 * Checks the result after a disc was placed at (row, col) (FR-7).
 * Output: { status: "win" | "draw" | "playing", winner: 0|1|2, cells: [[r, c], ...] }
 * For a win, `cells` contains every disc of every completed line (FR-8 EXC-8-1).
 */
export function checkResult(board, row, col) {
  const player = board[row]?.[col];
  if (!player) return { status: 'playing', winner: EMPTY, cells: [] };

  const winning = new Map();
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [[row, col]];
    for (const sign of [1, -1]) {
      let r = row + sign * dr;
      let c = col + sign * dc;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === player) {
        line.push([r, c]);
        r += sign * dr;
        c += sign * dc;
      }
    }
    if (line.length >= 4) for (const cell of line) winning.set(cell.join(','), cell);
  }

  if (winning.size > 0) return { status: 'win', winner: player, cells: [...winning.values()] };
  if (isFull(board)) return { status: 'draw', winner: EMPTY, cells: [] };
  return { status: 'playing', winner: EMPTY, cells: [] };
}
