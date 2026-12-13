// Emberguard Tactics — main: boot the canvas, run the frame loop, step the
// enemy AI on a timer, and stage screenshots. The `?shot=` parameter sets up
// a real scene through the engine (never by faking pixels): cover is the
// opening formation, battle is an archer about to shoot, heal is the cleric
// about to mend, victory is the killing blow landing for real.
// Classic script: reads the globals from config.js, engine.js, render.js
// and input.js, loaded by index.html in that order.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

let state = newGame();
let rng = Math.random;

function restart() {
  state = newGame();
}

function stage(name) {
  const s = newGame();
  const byType = (t) => s.units.find((u) => u.type === t);
  if (name === 'cover') {
    // The knight steps one tile up first, so his move range reads wide
    // across the open field (from the opening tile the cleric boxes him in).
    const knight = byType('knight');
    knight.c = 0; knight.r = 2;
    s.selectedId = knight.id;
  } else if (name === 'battle') {
    // Advance the line: knight and mage step forward, archer takes aim.
    const knight = byType('knight');
    const mage = byType('mage');
    const archer = byType('archer');
    knight.c = 4; knight.r = 3; knight.moved = true;
    mage.c = 3; mage.r = 5; mage.moved = true;
    const imp = s.units.find((u) => u.type === 'imp' && u.r === 3);
    imp.c = 6; imp.r = 3;
    const brute = s.units.find((u) => u.type === 'brute' && u.r === 2);
    brute.c = 6; brute.r = 2;
    archer.c = 3; archer.r = 2;
    s.selectedId = archer.id;
    s.hover = { c: 6, r: 2 };
    s.log.push('Lyra nocks an arrow. The brute is in range.');
  } else if (name === 'heal') {
    // The knight took a hit; the cleric stands beside him, ready to mend.
    const knight = byType('knight');
    const cleric = byType('cleric');
    knight.c = 3; knight.r = 3; knight.moved = true; knight.hp = 6;
    cleric.c = 3; cleric.r = 4;
    const imp = s.units.find((u) => u.type === 'imp' && u.r === 3);
    imp.c = 6; imp.r = 3;
    s.selectedId = cleric.id;
    s.log.push('Bram is bloodied. Wren can mend him — click the green tile.');
  } else if (name === 'victory') {
    // One imp left, one hit point, and the knight is already beside it.
    for (const e of living(s, 'enemy')) {
      if (e.type !== 'imp' || e.r !== 3) { e.alive = false; e.hp = 0; }
    }
    const imp = s.units.find((u) => u.type === 'imp' && u.r === 3);
    imp.c = 5; imp.r = 3; imp.hp = 1;
    const knight = byType('knight');
    knight.c = 4; knight.r = 3; knight.moved = true;
    s.selectedId = knight.id;
    resolveAttack(s, knight, imp, () => 0.01); // a hit, for certain
    knight.acted = true;
    checkEnd(s);
  }
  return s;
}

// Stage before the first frame so a screenshot never catches the default.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) state = stage(shot);

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (CANVAS_W / rect.width);
  const py = (e.clientY - rect.top) * (CANVAS_H / rect.height);
  const result = handleClick(state, px, py, rng);
  if (result === 'restart') restart();
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (CANVAS_W / rect.width);
  const py = (e.clientY - rect.top) * (CANVAS_H / rect.height);
  state.hover = tileFromPoint(px, py);
});

canvas.addEventListener('mouseleave', () => { state.hover = null; });

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { cycleSelection(state, 1); return; }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { cycleSelection(state, -1); return; }
  const result = handleKey(state, e.key, rng);
  if (result === 'restart') restart();
});

// Enemy phase: one enemy acts about every 650 ms, so the turn reads.
let lastAi = 0;
function frame(now) {
  if (state.phase === 'enemy' && !state.over) {
    if (now - lastAi > 650) {
      lastAi = now;
      stepEnemyAI(state, rng);
    }
  } else {
    lastAi = now;
  }
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug hook for play-tests and screenshots: a snapshot, and a way to
// re-stage a scene without reloading the page.
window.__emberguard = {
  state: () => ({
    phase: state.phase,
    turn: state.turn,
    players: living(state, 'player').map((u) => ({ name: u.name, hp: u.hp, c: u.c, r: u.r })),
    enemies: living(state, 'enemy').map((u) => ({ name: u.name, hp: u.hp, c: u.c, r: u.r })),
    selected: state.selectedId,
    log: state.log.slice(-3),
  }),
  stage: (name) => { state = stage(name); },
  restart: () => { restart(); },
};
