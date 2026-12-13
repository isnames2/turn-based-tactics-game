// Emberguard Tactics — engine: game state, movement and attack ranges,
// combat resolution, the enemy AI and the turn flow. No drawing here.
// Classic script: reads the globals from config.js.

let nextId = 1;

function terrainAt(map, c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
  return map[r][c];
}

function parseMap() {
  return MAP_ROWS.map((row) =>
    [...row].map((ch) =>
      ch === 'F' ? TERRAIN.FOREST
      : ch === 'R' ? TERRAIN.ROCK
      : ch === 'L' ? TERRAIN.LANTERN
      : TERRAIN.PLAIN,
    ),
  );
}

function makeUnit(type, c, r) {
  const t = UNIT_TYPES[type];
  return {
    id: nextId++, type, name: t.name, cls: t.cls, side: t.side,
    hp: t.hp, maxHp: t.hp, atk: t.atk, move: t.move,
    range: t.range, color: t.color, dark: t.dark, blurb: t.blurb,
    counter: !!t.counter, heal: t.heal || 0, ignoresCover: !!t.ignoresCover,
    c, r, moved: false, acted: false, alive: true,
  };
}

function newGame() {
  nextId = 1;
  const units = [
    ...PLAYER_DEPLOY.map(([t, c, r]) => makeUnit(t, c, r)),
    ...ENEMY_DEPLOY.map(([t, c, r]) => makeUnit(t, c, r)),
  ];
  return {
    map: parseMap(),
    units,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    turn: 1,
    selectedId: null,
    hover: null, // {c, r} tile under the mouse
    log: ['The ember lantern burns low. Drive the gloom back!'],
    floats: [], // {c, r, text, color, born}
    aiQueue: [],
    aiTimer: 0,
    over: null, // {result, reason}
  };
}

function unitAt(state, c, r) {
  return state.units.find((u) => u.alive && u.c === c && u.r === r) || null;
}

function living(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

function manhattan(a, b) {
  return Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
}

// Breadth-first reachable tiles for `unit`, avoiding rocks and other units.
// The unit's own tile is excluded from the result.
function moveRange(state, unit) {
  const seen = new Map();
  const key = (c, r) => `${c},${r}`;
  const queue = [{ c: unit.c, r: unit.r, d: 0 }];
  seen.set(key(unit.c, unit.r), 0);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.d >= unit.move) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = cur.c + dc, nr = cur.r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      if (terrainAt(state.map, nc, nr) === TERRAIN.ROCK) continue;
      if (unitAt(state, nc, nr)) continue;
      const k = key(nc, nr);
      if (seen.has(k)) continue;
      seen.set(k, cur.d + 1);
      queue.push({ c: nc, r: nr, d: cur.d + 1 });
    }
  }
  seen.delete(key(unit.c, unit.r));
  return new Set(seen.keys());
}

// Tiles the unit could attack from its current tile (enemy-occupied tiles
// only, within [min, max] range). Archers cannot hit adjacent tiles.
function attackTargets(state, unit) {
  const out = [];
  for (const e of living(state, unit.side === 'player' ? 'enemy' : 'player')) {
    const d = manhattan(unit, e);
    if (d >= unit.range[0] && d <= unit.range[1]) out.push(e);
  }
  return out;
}

// Tiles an ally could be healed on: adjacent living allies, for the cleric.
function healTargets(state, unit) {
  if (!unit.heal) return [];
  return living(state, 'player').filter(
    (a) => a.id !== unit.id && a.hp < a.maxHp && manhattan(unit, a) === 1,
  );
}

function hitChance(state, attacker, target) {
  let chance = BASE_HIT;
  if (!attacker.ignoresCover && terrainAt(state.map, target.c, target.r) === TERRAIN.FOREST) {
    chance -= FOREST_HIT_PENALTY;
  }
  return chance;
}

function expectedDamage(state, attacker, target) {
  let dmg = attacker.atk;
  if (terrainAt(state.map, target.c, target.r) === TERRAIN.FOREST) {
    dmg = Math.max(1, dmg - FOREST_DEFENCE);
  }
  return dmg;
}

// Resolve one attack. `rng` is a function returning [0, 1); the game passes
// Math.random in play and a fixed value in staged screenshots.
function resolveAttack(state, attacker, target, rng) {
  const chance = hitChance(state, attacker, target);
  const roll = Math.floor(rng() * 100) + 1;
  const hit = roll <= chance;
  if (!hit) {
    addFloat(state, target.c, target.r, 'MISS', '#e8e8e8');
    state.log.push(`${attacker.name} missed ${target.name} (${chance}% shot).`);
    return { hit: false, damage: 0 };
  }
  const dmg = expectedDamage(state, attacker, target);
  target.hp = Math.max(0, target.hp - dmg);
  addFloat(state, target.c, target.r, `-${dmg}`, '#ffd23f');
  state.log.push(`${attacker.name} hit ${target.name} for ${dmg} damage.`);
  if (target.hp <= 0) {
    target.alive = false;
    state.log.push(`${target.name} falls.`);
  } else if (target.counter && manhattan(attacker, target) === 1) {
    counterAttack(state, target, attacker);
  }
  return { hit: true, damage: dmg };
}

function counterAttack(state, defender, attacker) {
  const dmg = Math.max(1, defender.atk - 1);
  attacker.hp = Math.max(0, attacker.hp - dmg);
  addFloat(state, attacker.c, attacker.r, `-${dmg} counter`, '#ff9f43');
  state.log.push(`${defender.name} counters for ${dmg} damage.`);
  if (attacker.hp <= 0) {
    attacker.alive = false;
    state.log.push(`${attacker.name} falls to the counter.`);
  }
}

function resolveHeal(state, cleric, ally) {
  const amount = Math.min(cleric.heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  addFloat(state, ally.c, ally.r, `+${amount}`, '#7CFC98');
  state.log.push(`${cleric.name} mends ${ally.name} for ${amount} HP.`);
}

function addFloat(state, c, r, text, color) {
  state.floats.push({ c, r, text, color, born: Date.now() });
  if (state.floats.length > 12) state.floats.shift();
}

function logLine(state, msg) {
  state.log.push(msg);
  if (state.log.length > 6) state.log.shift();
}

// End the player phase: heal lantern tiles, reset flags, hand over to the AI.
function endPlayerTurn(state) {
  for (const u of living(state, 'player')) {
    if (terrainAt(state.map, u.c, u.r) === TERRAIN.LANTERN && u.hp < u.maxHp) {
      const amount = Math.min(LANTERN_HEAL, u.maxHp - u.hp);
      u.hp += amount;
      state.log.push(`The lantern warms ${u.name} (+${amount} HP).`);
    }
  }
  for (const u of state.units) { u.moved = false; u.acted = false; }
  state.selectedId = null;
  state.phase = 'enemy';
  state.aiQueue = living(state, 'enemy').map((u) => u.id);
  state.aiTimer = 0;
  state.turn += 1;
  checkEnd(state);
  if (state.phase === 'enemy' && state.turn > MAX_TURNS) {
    state.over = { result: 'lost', reason: `The ember died on turn ${MAX_TURNS}. The gloom keeps the field.` };
    state.phase = 'lost';
  }
}

function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  if (living(state, 'enemy').length === 0) {
    state.phase = 'won';
    state.over = { result: 'won', reason: `All gloom driven off on turn ${state.turn}. The lantern burns bright.` };
  } else if (living(state, 'player').length === 0) {
    state.phase = 'lost';
    state.over = { result: 'lost', reason: 'The Emberguard has fallen. The gloom keeps the field.' };
  }
}

// One enemy acts: walk toward the nearest player unit, then attack if able.
// Returns true when the enemy phase is fully done (phase back to 'player').
function stepEnemyAI(state, rng) {
  if (state.phase !== 'enemy') return true;
  const id = state.aiQueue.shift();
  if (id === undefined) {
    for (const u of state.units) { u.moved = false; u.acted = false; }
    state.phase = 'player';
    state.selectedId = null;
    logLine(state, `Turn ${state.turn} — your move, Emberguard.`);
    checkEnd(state);
    return true;
  }
  const enemy = state.units.find((u) => u.id === id);
  if (!enemy || !enemy.alive) return stepEnemyAI(state, rng);
  const foes = living(state, 'player');
  if (foes.length === 0) { checkEnd(state); return true; }
  // Nearest foe, ties broken by lowest id so the AI is deterministic.
  const target = foes.slice().sort((a, b) =>
    manhattan(enemy, a) - manhattan(enemy, b) || a.id - b.id)[0];
  // Walk: greedily step toward the target up to `move` tiles.
  let steps = enemy.move;
  while (steps > 0 && manhattan(enemy, target) > enemy.range[0]) {
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dc, dr]) => ({ c: enemy.c + dc, r: enemy.r + dr }))
      .filter((t) => t.c >= 0 && t.r >= 0 && t.c < COLS && t.r < ROWS)
      .filter((t) => terrainAt(state.map, t.c, t.r) !== TERRAIN.ROCK)
      .filter((t) => !unitAt(state, t.c, t.r))
      .filter((t) => manhattan(t, target) < manhattan(enemy, target));
    if (options.length === 0) break;
    options.sort((a, b) => manhattan(a, target) - manhattan(b, target));
    enemy.c = options[0].c;
    enemy.r = options[0].r;
    steps--;
  }
  // Attack if a foe is in range now.
  const inRange = attackTargets(state, enemy);
  if (inRange.length > 0) {
    const victim = inRange.slice().sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
    resolveAttack(state, enemy, victim, rng);
  }
  checkEnd(state);
  return false;
}
