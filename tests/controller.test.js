// Tests for the Game Controller and Settings, without a browser (FR-1, FR-2, FR-3, FR-5 exceptions).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HUMAN, AI, createBoard } from '../src/board.js';
import { createController, MESSAGES } from '../src/controller.js';
import { loadSettings, saveSettings, validateSettings, DEFAULTS } from '../src/settings.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}

/** Controller with a manual scheduler: queued AI moves run only when we call flush(). */
function setup(opts = {}) {
  const queue = [];
  const renders = [];
  const ctrl = createController({
    render: (s) => renders.push(s),
    schedule: (fn) => queue.push(fn),
    storage: opts.storage ?? memoryStorage(),
    confirm: opts.confirm ?? (() => true),
    chooseMove: opts.chooseMove,
  });
  const flush = () => { while (queue.length) queue.shift()(); };
  return { ctrl, renders, queue, flush, last: () => renders[renders.length - 1] };
}

test('new game starts empty, human first by default, Medium level (FR-1, FR-2)', () => {
  const { ctrl } = setup();
  const s = ctrl.getState();
  assert.deepEqual(s.board, createBoard());
  assert.equal(s.status, 'playing');
  assert.equal(s.turn, HUMAN);
  assert.equal(s.settings.level, 'medium');
});

test('a human move is placed and the AI answers (FR-3, FR-5)', () => {
  const { ctrl, flush, last } = setup();
  ctrl.onColumn(3);
  assert.equal(last().board[5][3], HUMAN);
  assert.equal(last().turn, AI);
  flush();
  assert.equal(last().turn, HUMAN);
  assert.equal(last().board.flat().filter((v) => v === AI).length, 1);
});

test('clicks during the AI turn and after the game are ignored (EXC-3-2, EXC-3-3)', () => {
  const { ctrl, flush } = setup();
  ctrl.onColumn(0);
  ctrl.onColumn(1); // AI's turn: ignored
  assert.equal(ctrl.getState().board[5][1], 0);
  flush();
  // play until the game ends
  for (let i = 0; i < 60 && ctrl.getState().status === 'playing'; i++) {
    const free = ctrl.getState().board[0].findIndex((v) => v === 0);
    ctrl.onColumn(free);
    flush();
  }
  const ended = ctrl.getState();
  assert.notEqual(ended.status, 'playing');
  const free = ended.board[0].findIndex((v) => v === 0);
  if (free !== -1) {
    ctrl.onColumn(free);
    assert.deepEqual(ctrl.getState().board, ended.board);
  }
});

test('a full column shows a message and keeps the turn (EXC-3-1)', () => {
  const { ctrl, flush, last } = setup({ chooseMove: () => 0 });
  for (let i = 0; i < 3; i++) { ctrl.onColumn(0); flush(); } // column 0 now full (H,A,H,A,H,A)
  const before = ctrl.getState();
  ctrl.onColumn(0);
  assert.equal(last().message, MESSAGES.columnFull);
  assert.deepEqual(last().board, before.board);
  assert.equal(last().turn, HUMAN);
});

test('invalid column input is ignored (NFR-12)', () => {
  const { ctrl } = setup();
  for (const bad of [-1, 7, '3', 2.5]) ctrl.onColumn(bad);
  assert.deepEqual(ctrl.getState().board, createBoard());
});

test('AI first: the AI moves as soon as the game starts', () => {
  const storage = memoryStorage({ 'connect-four-settings': JSON.stringify({ level: 'easy', firstMover: 'ai' }) });
  const { ctrl, flush } = setup({ storage });
  assert.equal(ctrl.getState().turn, AI);
  flush();
  assert.equal(ctrl.getState().board.flat().filter((v) => v === AI).length, 1);
});

test('a pending AI move is discarded after New Game (EXC-1-1)', () => {
  const { ctrl, flush } = setup();
  ctrl.onColumn(3);           // AI move is queued
  ctrl.newGame();             // confirm returns true
  flush();                    // old AI move must not appear
  assert.deepEqual(ctrl.getState().board, createBoard());
  assert.equal(ctrl.getState().turn, HUMAN);
});

test('cancelling "Abandon the current game?" keeps the game (FR-1 A1)', () => {
  const { ctrl, flush } = setup({ confirm: () => false });
  ctrl.onColumn(3); flush();
  const before = ctrl.getState().board;
  assert.equal(ctrl.newGame(), false);
  assert.deepEqual(ctrl.getState().board, before);
});

test('an illegal AI column is replaced by the leftmost legal column (EXC-5-1)', () => {
  const { ctrl, flush } = setup({ chooseMove: () => 99 });
  ctrl.onColumn(3); flush();
  assert.equal(ctrl.getState().board[5][0], AI);
});

test('settings changed during a game apply to the next game (FR-2 A1)', () => {
  const { ctrl, flush, last } = setup();
  ctrl.onColumn(3); flush();
  ctrl.onSettingsChange({ level: 'hard' });
  assert.equal(last().message, MESSAGES.settingsNext);
  assert.equal(last().gameSettings.level, 'medium');
  ctrl.newGame();
  assert.equal(ctrl.getState().gameSettings.level, 'hard');
});

test('settings changed before the first move start a fresh game with them', () => {
  const { ctrl, flush } = setup();
  ctrl.onSettingsChange({ firstMover: 'ai' });
  assert.equal(ctrl.getState().turn, AI);
  flush();
  assert.equal(ctrl.getState().board.flat().filter(Boolean).length, 1);
});

test('settings: invalid or missing values fall back to defaults (EXC-2-1)', () => {
  assert.deepEqual(validateSettings(null), DEFAULTS);
  assert.deepEqual(validateSettings({ level: 'x', firstMover: 'ai' }), { level: 'medium', firstMover: 'ai' });
  assert.deepEqual(loadSettings(memoryStorage({ 'connect-four-settings': '{bad json' })), DEFAULTS);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual(loadSettings(broken), DEFAULTS);
  assert.deepEqual(saveSettings({ level: 'hard' }, broken), { level: 'hard', firstMover: 'human' });
  const st = memoryStorage();
  saveSettings({ level: 'easy', firstMover: 'ai' }, st);
  assert.deepEqual(loadSettings(st), { level: 'easy', firstMover: 'ai' });
});
