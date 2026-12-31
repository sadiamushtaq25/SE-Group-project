// Game Controller (D3 section 3.1)
// Coordinates the game: turn order, new games, settings, asking the AI for moves.
// It is the only component that changes the game state. It does not touch the page directly:
// the screen gives it a `render` function, so it can be tested without a browser (NFR-9).

import {
  HUMAN, AI, createBoard, cloneBoard, isValidColumn, isLegal, legalMoves, dropDisc, checkResult,
} from './board.js';
import { chooseMove, findImmediateWin, DEPTH } from './ai.js';
import { loadSettings, saveSettings } from './settings.js';

// computer = one player against the AI, friend = two people on one device, watch = the AI plays both sides
export const MODES = ['computer', 'friend', 'watch'];

export const MESSAGES = {
  columnFull: 'This column is full. Choose another column.',
  settingsNext: 'Changes apply to the next game.',
};

/**
 * Creates a game controller.
 * deps.render(state)        called after every change of the state
 * deps.confirm(question)    returns true/false; used before abandoning a game (FR-1 A1)
 * deps.schedule(fn)         runs fn later so the screen can show "AI is thinking..." first
 * deps.storage              where settings are kept (localStorage in the browser)
 * deps.chooseMove           the AI function (replaceable in tests)
 * deps.mode                 the mode of the first game (default "computer")
 * deps.rivalLevel           level of the yellow AI in watch mode (red uses the normal level)
 */
export function createController(deps = {}) {
  const render = deps.render ?? (() => {});
  const confirm = deps.confirm ?? (() => true);
  const schedule = deps.schedule ?? ((fn) => setTimeout(fn, 50));
  const storage = deps.storage;
  const ai = deps.chooseMove ?? chooseMove;

  let settings = loadSettings(storage);
  let state;
  let gameId = 0;

  function publish() {
    render({
      ...state,
      board: cloneBoard(state.board),
      settings: { ...settings },
      aiTurn: isAiTurn(),
    });
  }

  /** True if the AI has to move now. */
  function isAiTurn() {
    if (state.status !== 'playing') return false;
    return state.mode === 'watch' || (state.mode === 'computer' && state.turn === AI);
  }

  function movesPlayed() {
    return state.board.flat().filter(Boolean).length;
  }

  /** FR-1: clears the board and starts a new game with the current settings, in the same mode unless told otherwise. */
  function newGame({ force = false, mode, rivalLevel } = {}) {
    if (!force && state && state.status === 'playing' && movesPlayed() > 0) {
      if (!confirm('Abandon the current game?')) return false;
    }
    gameId++; // any AI move still pending for the old game is now ignored (EXC-1-1)
    const nextMode = MODES.includes(mode) ? mode : state?.mode ?? 'computer';
    const nextRival = rivalLevel in DEPTH ? rivalLevel : state?.rivalLevel ?? 'medium';
    state = {
      mode: nextMode,
      rivalLevel: nextRival,
      board: createBoard(),
      status: 'playing',
      winner: 0,
      cells: [],
      lastMove: null,
      gameSettings: { ...settings },
      turn: nextMode !== 'watch' && settings.firstMover === 'ai' ? AI : HUMAN,
      message: '',
    };
    publish();
    if (isAiTurn()) requestAiMove();
    return true;
  }

  /** FR-3: a person selects a column. */
  function onColumn(col) {
    if (state.status !== 'playing') return; // EXC-3-3
    if (isAiTurn()) return;                  // EXC-3-2
    if (!isValidColumn(col)) return;         // NFR-12
    if (!isLegal(state.board, col)) {        // EXC-3-1
      state.message = MESSAGES.columnFull;
      publish();
      return;
    }
    state.message = '';
    applyMove(col, state.turn);
    if (isAiTurn()) requestAiMove();
  }

  /** FR-5: asks the AI Engine for a move, after the screen has shown "AI is thinking...". */
  function requestAiMove() {
    const myGame = gameId;
    schedule(() => {
      if (myGame !== gameId || !isAiTurn()) return;
      const player = state.turn;
      const level = state.mode === 'watch' && player === AI ? state.rivalLevel : state.gameSettings.level;
      let col = ai(cloneBoard(state.board), level, player);
      if (state.mode === 'watch' && movesPlayed() < 2) { // two random opening moves, so the games differ
        const moves = legalMoves(state.board);
        col = moves[Math.floor(Math.random() * moves.length)];
      }
      if (!isLegal(state.board, col)) col = legalMoves(state.board)[0]; // EXC-5-1
      if (col === undefined) return;
      applyMove(col, player);
      if (isAiTurn()) requestAiMove();
    });
  }

  /**
   * Suggests a move to the person whose turn it is, using the Hard level.
   * Output: { col, reason } with reason "win", "block" or "search", or null if nobody can use a hint now.
   */
  function hint() {
    if (state.status !== 'playing' || isAiTurn()) return null;
    const win = findImmediateWin(state.board, state.turn);
    if (win !== -1) return { col: win, reason: 'win' };
    const block = findImmediateWin(state.board, state.turn === HUMAN ? AI : HUMAN);
    if (block !== -1) return { col: block, reason: 'block' };
    return { col: chooseMove(cloneBoard(state.board), 'hard', state.turn), reason: 'search' };
  }

  /** Places a disc, checks the result (FR-7) and passes the turn. */
  function applyMove(col, player) {
    const row = dropDisc(state.board, col, player);
    const result = checkResult(state.board, row, col);
    state.lastMove = { row, col };
    state.status = result.status;
    state.winner = result.winner;
    state.cells = result.cells;
    state.turn = result.status === 'playing' ? (player === HUMAN ? AI : HUMAN) : 0;
    publish();
  }

  /** FR-2: stores new settings. They apply from the next new game. */
  function onSettingsChange(newSettings) {
    settings = saveSettings({ ...settings, ...newSettings }, storage);
    const inProgress = state.status === 'playing' && movesPlayed() > 0;
    state.message = inProgress ? MESSAGES.settingsNext : '';
    if (!inProgress) {
      newGame({ force: true }); // nothing played yet: start fresh with the new settings
      return;
    }
    publish();
  }

  newGame({ force: true, mode: deps.mode, rivalLevel: deps.rivalLevel }); // the first game (FR-1 trigger)

  return {
    newGame,
    onColumn,
    onSettingsChange,
    hint,
    getState: () => ({ ...state, board: cloneBoard(state.board), settings: { ...settings } }),
  };
}
