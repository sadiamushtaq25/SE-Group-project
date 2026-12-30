// NFR-4: 1,000 automated AI-against-AI games at all difficulty levels with no error
// and no invalid game state. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HUMAN, AI, ROWS, COLS, createBoard, isLegal, dropDisc, checkResult, legalMoves, otherPlayer, LINES,
} from '../src/board.js';
import { chooseMove } from '../src/ai.js';
import { seeded } from './helpers.mjs';

const LEVELS = ['easy', 'medium', 'hard'];
const GAMES = 1000;

function hasLine(board) {
  return LINES.some((line) => {
    const v = board[line[0][0]][line[0][1]];
    return v && line.every(([r, c]) => board[r][c] === v);
  });
}

test(`${GAMES} AI-vs-AI games finish with legal moves and a correct result`, () => {
  const rnd = seeded(2026);
  const tally = { win1: 0, win2: 0, draw: 0 };
  for (let g = 0; g < GAMES; g++) {
    const levels = { [HUMAN]: LEVELS[g % 3], [AI]: LEVELS[Math.floor(g / 3) % 3] };
    const board = createBoard();
    let player = g % 2 ? AI : HUMAN;
    let status = 'playing';
    let moves = 0;
    // Two random opening moves so the games are all different.
    while (status === 'playing') {
      const col = moves < 2
        ? legalMoves(board)[Math.floor(rnd() * legalMoves(board).length)]
        : chooseMove(board, levels[player], player, { random: rnd });
      assert.ok(isLegal(board, col), `game ${g}: illegal column ${col}`);
      const row = dropDisc(board, col, player);
      const res = checkResult(board, row, col);
      status = res.status;
      moves++;
      if (status === 'win') {
        assert.equal(res.winner, player);
        tally[`win${player}`]++;
      } else if (status === 'draw') {
        assert.equal(hasLine(board), false);
        tally.draw++;
      } else {
        assert.equal(hasLine(board), false, `game ${g}: a line was missed`);
        player = otherPlayer(player);
      }
      assert.ok(moves <= ROWS * COLS);
    }
  }
  console.log(`  ${GAMES} games: player 1 won ${tally.win1}, player 2 won ${tally.win2}, draws ${tally.draw}`);
  assert.equal(tally.win1 + tally.win2 + tally.draw, GAMES);
});

test('Hard beats Easy in most games', () => {
  const rnd = seeded(5);
  let hardWins = 0;
  const N = 60;
  for (let g = 0; g < N; g++) {
    const board = createBoard();
    const levels = g % 2 ? { [HUMAN]: 'hard', [AI]: 'easy' } : { [HUMAN]: 'easy', [AI]: 'hard' };
    const hardPlayer = g % 2 ? HUMAN : AI;
    let player = HUMAN;
    for (;;) {
      const col = chooseMove(board, levels[player], player, { random: rnd });
      const row = dropDisc(board, col, player);
      const res = checkResult(board, row, col);
      if (res.status !== 'playing') { if (res.winner === hardPlayer) hardWins++; break; }
      player = otherPlayer(player);
    }
  }
  console.log(`  Hard beat Easy in ${hardWins} of ${N} games`);
  assert.ok(hardWins / N >= 0.8);
});
