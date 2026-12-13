// Emberguard Tactics — render: everything the player sees, drawn on one
// canvas. Board on the left, turn order / log / buttons in the right panel,
// a status strip along the bottom. Range overlays never hide the board:
// they are translucent fills under the units.
// Classic script: reads the globals from config.js and engine.js.

const CANVAS_W = 1000;
const CANVAS_H = 640;
const PANEL_X = 664;
const PANEL_W = 328;
const STRIP_Y = 528;

const COLORS = {
  bg: '#e8dcc0',
  panel: '#f4ead2',
  panelLine: '#b09a6a',
  ink: '#2b2118',
  faint: '#6b5a41',
  plain: '#ddcf9f',
  plainAlt: '#d5c692',
  forest: '#7fae62',
  forestDark: '#5d8a45',
  rock: '#9a938a',
  lantern: '#f2c14e',
  move: 'rgba(46, 111, 176, 0.35)',
  attack: 'rgba(192, 57, 43, 0.45)',
  heal: 'rgba(46, 139, 87, 0.45)',
  select: '#f2c14e',
  hpBack: '#3a2f24',
  hpGood: '#4caf50',
  hpLow: '#e74c3c',
  button: '#2e6fb0',
  buttonInk: '#ffffff',
};

function tileXY(c, r) {
  return { x: BOARD_X + c * TILE, y: BOARD_Y + r * TILE };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTile(ctx, state, c, r) {
  const { x, y } = tileXY(c, r);
  const t = state.map[r][c];
  ctx.fillStyle = (c + r) % 2 === 0 ? COLORS.plain : COLORS.plainAlt;
  ctx.fillRect(x, y, TILE, TILE);
  if (t === TERRAIN.FOREST) {
    ctx.fillStyle = COLORS.forest;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = COLORS.forestDark;
    ctx.beginPath();
    ctx.moveTo(x + 32, y + 10);
    ctx.lineTo(x + 48, y + 42);
    ctx.lineTo(x + 16, y + 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x + 29, y + 42, 6, 10);
  } else if (t === TERRAIN.ROCK) {
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 48);
    ctx.lineTo(x + 16, y + 24);
    ctx.lineTo(x + 34, y + 12);
    ctx.lineTo(x + 50, y + 26);
    ctx.lineTo(x + 52, y + 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + 20, y + 22, 12, 6);
  } else if (t === TERRAIN.LANTERN) {
    const glow = ctx.createRadialGradient(x + 32, y + 32, 4, x + 32, y + 32, 34);
    glow.addColorStop(0, 'rgba(242, 193, 78, 0.9)');
    glow.addColorStop(1, 'rgba(242, 193, 78, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#8a6d1f';
    ctx.fillRect(x + 29, y + 34, 6, 18);
    ctx.fillStyle = COLORS.lantern;
    ctx.beginPath();
    ctx.arc(x + 32, y + 26, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x + 32, y + 26, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(43, 33, 24, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE, TILE);
}

// Distinct silhouettes per class, so the board reads at a glance.
function drawUnit(ctx, u, selected) {
  const { x, y } = tileXY(u.c, u.r);
  const cx = x + TILE / 2;
  const cy = y + TILE / 2;
  ctx.save();
  if (selected) {
    ctx.strokeStyle = COLORS.select;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body disc.
  ctx.fillStyle = u.color;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = u.dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = u.dark;
  ctx.lineWidth = 2;
  if (u.type === 'knight') {
    // Shield.
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 8);
    ctx.lineTo(cx + 10, cy - 8);
    ctx.lineTo(cx + 8, cy + 8);
    ctx.lineTo(cx, cy + 14);
    ctx.lineTo(cx - 8, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
  } else if (u.type === 'archer') {
    // Bow arc + string.
    ctx.beginPath();
    ctx.arc(cx - 4, cy, 13, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 13);
    ctx.lineTo(cx - 4, cy + 13);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 4);
    ctx.lineTo(cx + 14, cy - 4);
    ctx.stroke();
  } else if (u.type === 'mage') {
    // Staff with a glowing orb.
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 12);
    ctx.lineTo(cx + 8, cy - 12);
    ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(cx + 9, cy - 13, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (u.type === 'cleric') {
    // Plus-sign staff.
    ctx.fillRect(cx - 2, cy - 13, 4, 26);
    ctx.fillRect(cx - 10, cy - 5, 20, 4);
  } else if (u.type === 'imp') {
    // Horned head.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 8);
    ctx.lineTo(cx - 16, cy - 18);
    ctx.lineTo(cx - 6, cy - 12);
    ctx.closePath();
    ctx.moveTo(cx + 12, cy - 8);
    ctx.lineTo(cx + 16, cy - 18);
    ctx.lineTo(cx + 6, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = u.dark;
    ctx.beginPath();
    ctx.arc(cx - 6, cy + 2, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy + 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (u.type === 'brute') {
    // Square jaw + tusks.
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 11, cy - 4, 22, 12);
    ctx.fillStyle = u.dark;
    ctx.fillRect(cx - 11, cy - 4, 22, 3);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 8);
    ctx.lineTo(cx - 8, cy + 16);
    ctx.lineTo(cx - 3, cy + 8);
    ctx.closePath();
    ctx.moveTo(cx + 8, cy + 8);
    ctx.lineTo(cx + 8, cy + 16);
    ctx.lineTo(cx + 3, cy + 8);
    ctx.closePath();
    ctx.fill();
  } else if (u.type === 'wisp') {
    // Floating flame with eyes.
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.quadraticCurveTo(cx + 12, cy - 2, cx, cy + 12);
    ctx.quadraticCurveTo(cx - 12, cy - 2, cx, cy - 16);
    ctx.fill();
    ctx.fillStyle = u.dark;
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 2, 2, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy - 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // HP bar.
  const w = 40;
  const pct = u.hp / u.maxHp;
  ctx.fillStyle = COLORS.hpBack;
  ctx.fillRect(cx - w / 2, y + 4, w, 6);
  ctx.fillStyle = pct > 0.5 ? COLORS.hpGood : COLORS.hpLow;
  ctx.fillRect(cx - w / 2, y + 4, w * pct, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, cx, y + 12);
  ctx.restore();
}

function drawFloats(ctx, state) {
  const now = Date.now();
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px sans-serif';
  for (const f of state.floats) {
    const age = (now - f.born) / 900;
    if (age >= 1) continue;
    const { x, y } = tileXY(f.c, f.r);
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x + TILE / 2, y + 20 - age * 26);
  }
  ctx.globalAlpha = 1;
}

// Damage preview: what this attack would do, before the player commits.
function drawPreview(ctx, state, unit) {
  if (!state.hover || state.phase !== 'player') return;
  const target = unitAt(state, state.hover.c, state.hover.r);
  if (!target || target.side === 'player') return;
  const d = manhattan(unit, target);
  if (d < unit.range[0] || d > unit.range[1]) return;
  const dmg = expectedDamage(state, unit, target);
  const chance = hitChance(state, unit, target);
  const { x, y } = tileXY(target.c, target.r);
  const text = `DMG ${dmg} · ${chance}%`;
  ctx.font = 'bold 14px sans-serif';
  const w = ctx.measureText(text).width + 16;
  let px = x + TILE / 2 - w / 2;
  let py = y - 30;
  if (py < 4) py = y + TILE + 6;
  if (px < 4) px = 4;
  if (px + w > CANVAS_W - 4) px = CANVAS_W - 4 - w;
  ctx.fillStyle = 'rgba(43, 33, 24, 0.92)';
  roundRect(ctx, px, py, w, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.textAlign = 'center';
  ctx.fillText(text, px + w / 2, py + 17);
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, 8, PANEL_W, 624, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Emberguard Tactics', x + 14, 38);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = COLORS.faint;
  const phaseText = state.phase === 'player' ? `Turn ${state.turn} — Your move`
    : state.phase === 'enemy' ? `Turn ${state.turn} — Gloom moves…`
    : state.phase === 'won' ? 'Victory!' : 'Defeat.';
  ctx.fillText(phaseText, x + 14, 60);
  const foes = living(state, 'enemy').length;
  const friends = living(state, 'player').length;
  ctx.fillText(`Emberguard ${friends} · Gloom ${foes}`, x + 14, 80);

  // Turn order: players first, then enemies; acted units dimmed.
  // Ten rows at 19px fit between the header (106) and the Selected block (330).
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Turn order', x + 14, 106);
  let y = 124;
  const order = [...living(state, 'player'), ...living(state, 'enemy')];
  for (const u of order) {
    const done = u.moved && u.acted;
    ctx.globalAlpha = done ? 0.45 : 1;
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.arc(x + 24, y - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.font = '13px sans-serif';
    ctx.fillText(`${u.name} · ${u.cls}`, x + 38, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${u.hp}/${u.maxHp} HP`, x + PANEL_W - 14, y);
    ctx.textAlign = 'left';
    y += 19;
  }
  ctx.globalAlpha = 1;

  // Selected unit detail.
  const sel = state.units.find((u) => u.id === state.selectedId);
  const detailY = 330;
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Selected', x + 14, detailY);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = COLORS.faint;
  if (sel) {
    ctx.fillText(`${sel.name} the ${sel.cls} — HP ${sel.hp}/${sel.maxHp}`, x + 14, detailY + 20);
    ctx.fillText(`ATK ${sel.atk} · Move ${sel.move} · Range ${sel.range[0]}–${sel.range[1]}`, x + 14, detailY + 40);
    ctx.fillText(sel.blurb, x + 14, detailY + 60);
    ctx.fillText(sel.moved ? 'Moved ✓' : 'Can move', x + 14, detailY + 80);
    ctx.fillText(sel.acted ? 'Acted ✓' : (sel.heal ? 'Can heal or attack' : 'Can attack'), x + 14, detailY + 100);
  } else {
    ctx.fillText('Click one of your units to select it.', x + 14, detailY + 20);
    ctx.fillText('Then click a blue tile to move,', x + 14, detailY + 40);
    ctx.fillText('or a red-outlined foe to attack.', x + 14, detailY + 60);
  }

  // Log: four lines, so the End Turn button at 556 stays clear.
  const logY = 452;
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Battle log', x + 14, logY);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = COLORS.faint;
  state.log.slice(-4).forEach((line, i) => {
    ctx.fillText(line.slice(0, 46), x + 14, logY + 20 + i * 17);
  });

  // End Turn button.
  const bx = x + 14, by = 556, bw = PANEL_W - 28, bh = 44;
  ctx.fillStyle = state.phase === 'player' ? COLORS.button : '#9a938a';
  roundRect(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.buttonInk;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.phase === 'player' ? 'End Turn  (Enter)' : 'Gloom turn…', bx + bw / 2, by + 29);
  ctx.textAlign = 'left';
  ctx.font = '12px sans-serif';
  ctx.fillStyle = COLORS.faint;
  ctx.fillText('Click a unit, then a tile. Esc cancels.', x + 14, 622);
}

function drawStrip(ctx, state) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, BOARD_X, STRIP_Y, COLS * TILE, 104, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelLine;
  ctx.stroke();
  const sel = state.units.find((u) => u.id === state.selectedId);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  if (sel) {
    ctx.fillText(`${sel.name} the ${sel.cls}`, BOARD_X + 14, STRIP_Y + 26);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = COLORS.faint;
    ctx.fillText(sel.blurb, BOARD_X + 14, STRIP_Y + 48);
    ctx.fillText(`HP ${sel.hp}/${sel.maxHp} · ATK ${sel.atk} · Move ${sel.move} · Range ${sel.range[0]}–${sel.range[1]}`, BOARD_X + 14, STRIP_Y + 70);
    ctx.fillText(sel.moved ? 'Already moved.' : 'Blue tiles: where it can walk.', BOARD_X + 14, STRIP_Y + 90);
  } else {
    ctx.fillText('Emberguard Tactics — drive the gloom off the field.', BOARD_X + 14, STRIP_Y + 26);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = COLORS.faint;
    ctx.fillText('Forest shelters (+1 defence). Lanterns heal (+2 HP at turn end).', BOARD_X + 14, STRIP_Y + 48);
    ctx.fillText('Archers cannot shoot adjacent foes. Knights strike back when hit.', BOARD_X + 14, STRIP_Y + 70);
    ctx.fillText('Win by defeating all six gloom. The map ends after 30 turns.', BOARD_X + 14, STRIP_Y + 90);
  }
}

function drawOverlay(ctx, state) {
  if (!state.over) return;
  ctx.fillStyle = 'rgba(20, 14, 8, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = state.over.result === 'won' ? '#ffd23f' : '#e74c3c';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.over.result === 'won' ? 'VICTORY' : 'DEFEAT', CANVAS_W / 2, 280);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText(state.over.reason, CANVAS_W / 2, 318);
  ctx.fillStyle = COLORS.button;
  roundRect(ctx, CANVAS_W / 2 - 90, 350, 180, 48, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Play again  (R)', CANVAS_W / 2, 380);
  ctx.textAlign = 'left';
}

function render(ctx, state) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) drawTile(ctx, state, c, r);
  }
  const sel = state.units.find((u) => u.id === state.selectedId);
  if (sel && state.phase === 'player') {
    // Move range first (under units), then attackable foes, then healable allies.
    if (!sel.moved) {
      ctx.fillStyle = COLORS.move;
      for (const key of moveRange(state, sel)) {
        const [c, r] = key.split(',').map(Number);
        const { x, y } = tileXY(c, r);
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      }
    }
    if (!sel.acted) {
      for (const t of attackTargets(state, sel)) {
        const { x, y } = tileXY(t.c, t.r);
        ctx.fillStyle = COLORS.attack;
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
      }
      for (const a of healTargets(state, sel)) {
        const { x, y } = tileXY(a.c, a.r);
        ctx.fillStyle = COLORS.heal;
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#2e8b57';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
      }
    }
  }
  for (const u of state.units) {
    if (u.alive) drawUnit(ctx, u, sel && u.id === sel.id);
  }
  drawFloats(ctx, state);
  if (sel) drawPreview(ctx, state, sel);
  drawStrip(ctx, state);
  drawPanel(ctx, state);
  drawOverlay(ctx, state);
}
