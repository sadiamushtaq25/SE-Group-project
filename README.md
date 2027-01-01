# Connect Four with an AI Opponent

Software Engineering, Fall 2026 · BS Data Science (F24), Morning · Group **QuadraTech**
Sufia Atif · Sadia Mushtaq · Fatima Mohsin · Alveena Javaid

A Connect Four game against the computer, with Easy, Medium and Hard levels.
Two people can also play on one device, or you can watch two computers play.
It runs in any modern browser on a computer or phone, with no installation and no server (see D3).

## How to play

1. Type your name if you like, choose the **Difficulty** and who has the **First move**, and press **New Game**.
2. Click or tap a column to drop your red disc. The AI plays yellow.
3. Connect four in a row (horizontally, vertically or diagonally) to win.

Keyboard: keys **1–7** drop a disc, the **arrow keys** move between columns, **H** shows a hint, and **N** starts a new game.

## How to run it

**Just double-click `index.html`.** It opens in your browser and works offline, with no server needed.

**To put it online:** push to GitHub, then go to *Settings → Pages → Deploy from branch → main / root*.
The game will be live at `https://<username>.github.io/<repo>/`.

### Important: after editing code in `src/`

The page runs `game.js`, which `build.mjs` makes by joining the five files in `src/` into one script.
Browsers block module scripts on pages opened by double-clicking, which is why there is one joined file.
**After you change any file in `src/`, run `npm run build`**, or your change will not appear in the game.
Never edit `game.js` by hand.

## Project structure (D3 section 3, NFR-10)

| File | Component | Requirements |
|---|---|---|
| `index.html`, `style.css`, `fonts.css`, `src/screen.js` | Game Screen | FR-4, FR-8, NFR-1, NFR-2, NFR-3, NFR-8 |
| `src/controller.js` | Game Controller | FR-1, FR-3, EXC-1-1, EXC-5-1 |
| `src/board.js` | Board and Rules | FR-3, FR-7, NFR-4, NFR-5 |
| `src/ai.js` | AI Engine | FR-5, FR-6, NFR-7 |
| `src/settings.js` | Settings | FR-2, EXC-2-1, NFR-11 |
| `build.mjs` → `game.js` | Build step (joins `src/` for the browser) | NFR-6, NFR-8 |
| `tests/` | Automated tests | NFR-4, NFR-5, NFR-7, NFR-9 |

`board.js` and `ai.js` never touch the page, so they can be tested in Node without a browser (NFR-9).
The controller gets a `render` function from the screen instead of changing the page itself.

## AI (D3 section 2.3)

At every level the AI first **takes an immediate win**, and otherwise **blocks the player's immediate win** (FR-6).

| Level | Then |
|---|---|
| Easy | A random legal column |
| Medium | Minimax with alpha-beta pruning, 3 moves ahead |
| Hard | Minimax with alpha-beta pruning, 5 moves ahead |

The search tries the centre columns first (3, 2, 4, 1, 5, 0, 6), which lets alpha-beta skip more branches.
It uses iterative deepening, so if the 2-second limit is reached it returns the best move of the last finished depth (FR-5 A1).
Positions are scored by counting open lines of two and three, plus a bonus for discs in the centre column.

## Tests

You need Node.js 20 or newer. No packages need to be installed.

```bash
npm test            # quick tests: board, AI, controller and game modes (a few seconds)
npm run test:all    # everything, including 1,000 AI-vs-AI games (about 1.5 minutes)
npm run coverage    # everything, with the coverage report
```

Latest results (1 Jan 2027):

| Check | Result |
|---|---|
| Tests | 46 / 46 pass |
| Win detection | All 69 lines × 2 colours, plus draw and double-line cases |
| 1,000 AI-vs-AI games, all levels | No illegal move or missed win |
| Hard vs Easy | Hard won 60 of 60 games |
| Slowest AI move (desktop, 50 per level) | Easy 0.3 ms · Medium 4.5 ms · Hard 41 ms |
| Line coverage | board.js 99% · ai.js 98% · controller.js 100% · settings.js 100% |

Still to do by hand: timing on a mid-range phone, the browser and device checks (NFR-3), the
5-person usability test (NFR-1), the colour-blindness and contrast checks (NFR-2), and the offline test (NFR-6).

## Notes for updating D3

- **Settings before the first move:** if no disc has been played yet, a changed setting starts a fresh game straight away.
  Once a move has been made, the change waits for the next game and the message "Changes apply to the next game." is shown (FR-2 A1).
- **Disc symbols (NFR-2):** every disc shows a symbol. Red starts with a star and yellow with a moon. Players can choose from eight, and the two sides always differ.
- **Keyboard (NFR-2):** keys 1–7, the arrow keys with Enter or Space, H for a hint, and N for a new game.
- **Player name (NFR-12):** the name is optional, is kept only while the page is open, and is never stored or sent.
- **New features not yet in D2 and D3:** two players on one device, watching two computers, hints, player names,
  disc symbols, scores for the visit, sound, the start screen and the "How to play" window.
- **Fonts:** Lilita One and Nunito (SIL Open Font License) are inside `fonts.css`, so nothing is loaded from the internet.
