// Tests for the game modes and the hint of the Game Controller, without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HUMAN, AI } from '../src/board.js';
import { createController } from '../src/controller.js';

function setup(deps = {}) {
  const queue = [];
  const renders = [];
  const storage = { getItem: () => null, setItem: () => {} };
  const ctrl = createController({ storage, render: (s) => renders.push(s), schedule: (fn) => queue.push(fn), ...deps });
  return { ctrl, queue, last: () => renders[renders.length - 1] };
}

test('two players: the colours alternate and the AI never moves', () => {
  const { ctrl, queue, last } = setup({ mode: 'friend' });
  for (const col of [0, 1, 0, 1, 0, 1]) ctrl.onColumn(col);
  assert.equal(last().board[5][0], HUMAN);
  assert.equal(last().board[5][1], AI);
  assert.equal(last().aiTurn, false);
  ctrl.onColumn(0);
  assert.equal(last().status, 'win');
  assert.equal(last().winner, HUMAN);
  assert.equal(queue.length, 0);
});

test('watch: the AI plays a whole game alone and a person cannot move', () => {
  const { ctrl, queue } = setup({ mode: 'watch', rivalLevel: 'easy' });
  ctrl.onColumn(3);
  assert.equal(ctrl.getState().board.flat().filter(Boolean).length, 0);
  assert.equal(ctrl.hint(), null);
  while (queue.length) queue.shift()();
  assert.notEqual(ctrl.getState().status, 'playing');
});

test('watch: red uses the normal level and yellow the rival level', () => {
  const asked = [];
  const chooseMove = (board, level, player) => { asked.push([level, player]); return board[0].indexOf(0); };
  const { queue } = setup({ mode: 'watch', rivalLevel: 'hard', chooseMove });
  for (let i = 0; i < 4; i++) queue.shift()();
  assert.deepEqual(asked, [['medium', HUMAN], ['hard', AI], ['medium', HUMAN], ['hard', AI]]);
});

test('a new game keeps the mode, and an unknown mode is ignored', () => {
  const { ctrl } = setup({ mode: 'friend' });
  ctrl.newGame({ force: true });
  assert.equal(ctrl.getState().mode, 'friend');
  ctrl.newGame({ force: true, mode: 'nonsense' });
  assert.equal(ctrl.getState().mode, 'friend');
  ctrl.newGame({ force: true, mode: 'computer' });
  assert.equal(ctrl.getState().mode, 'computer');
});

test('hint: win first, then block, then the best move found', () => {
  const { ctrl } = setup({ mode: 'friend' });
  assert.equal(ctrl.hint().reason, 'search');
  for (const col of [0, 6, 0, 6, 0]) ctrl.onColumn(col);
  assert.deepEqual(ctrl.hint(), { col: 0, reason: 'block' });
  ctrl.onColumn(6); // yellow does not block and now has three in column 6 as well
  assert.deepEqual(ctrl.hint(), { col: 0, reason: 'win' });
});
