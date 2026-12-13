// Emberguard Tactics — input: mouse clicks and keyboard, translated into
// engine actions. Clicking is the whole game: select a unit, click a blue
// tile to walk, click a red-outlined foe to attack, click a green-outlined
// ally to heal. Esc cancels the selection; Enter ends the turn; R restarts.
// Classic script: reads the globals from config.js, engine.js and render.js.

function tileFromPoint(px, py) {
  const c = Math.floor((px - BOARD_X) / TILE);
  const r = Math.floor((py - BOARD_Y) / TILE);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
  return { c, r };
}

function endTurnButtonHit(px, py) {
  return px >= PANEL_X + 14 && px <= PANEL_X + PANEL_W - 14 && py >= 556 && py <= 600;
}

function restartButtonHit(px, py) {
  return px >= 410 && px <= 590 && py >= 350 && py <= 398;
}

function handleClick(state, px, py, rng) {
  if (state.over) {
    if (restartButtonHit(px, py)) return 'restart';
    return null;
  }
  if (state.phase !== 'player') return null;
  if (endTurnButtonHit(px, py)) {
    logLine(state, `Turn ${state.turn} ends. The gloom stirs…`);
    endPlayerTurn(state);
    return 'end-turn';
  }
  const tile = tileFromPoint(px, py);
  if (!tile) return null;
  const clicked = unitAt(state, tile.c, tile.r);
  const sel = state.units.find((u) => u.id === state.selectedId);

  // Clicking one of your own units selects it (even after it acted).
  if (clicked && clicked.side === 'player') {
    state.selectedId = clicked.id;
    return 'select';
  }

  if (!sel) return null;

  // Clicking an enemy in attack range attacks it.
  if (clicked && clicked.side === 'enemy' && !sel.acted) {
    const targets = attackTargets(state, sel);
    if (targets.some((t) => t.id === clicked.id)) {
      resolveAttack(state, sel, clicked, rng);
      sel.acted = true;
      if (sel.moved && sel.acted) state.selectedId = null;
      checkEnd(state);
      return 'attack';
    }
    return null;
  }

  // Clicking a hurt adjacent ally heals them (cleric only).
  if (clicked && clicked.side === 'player' && clicked.id !== sel.id && !sel.acted && sel.heal) {
    const targets = healTargets(state, sel);
    if (targets.some((t) => t.id === clicked.id)) {
      resolveHeal(state, sel, clicked);
      sel.acted = true;
      if (sel.moved && sel.acted) state.selectedId = null;
      return 'heal';
    }
    return null;
  }

  // Clicking a blue tile walks there (only before moving).
  if (!sel.moved && !clicked) {
    const range = moveRange(state, sel);
    if (range.has(`${tile.c},${tile.r}`)) {
      sel.c = tile.c;
      sel.r = tile.r;
      sel.moved = true;
      if (sel.acted) state.selectedId = null;
      return 'move';
    }
  }
  return null;
}

function handleKey(state, key, rng) {
  if (key === 'r' || key === 'R') {
    if (state.over) return 'restart';
    return null;
  }
  if (state.phase !== 'player' || state.over) return null;
  if (key === 'Escape') {
    state.selectedId = null;
    return 'cancel';
  }
  if (key === 'Enter') {
    logLine(state, `Turn ${state.turn} ends. The gloom stirs…`);
    endPlayerTurn(state);
    return 'end-turn';
  }
  if (key === ' ' && state.selectedId) {
    // Space: wait — spend the move and the action to hold ground.
    const sel = state.units.find((u) => u.id === state.selectedId);
    if (sel) {
      sel.moved = true;
      sel.acted = true;
      state.selectedId = null;
      logLine(state, `${sel.name} holds position.`);
      return 'wait';
    }
  }
  return null;
}

// Arrow keys cycle the selection through units that can still act.
function cycleSelection(state, dir) {
  if (state.phase !== 'player' || state.over) return;
  const ready = state.units.filter(
    (u) => u.alive && u.side === 'player' && (!u.moved || !u.acted),
  );
  if (ready.length === 0) return;
  const idx = ready.findIndex((u) => u.id === state.selectedId);
  const next = ready[(idx + dir + ready.length) % ready.length];
  state.selectedId = next.id;
}
