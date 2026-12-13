# Emberguard Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/isnames2/turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/isnames2/turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

A turn-based tactics game for the make.fun bounty "Make the best turn-based
tactics game". Four heroes of the Emberguard — a knight, an archer, a mage and
a cleric — hold a lantern-lit field against six gloom creatures on a 10×8 grid.

## How to play

- **Click a unit** to select it. Blue tiles are where it can walk, red
  outlines mark foes in attack range, green outlines mark allies the cleric
  can mend.
- **Click a blue tile** to move (once per turn), **click a foe** to attack
  (once per turn). Hover a foe to preview damage and hit chance before you
  commit.
- **End Turn** (or Enter) hands the field to the gloom. Knights strike back
  when hit up close; archers cannot shoot adjacent foes; the mage's ember
  bolt ignores forest cover.
- **Terrain matters**: forest shelters (+1 defence, −15% to be hit), rocks
  block movement, lanterns heal +2 HP at turn end.
- **Win** by defeating all six gloom. **Lose** if the Emberguard falls — or
  if the map runs past 30 turns and the ember dies.
- **Keyboard**: arrow keys cycle units, Esc cancels, Enter ends the turn,
  Space waits, R restarts after victory or defeat.

## Running it

No build step, no network. Open `game/index.html` in a desktop browser, or
serve the `game/` folder with any static server. `main.ts` (Node 22) copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`:

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of this game's own code,
taken in a browser (first by name is the cover).
