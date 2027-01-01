// Game Screen (D3 section 3.1)
// Draws the game and passes the player's actions to the Game Controller.
// It never changes the game state itself.
// After editing this file run: npm run build

import { COLS, ROWS, createBoard, dropDisc, checkResult, otherPlayer } from './board.js';
import { chooseMove } from './ai.js';
import { loadSettings, saveSettings } from './settings.js';
import { createController, MESSAGES } from './controller.js';

/** Starts the whole page. Everything is inside one function, because build.mjs joins all files into one. */
function startScreen() {
  const $ = (id) => document.getElementById(id);
  const CELL = 100;
  const PAD = 30; // frame thickness around the holes
  const TOP = 96; // free space above the board for the hovering disc
  const LEVELS = { easy: "Easy", medium: "Medium", hard: "Hard" };
  const MODES = { computer: "Me vs computer", friend: "Two players", watch: "Watch computers" };
  const REASONS = { win: "it completes four in a row", block: "it blocks your rival's four", search: "the best move, looking 5 moves ahead" };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Drawings ---------- */

  // Every disc also has a symbol, so red and yellow differ without colour (NFR-2).
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 10.5 : 25;
    return (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1);
  }).join("L");
  const petals = [0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-13" r="9.5" transform="rotate(${a})"/>`).join("");
  const SYMBOLS = {
    star: `<path d="M${star}Z"/>`,
    moon: `<path d="M9-21A23 23 0 1 0 9 21A25 25 0 0 1 9-21Z"/>`,
    heart: `<path d="M0 22C-30 2-22-20-9-20-3-20 0-15 0-11 0-15 3-20 9-20 22-20 30 2 0 22Z"/>`,
    bolt: `<path d="M7-26-16 4H-2L-7 26 16-5H2Z"/>`,
    crown: `<path d="M-20 17-24-13-10-1 0-20 10-1 24-13 20 17Z"/>`,
    flower: `<g>${petals}</g>`,
    ring: `<path fill-rule="evenodd" d="M0-22A22 22 0 1 1 0 22A22 22 0 1 1 0-22ZM0-11A11 11 0 1 0 0 11A11 11 0 1 0 0-11Z"/>`,
    paw: `<ellipse cx="0" cy="10" rx="14" ry="11"/><circle cx="-18" cy="-4" r="6"/><circle cx="-7" cy="-15" r="6.5"/><circle cx="7" cy="-15" r="6.5"/><circle cx="18" cy="-4" r="6"/>`,
  };
  const INK = {
    1: { face: "#dc2f35", rim: "#a51d28", light: "#f4696a", mark: "#fff" },
    2: { face: "#ffc629", rim: "#d9930a", light: "#ffe38a", mark: "#4a2b00" },
  };

  /** Input: player 1|2, symbol name. Output: SVG markup of a disc centred on 0,0. */
  function disc(player, symbol) {
    const c = INK[player];
    return `<circle r="46" fill="${c.rim}"/><circle r="39" fill="${c.face}"/>` +
      `<path d="M-31-13A34 34 0 0 1 4-34" fill="none" stroke="${c.light}" stroke-width="6" stroke-linecap="round"/>` +
      `<g fill="${c.mark}">${SYMBOLS[symbol]}</g>`;
  }

  /** Input: player, mood "idle"|"think"|"happy"|"sad". Output: SVG markup of a disc with a face. */
  function face(player, mood, robot) {
    const c = INK[player], ink = "#2a1220";
    const eyes = mood === "happy"
      ? `<path d="M-25-6q8-13 16 0M9-6q8-13 16 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`
      : `<g><ellipse cx="-16" cy="-8" rx="11" ry="13" fill="#fff"/><ellipse cx="16" cy="-8" rx="11" ry="13" fill="#fff"/>` +
        `<g class="pupils" fill="${ink}"><circle cx="-16" cy="${mood === "think" ? -13 : -6}" r="6"/><circle cx="16" cy="${mood === "think" ? -13 : -6}" r="6"/></g></g>`;
    const mouth = { idle: "M-11 15q11 10 22 0", think: "M-7 18h14", happy: "M-17 11q17 28 34 0Z", sad: "M-11 23q11-11 22 0" }[mood];
    const hat = robot
      ? `<path d="M0-44v-14" stroke="${ink}" stroke-width="5"/><circle cy="-60" r="7" fill="#2450d8"/><rect x="-54" y="-13" width="10" height="26" rx="4" fill="#2450d8"/><rect x="44" y="-13" width="10" height="26" rx="4" fill="#2450d8"/>`
      : `<path d="M-6-43q-4-15 6-22M4-43q2-11 12-14" fill="none" stroke="${c.rim}" stroke-width="6" stroke-linecap="round"/>`;
    return `<svg viewBox="-56 -70 112 118" aria-hidden="true">${hat}<circle r="46" fill="${c.rim}"/><circle r="40" fill="${c.face}"/>` +
      `<path d="M-32-13A35 35 0 0 1 4-35" fill="none" stroke="${c.light}" stroke-width="5" stroke-linecap="round"/>${eyes}` +
      `<path d="${mouth}" fill="${mood === "happy" ? "#fff" : "none"}" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  const centre = (index) => ({ x: PAD + (index % 7) * CELL + 50, y: TOP + PAD + Math.floor(index / 7) * CELL + 50 });
  let frames = 0;

  /** Input: an element. Output: { discs, over, ghost } layers of a new, empty board drawn inside it. */
  function drawBoard(host) {
    const w = 700 + PAD * 2, h = 600 + PAD * 2, id = "holes" + frames++;
    let holes = "", rims = "";
    for (let i = 0; i < 42; i++) {
      const { x, y } = centre(i);
      holes += `<circle cx="${x}" cy="${y}" r="41"/>`;
      rims += `<circle cx="${x}" cy="${y}" r="43"/>`;
    }
    host.insertAdjacentHTML("afterbegin", `<svg class="art" viewBox="-10 0 ${w + 20} ${TOP + h + 44}" aria-hidden="true">
      <defs><mask id="${id}"><rect x="-10" y="0" width="${w + 20}" height="${TOP + h + 50}" fill="#fff"/><g fill="#000">${holes}</g></mask></defs>
      <ellipse cx="${w / 2}" cy="${TOP + h + 30}" rx="${w / 2}" ry="13" fill="#0b1330" opacity=".6"/>
      <g fill="#173699"><path d="M40 ${TOP + h - 30}h70l26 62q2 6-6 6H16q-8 0-5-7Z"/><path d="M${w - 40} ${TOP + h - 30}h-70l-26 62q-2 6 6 6h114q8 0 5-7Z"/></g>
      <rect y="${TOP}" width="${w}" height="${h}" rx="44" fill="#122b7d"/>
      <g class="ghost"></g><g class="discs-layer"></g>
      <g mask="url(#${id})"><rect y="${TOP}" width="${w}" height="${h}" rx="44" fill="#173699"/><rect y="${TOP}" width="${w}" height="${h - 14}" rx="44" fill="#2450d8"/>
        <path d="M26 ${TOP + 60}q0-40 40-40h${w - 132}" fill="none" stroke="#6d92ff" stroke-width="8" stroke-linecap="round"/>
        <g fill="none" stroke="#173699" stroke-width="6">${rims}</g></g>
      <g class="over"></g></svg>`);
    const svg = host.firstElementChild;
    return { discs: svg.querySelector(".discs-layer"), over: svg.querySelector(".over"), ghost: svg.querySelector(".ghost") };
  }

  /** Adds one disc to a board. With `drop` it falls in and bounces. */
  function addDisc(layer, index, player, symbol, drop) {
    const { x, y } = centre(index);
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("transform", `translate(${x} ${y})`);
    g.innerHTML = `<g data-i="${index}">${disc(player, symbol)}</g>`;
    layer.append(g);
    const row = Math.floor(index / 7);
    if (drop && !calm.matches) {
      const from = -(y - 48);
      const time = 190 + row * 62;
      g.firstChild.animate([
        { transform: `translateY(${from}px)`, easing: "cubic-bezier(.45,0,.9,.6)" },
        { transform: "translateY(0)", offset: 0.66, easing: "ease-out" },
        { transform: `translateY(${-9 - row * 4}px)`, offset: 0.82, easing: "ease-in" },
        { transform: "translateY(0)" },
      ], { duration: time * 1.5 });
      return time;
    }
    return 0;
  }

  /* ---------- Sound: made in the browser, no files ---------- */

  const sound = { on: true, ctx: null };
  function tone(freq, at = 0, length = 0.14, type = "sine", volume = 0.16) {
    if (!sound.on) return;
    try {
      sound.ctx = sound.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (sound.ctx.state === "suspended") sound.ctx.resume();
      const t = sound.ctx.currentTime + at, osc = sound.ctx.createOscillator(), gain = sound.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + length);
      osc.connect(gain).connect(sound.ctx.destination);
      osc.start(t);
      osc.stop(t + length);
    } catch { /* no sound available: the game works without it */ }
  }
  const tune = (notes, step, type) => notes.forEach((n, i) => tone(n, i * step, 0.24, type));

  /* ---------- Start of the game page ---------- */

  function start() {
    // Settings go to localStorage. If the browser blocks it, they are kept for this visit only.
    const memory = {};
    const storage = {
      getItem: (k) => { try { return localStorage.getItem(k) ?? memory[k] ?? null; } catch { return memory[k] ?? null; } },
      setItem: (k, v) => { memory[k] = v; try { localStorage.setItem(k, v); } catch { /* blocked */ } },
    };
    let ctrl = null;
    let session = 0;      // goes up when a game is left, so its late AI moves are not drawn
    let fresh = false;    // true when the next render is a new game
    let score = { 1: 0, 2: 0, draw: 0, mode: "" };
    const pick = { mode: "computer", rival: "medium", 1: "star", 2: "moon" };
    const board = $("board");
    const layers = drawBoard(board);
    let state, hovered = 0, hinted = 0;

    /* Names and texts for the current mode */
    /** Input: player 1|2. Output: the typed name without extra spaces, or "". Never stored or sent (NFR-12). */
    const typed = (p) => $("name" + p).value.replace(/\s+/g, " ").trim().slice(0, 16);
    const names = () => (state.mode === "computer" ? { 1: typed(1) || "You", 2: "AI" } : state.mode === "friend" ? { 1: typed(1) || "Red", 2: typed(2) || "Yellow" } : { 1: "Red AI", 2: "Yellow AI" });
    const isRobot = (p) => state.mode === "watch" || (state.mode === "computer" && p === 2);

    function turnText() {
      if (state.status === "draw") return "Draw";
      const p = state.turn;
      if (state.status === "win") return state.mode === "computer" ? (p === 1 ? "You win!" : "The AI wins") : names()[p] + " wins!";
      if (state.mode === "computer") return p === 1 ? "Your turn" : "AI is thinking...";
      return state.mode === "friend" ? names()[p] + "'s turn" : names()[p] + " is thinking...";
    }
    const note = (text) => { $("note").textContent = text || ""; };

    /* Column buttons lie over the board, so mouse, touch and keyboard all work */
    const colBox = document.createElement("div");
    colBox.className = "cols";
    colBox.innerHTML = [1, 2, 3, 4, 5, 6, 7].map((c) => `<button type="button" data-c="${c}"></button>`).join("");
    board.append(colBox);
    const cols = [...colBox.children];

    /** Input: the controller's state. Output: the same facts in the form the drawing code uses. */
    function view(s) {
      return {
        mode: s.mode, status: s.status, aiTurn: s.aiTurn, message: s.message,
        turn: s.status === "win" ? s.winner : s.turn,
        grid: s.board.flat(),
        moves: s.board.flat().filter(Boolean).length,
        cells: s.cells.map(([r, c]) => r * COLS + c),
        last: s.lastMove ? s.lastMove.row * COLS + s.lastMove.col : -1,
        level: s.gameSettings.level, rivalLevel: s.rivalLevel,
      };
    }

    /** Draws the controller's state (FR-4, FR-8). Called by the controller after every change. */
    function render(next) {
      const before = state;
      state = view(next);
      const isNew = fresh || !before || state.moves < before.moves;
      const moved = !isNew && state.moves > before.moves;
      fresh = false;
      if (isNew) {
        layers.discs.innerHTML = layers.over.innerHTML = "";
        document.querySelectorAll(".confetti").forEach((e) => e.remove());
        const hello = state.mode === "computer" && typed(1) ? `Good luck, ${typed(1)}! ` : "";
        note(hello + (state.mode === "computer" && state.aiTurn ? "The AI moves first." : ""));
      } else {
        note(state.message);
      }
      if (moved) {
        const player = state.grid[state.last];
        const row = Math.floor(state.last / COLS);
        const wait = addDisc(layers.discs, state.last, player, pick[player], true);
        tone(170 + (5 - row) * 28, wait / 1000, 0.12, "triangle", 0.3);
        if (state.status === "win") score[state.turn]++;
        if (state.status === "draw") score.draw++;
      }
      hinted = 0;
      renderPanel();
      renderGhost();
      markLast();
      if (moved && state.status !== "playing") finish();
    }

    function renderPanel() {
      const over = state.status === "win" || state.status === "draw";
      for (const p of [1, 2]) {
        const card = $("card" + p);
        const active = state.status === "playing" ? state.turn === p : state.status === "win" && state.turn === p;
        const mood = state.status === "win" ? (state.turn === p ? "happy" : "sad") : state.status === "playing" && state.turn === p && isRobot(p) ? "think" : "idle";
        card.classList.toggle("on", active);
        card.querySelector(".face").innerHTML = face(p, mood, isRobot(p));
        card.querySelector("b").textContent = names()[p];
        card.querySelector("small").textContent = isRobot(p) ? LEVELS[state.mode === "watch" && p === 2 ? state.rivalLevel : state.level] : p === 1 ? "Red discs" : "Yellow discs";
        card.querySelector("strong").textContent = score[p];
        card.querySelector("strong").setAttribute("aria-label", score[p] + " won");
      }
      $("turn").textContent = turnText();
      $("hint").hidden = state.mode === "watch";
      $("hint").style.gridColumn = state.mode === "friend" ? "1 / -1" : "";
      $("hint").disabled = over || state.aiTurn;
      $("newGame").style.gridColumn = state.mode === "watch" ? "1 / -1" : "";
      $("tally").textContent = score.draw ? `Draws: ${score.draw}. Scores last until you close the page.` : "Scores last until you close the page.";
      cols.forEach((b, i) => {
        const full = state.grid[i] !== 0;
        b.setAttribute("aria-disabled", String(state.status !== "playing" || state.aiTurn));
        const stack = [];
        for (let r = 5; r >= 0; r--) if (state.grid[r * 7 + i]) stack.push(state.grid[r * 7 + i] === 1 ? "red" : "yellow");
        b.setAttribute("aria-label", `Column ${i + 1}, ${full ? "full" : stack.length ? "from the bottom: " + stack.join(", ") : "empty"}`);
      });
    }

    /* The disc waiting above the column, and the place where it will land */
    function renderGhost() {
      const c = hinted || hovered;
      let row = -1;
      if (c && state.status === "playing" && !state.aiTurn) for (let r = 0; r < ROWS && !state.grid[r * COLS + c - 1]; r++) row = r;
      if (row < 0) { layers.ghost.innerHTML = ""; look(0); return; }
      const { x, y } = centre(row * 7 + c - 1);
      layers.ghost.innerHTML = `<g transform="translate(${x} 48)"><g class="ghostDisc">${disc(state.turn, pick[state.turn])}</g></g>` +
        `<circle cx="${x}" cy="${y}" r="35" fill="${INK[state.turn].face}" opacity=".28"/><circle cx="${x}" cy="${y}" r="35" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="${hinted ? "none" : "14 11"}"/>`;
      look(c);
    }

    /* The two characters look at the column you point at */
    function look(c) {
      document.querySelectorAll(".player .pupils").forEach((p) => p.setAttribute("transform", c ? `translate(${((c - 4) * 1.4).toFixed(1)} 1)` : ""));
    }

    function markLast() {
      if (state.last < 0 || state.status !== "playing") return;
      const { x, y } = centre(state.last);
      layers.over.innerHTML = `<circle cx="${x}" cy="${y}" r="43" fill="none" stroke="#fff" stroke-width="6"/>`;
    }

    /* FR-8: highlight every winning disc, then celebrate */
    function finish() {
      const id = state.grid.join("");
      layers.over.innerHTML = "";
      setTimeout(() => {
        if (state.grid.join("") !== id || state.status === "playing") return;
        if (state.status === "draw") { tune([392, 330, 392], 0.16, "triangle"); note("All 42 spaces are full. Nobody lined up four."); return; }
        layers.discs.querySelectorAll("[data-i]").forEach((d) => d.classList.add(state.cells.includes(+d.dataset.i) ? "win" : "dim"));
        layers.over.innerHTML = winLines(state.cells).map(([a, b]) => {
          const p = centre(a), q = centre(b);
          return `<path class="strike" pathLength="1" d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".9"/>`;
        }).join("") + state.cells.map((i) => { const p = centre(i); return `<circle cx="${p.x}" cy="${p.y}" r="44" fill="none" stroke="#fff" stroke-width="7"/>`; }).join("");
        const lost = state.mode === "computer" && state.turn === 2;
        const praise = state.mode === "computer" && typed(1) ? `Well played, ${typed(1)}!` : "Four in a row!";
        note(`${lost ? "Four in a row for yellow." : praise} Game won in ${state.moves} moves. Press New Game to play again.`);
        if (lost) tune([392, 349, 311, 262], 0.17, "triangle");
        else { tune([523, 659, 784, 1047], 0.12, "triangle"); confetti(state.turn); }
      }, calm.matches ? 0 : 620);
    }

    /** Input: winning cells. Output: [first, last] cell of each complete line. */
    function winLines(cells) {
      const lines = [];
      for (const step of [1, 7, 8, 6]) {
        const near = (i, d) => { const j = i + d; return cells.includes(j) && Math.abs((j % 7) - (i % 7)) === (step === 7 ? 0 : 1); };
        for (const i of cells) {
          if (near(i, -step)) continue;
          let end = i, n = 1;
          while (near(end, step)) { end += step; n++; }
          if (n >= 4) lines.push([i, end]);
        }
      }
      return lines;
    }

    function confetti(player) {
      if (calm.matches) return;
      const box = document.createElement("div");
      box.className = "confetti";
      const colours = [INK[player].face, INK[player].light, "#fff", "#2450d8"];
      for (let i = 0; i < 60; i++) {
        const bit = document.createElement("i");
        bit.style.cssText = `left:${Math.random() * 100}%;background:${colours[i % 4]};border-radius:${i % 3 ? "50%" : "3px"}`;
        bit.animate([{ transform: "translate(0,0) rotate(0)" }, { transform: `translate(${Math.random() * 160 - 80}px,${innerHeight + 60}px) rotate(${Math.random() * 900}deg)` }],
          { duration: 1700 + Math.random() * 1700, delay: Math.random() * 500, easing: "cubic-bezier(.3,.2,.7,1)", fill: "forwards" });
        box.append(bit);
      }
      document.body.append(box);
      setTimeout(() => box.remove(), 4200);
    }

    /* ---------- Player actions ---------- */

    /** Input: column 1-7. The controller decides if the move is allowed. */
    function drop(column) {
      ctrl.onColumn(column - 1);
      if (state.message === MESSAGES.columnFull) tone(130, 0, 0.18, "square", 0.06);
    }
    colBox.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) drop(+b.dataset.c); });
    const hover = (c) => { if (c !== hovered) { hovered = c; if (c) hinted = 0; if (state) renderGhost(); } };
    colBox.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") hover(+(e.target.dataset.c || 0)); });
    colBox.addEventListener("pointerleave", () => hover(0));
    colBox.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) hover(+e.target.dataset.c); });
    colBox.addEventListener("focusout", () => hover(0));

    const showing = (id) => !$(id).hidden;
    const inProgress = () => showing("game") && state && state.status === "playing" && state.moves > 0;

    /* FR-1 A1: ask before a game in progress is thrown away */
    let onYes = null;
    function askFirst(action) {
      if (!inProgress()) return action();
      onYes = action;
      $("ask").showModal();
    }
    $("askYes").onclick = () => { $("ask").close(); const go = onYes; onYes = null; if (go) go(); };
    $("askNo").onclick = () => $("ask").close();

    function showStart() {
      session++; // drop anything the old game still wants to draw
      $("game").hidden = true;
      $("start").hidden = false;
      document.querySelectorAll(".confetti").forEach((e) => e.remove());
      renderChoices();
      demo.run();
    }

    /** From the start screen: a new controller with the chosen mode. During play: just a new game. */
    function newGame() {
      if (score.mode !== pick.mode) score = { 1: 0, 2: 0, draw: 0, mode: pick.mode };
      fresh = true;
      if (showing("game")) {
        ctrl.newGame({ force: true, rivalLevel: pick.rival }); // the question was already asked, see askFirst
        return;
      }
      demo.stop();
      $("start").hidden = true;
      $("game").hidden = false;
      scrollTo(0, 0);
      const mine = ++session;
      ctrl = createController({
        storage, mode: pick.mode, rivalLevel: pick.rival,
        render: (s) => { if (mine === session) render(s); },
        schedule: (fn) => setTimeout(() => { if (mine === session) fn(); }, 650),
      });
      renderChoices();
    }

    function hint() {
      const h = ctrl.hint();
      if (!h) return;
      hinted = h.col + 1;
      renderGhost();
      note(`Try column ${h.col + 1}: ${REASONS[h.reason]}.`);
      tune([660, 880], 0.09);
    }

    $("play").onclick = newGame;
    for (const p of [1, 2]) $("name" + p).onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) newGame(); };
    $("newGame").onclick = () => askFirst(newGame);
    $("home").onclick = () => { if (showing("game")) askFirst(showStart); };
    $("hint").onclick = hint;
    $("rulesBtn").onclick = () => $("rules").showModal();
    $("rulesOk").onclick = () => $("rules").close();
    $("sound").onclick = () => { sound.on = !sound.on; renderSound(); tone(660); };
    function renderSound() {
      $("sound").setAttribute("aria-pressed", String(sound.on));
      $("sound").innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#14224a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500Z" fill="#14224a"/>${sound.on ? '<path d="M15.500 9q2 3 0 6M18.500 6.500q4 5.500 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;
    }

    addEventListener("keydown", (e) => {
      if (!showing("game") || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "SELECT") return;
      if (e.key >= "1" && e.key <= "7") return drop(+e.key);
      if (e.key.toLowerCase() === "h") return hint();
      if (e.key.toLowerCase() === "n") return askFirst(newGame);
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) {
        e.preventDefault();
        const at = cols.indexOf(document.activeElement);
        cols[at < 0 ? 3 : (at + step + 7) % 7].focus({ focusVisible: true });
      }
    });

    /* ---------- Choices: the start screen and the panel share the same Settings ---------- */

    const firstNames = () => (pick.mode === "friend" ? { human: "Red", ai: "Yellow" } : { human: "Me", ai: "AI" });
    function choose(name, value) {
      if (name === "mode") pick.mode = value;
      else if (name === "rival") {
        pick.rival = value;
        if (showing("game")) {
          if (inProgress()) note(MESSAGES.settingsNext);
          else if (state.status === "playing") newGame();
        }
      } else if (showing("game")) {
        fresh = !inProgress();
        ctrl.onSettingsChange({ [name]: value }); // the controller decides when it applies (FR-2)
      } else saveSettings({ ...loadSettings(storage), [name]: value }, storage);
      renderChoices();
      if (name === "mode") demo.run();
    }
    const segment = (id, name, options, current) => {
      $(id).innerHTML = Object.entries(options).map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === current}">${t}</button>`).join("");
      $(id).onclick = (e) => {
        const v = e.target.dataset.v;
        if (!v) return;
        choose(name, v);
        $(id).querySelector(`[data-v="${v}"]`).focus();
      };
    };
    const dropdown = (id, name, options, current) => {
      $(id).innerHTML = Object.entries(options).map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
      $(id).value = current;
      $(id).onchange = () => choose(name, $(id).value);
    };
    const symbols = (id, player) => {
      $(id).innerHTML = Object.keys(SYMBOLS).map((s) => `<button type="button" data-s="${s}" aria-label="${s[0].toUpperCase() + s.slice(1)}" aria-pressed="${s === pick[player]}" ${pick.mode === "friend" && s === pick[3 - player] ? "disabled" : ""}><svg viewBox="-47 -47 94 94" aria-hidden="true">${disc(player, s)}</svg></button>`).join("");
      $(id).onclick = (e) => {
        const b = e.target.closest("button");
        if (!b || b.disabled) return;
        if (pick[3 - player] === b.dataset.s) pick[3 - player] = pick[player]; // the two sides always differ
        pick[player] = b.dataset.s;
        renderChoices();
        demo.run();
        $(id).querySelector(`[data-s="${pick[player]}"]`).focus();
      };
    };

    function renderChoices() {
      const { level, firstMover } = loadSettings(storage), m = pick.mode;
      segment("modes", "mode", MODES, m);
      segment("levels", "level", LEVELS, level);
      segment("rivals", "rival", LEVELS, pick.rival);
      segment("firsts", "firstMover", firstNames(), firstMover);
      symbols("discs1", 1);
      symbols("discs2", 2);
      dropdown("level", "level", LEVELS, level);
      dropdown("rival", "rival", LEVELS, pick.rival);
      dropdown("first", "firstMover", firstNames(), firstMover);
      $("levelSet").hidden = $("levelBox").hidden = m === "friend";
      $("firstSet").hidden = $("firstBox").hidden = m === "watch";
      $("rivalSet").hidden = $("rivalBox").hidden = m !== "watch";
      $("nameSet").hidden = m === "watch";
      $("nameBox2").hidden = m !== "friend";
      $("nameLabel1").textContent = m === "friend" ? "Red player's name" : "What is your name?";
      $("discSet").hidden = m === "watch";
      $("discSet2").hidden = m !== "friend";
      $("levelLegend").textContent = $("levelBox").firstElementChild.textContent = m === "watch" ? "Red computer" : "Difficulty";
      $("discLegend").textContent = m === "friend" ? "Red player's disc" : "Your disc";
      $("pal1").innerHTML = face(1, "idle", m === "watch");
      $("pal2").innerHTML = face(2, "idle", m !== "friend");
    }

    /* ---------- The board on the start screen plays by itself ---------- */

    const demo = (() => {
      const layer = drawBoard($("demo"));
      let grid, player, timer;
      const wide = matchMedia("(min-width: 861px)");
      const opening = [3, 3, 2, 4, 4, 2, 1, 3, 5];
      function add(col, falling) {
        const row = dropDisc(grid, col, player);
        addDisc(layer.discs, row * COLS + col, player, pick[player], falling);
        player = otherPlayer(player);
        return checkResult(grid, row, col);
      }
      function step() {
        const result = add(chooseMove(grid, Math.random() < 0.3 ? "easy" : "medium", player), true);
        if (result.status === "playing") { timer = setTimeout(step, 1100); return; }
        layer.over.innerHTML = result.cells.map(([r, c]) => { const p = centre(r * COLS + c); return `<circle cx="${p.x}" cy="${p.y}" r="44" fill="none" stroke="#fff" stroke-width="8"/>`; }).join("");
        timer = setTimeout(run, 3200);
      }
      function run() {
        clearTimeout(timer);
        grid = createBoard();
        player = 1;
        layer.discs.innerHTML = layer.over.innerHTML = "";
        opening.forEach((c) => add(c, false));
        if (!calm.matches && wide.matches) timer = setTimeout(step, 1200);
      }
      return { run, stop: () => clearTimeout(timer) };
    })();

    /* ---------- Rules pictures ---------- */

    const example = (id, spots, extra) => {
      const at = ([c, r]) => `transform="translate(${c * 100 + 50} ${r * 100 + 50})"`;
      let s = "";
      for (let i = 0; i < 16; i++) s += `<circle cx="${(i % 4) * 100 + 50}" cy="${Math.floor(i / 4) * 100 + 50}" r="40" fill="#122b7d"/>`;
      $(id).innerHTML = `<svg viewBox="-14 -14 428 428" aria-hidden="true"><rect x="-14" y="-14" width="428" height="428" rx="50" fill="#2450d8"/>${s}` +
        extra.map((p) => `<g ${at(p)}><g transform="scale(.88)">${disc(2, "moon")}</g></g>`).join("") + spots.map((p) => `<g ${at(p)}><g transform="scale(.88)">${disc(1, "star")}</g></g>`).join("") + "</svg>";
    };
    example("ex1", [[0, 3], [1, 3], [2, 3], [3, 3]], [[0, 2], [2, 2], [3, 2]]);
    example("ex2", [[1, 0], [1, 1], [1, 2], [1, 3]], [[0, 3], [2, 3], [2, 2]]);
    example("ex3", [[0, 3], [1, 2], [2, 1], [3, 0]], [[1, 3], [2, 3], [2, 2], [3, 3], [3, 2], [3, 1]]);

    $("brandDisc").innerHTML = `<svg viewBox="-47 -47 94 94" aria-hidden="true">${disc(1, "star")}</svg>`;
    renderSound();
    renderChoices();
    demo.run();
  }

  start();
}

// EXC-4-1: if anything goes wrong while drawing, say so instead of showing a blank page.
const showBroken = () => { document.getElementById("broken").hidden = false; };
addEventListener("error", showBroken);
startScreen();
