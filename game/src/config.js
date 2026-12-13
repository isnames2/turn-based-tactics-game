// Emberguard Tactics — config: board, terrain, unit types and the opening map.
// Every number here is a design choice, not a placeholder: ranges, damage and
// hit chances were tuned so a careless advance loses a unit and a careful one wins.
// Classic scripts: these names are globals shared by the other game files.

const TILE = 64;
const COLS = 10;
const ROWS = 8;
const BOARD_X = 8;
const BOARD_Y = 8;

// Terrain kinds. Forest gives +1 defence to the unit standing on it; rock blocks
// movement and line of fire; a lantern heals +2 HP to a friendly unit standing
// on it at the end of that side's turn.
const TERRAIN = {
  PLAIN: 'plain',
  FOREST: 'forest',
  ROCK: 'rock',
  LANTERN: 'lantern',
};

// Unit types. `range` is [min, max] in tiles; `heal` marks a healer whose
// action restores an adjacent ally instead of attacking; `counter` lets a
// unit strike back when hit in melee; `ignoresCover` lets the mage shoot
// through the forest defence bonus.
const UNIT_TYPES = {
  knight: {
    name: 'Bram', cls: 'Knight', side: 'player',
    hp: 14, atk: 4, move: 3, range: [1, 1],
    counter: true, color: '#2e6fb0', dark: '#1d4a7a',
    blurb: 'Shield wall. Strikes back when hit up close.',
  },
  archer: {
    name: 'Lyra', cls: 'Archer', side: 'player',
    hp: 9, atk: 3, move: 2, range: [2, 3],
    color: '#2e8b57', dark: '#1d5c39',
    blurb: 'Longbow. Deadly at range, helpless up close.',
  },
  mage: {
    name: 'Fen', cls: 'Mage', side: 'player',
    hp: 8, atk: 5, move: 2, range: [1, 2],
    ignoresCover: true, color: '#7b4fd0', dark: '#54349a',
    blurb: 'Ember bolt. Pierces forest cover.',
  },
  cleric: {
    name: 'Wren', cls: 'Cleric', side: 'player',
    hp: 10, atk: 2, move: 3, range: [1, 2],
    heal: 4, color: '#c98a2e', dark: '#8f5f1a',
    blurb: 'Mends an adjacent ally for 4 HP.',
  },
  imp: {
    name: 'Cinder Imp', cls: 'Imp', side: 'enemy',
    hp: 6, atk: 2, move: 3, range: [1, 1],
    color: '#c0392b', dark: '#7e2318',
    blurb: 'Quick, weak, and everywhere.',
  },
  brute: {
    name: 'Gloom Brute', cls: 'Brute', side: 'enemy',
    hp: 13, atk: 3, move: 2, range: [1, 1],
    color: '#8e44ad', dark: '#5e2a73',
    blurb: 'Slow, heavy, and hard to move.',
  },
  wisp: {
    name: 'Hollow Wisp', cls: 'Wisp', side: 'enemy',
    hp: 5, atk: 2, move: 4, range: [1, 2],
    color: '#e67e22', dark: '#9c5510',
    blurb: 'Drifts far and stings from two tiles away.',
  },
};

// The opening map, one row per string. '.' plain, 'F' forest, 'R' rock,
// 'L' lantern. Player units start on the left, enemies on the right.
const MAP_ROWS = [
  '..........',
  '..F....F..',
  '....R.....',
  '..........',
  '...R......',
  '..F....F..',
  '......R...',
  '....L.....',
];

// Opening deployment: [type, col, row].
const PLAYER_DEPLOY = [
  ['knight', 0, 3],
  ['archer', 0, 1],
  ['mage', 0, 5],
  ['cleric', 1, 3],
];
const ENEMY_DEPLOY = [
  ['imp', 9, 1],
  ['imp', 9, 6],
  ['imp', 8, 3],
  ['brute', 9, 2],
  ['brute', 9, 5],
  ['wisp', 8, 4],
];

const BASE_HIT = 95; // percent, before cover
const FOREST_HIT_PENALTY = 15; // percent off the attacker's chance
const FOREST_DEFENCE = 1; // damage soaked by a unit on forest
const LANTERN_HEAL = 2;
const MAX_TURNS = 30; // the map ends: stall past this and the ember dies
