// Crafting: spend one resource to save another.
// A campfire buys light and cooked food. A torch buys portable light.
// A spear buys safety. A beacon buys the way home — but only at the stone circle.

import { CFG } from './config.js';

export function canAfford(inv, cost) {
  for (const k of Object.keys(cost)) {
    if (k === 'key' || k === 'name') continue;
    if ((inv[k] ?? 0) < cost[k]) return false;
  }
  return true;
}

function pay(inv, cost) {
  for (const k of Object.keys(cost)) {
    if (k === 'key' || k === 'name') continue;
    inv[k] -= cost[k];
  }
}

// Craft by recipe key: 'campfire' | 'torch' | 'spear' | 'beacon'.
// Returns a message for the HUD, or null when it cannot be done.
export function craft(game, kind) {
  const recipe = CFG.RECIPES[kind];
  const p = game.player;
  const w = game.world;
  if (!recipe) return null;

  if (kind === 'beacon') {
    const d = Math.hypot(w.beacon.x - p.x, w.beacon.y - p.y);
    if (d > w.beacon.radius + 30) {
      return 'The beacon must be raised at the stone circle, north cliff.';
    }
    if (w.beaconBuilt) return 'The beacon already stands. Light it at night (E).';
  }
  if (kind === 'torch' && p.hasTorch) return 'You already carry a burning torch.';
  if (kind === 'spear' && p.hasSpear) return 'You already carry a spear.';
  if (!canAfford(p.inv, recipe)) {
    const need = Object.keys(recipe)
      .filter((k) => k !== 'key' && k !== 'name')
      .map((k) => `${recipe[k]} ${k}`)
      .join(' + ');
    return `Need ${need} for a ${recipe.name}.`;
  }

  pay(p.inv, recipe);
  if (kind === 'campfire') {
    w.campfires.push({ x: p.x + Math.cos(p.face) * 44, y: p.y + Math.sin(p.face) * 44, lit: true });
    game.sfx('craft');
    return 'Campfire lit. Its light keeps the Drowners back — and cooks fish.';
  }
  if (kind === 'torch') {
    p.hasTorch = true;
    p.torchLeft = CFG.TORCH_LIFE;
    game.sfx('craft');
    return 'Torch lit. Ninety seconds of light you can carry.';
  }
  if (kind === 'spear') {
    p.hasSpear = true;
    game.sfx('craft');
    return 'Spear carved. Drowners fall in two hits now.';
  }
  if (kind === 'beacon') {
    w.beaconBuilt = true;
    game.sfx('craft');
    return 'Signal beacon raised! Light it at night (E) and the ship will see you.';
  }
  return null;
}

// Cook raw fish at a lit campfire: press C near the flames.
export function cookFish(game) {
  const p = game.player;
  const w = game.world;
  let near = null;
  for (const f of w.campfires) {
    if (f.lit && Math.hypot(f.x - p.x, f.y - p.y) < 110) near = f;
  }
  if (!near) return 'No campfire close enough to cook on.';
  if (p.inv.fish <= 0) return 'No raw fish to cook. Fish the shore (hold E).';
  p.inv.fish -= 1;
  p.inv.cooked += 1;
  game.sfx('cook');
  return 'Fish sizzles over the fire. Cooked fish fills you far more.';
}

// Light the built beacon at night: the way home.
export function lightBeacon(game) {
  const p = game.player;
  const w = game.world;
  if (!w.beaconBuilt) return null;
  const d = Math.hypot(w.beacon.x - p.x, w.beacon.y - p.y);
  if (d > w.beacon.radius + 30) return null;
  if (!game.isNight) return 'Wait for night — the ship only watches for the flame after dark.';
  if (w.beaconLit) return null;
  w.beaconLit = true;
  game.sfx('win');
  game.win('beacon');
  return 'The beacon catches! A light answers from the dark sea — rescue is coming.';
}

// The craft menu the HUD shows: recipe, cost, and whether Mara can afford it.
export function craftMenu(game) {
  const p = game.player;
  return Object.keys(CFG.RECIPES).map((kind) => {
    const r = CFG.RECIPES[kind];
    const cost = Object.keys(r)
      .filter((k) => k !== 'key' && k !== 'name')
      .map((k) => `${r[k]} ${k}`)
      .join(' + ');
    let state = canAfford(p.inv, r) ? 'ready' : 'poor';
    if (kind === 'torch' && p.hasTorch) state = 'have';
    if (kind === 'spear' && p.hasSpear) state = 'have';
    if (kind === 'beacon' && game.world.beaconBuilt) state = 'have';
    return { kind, key: r.key, name: r.name, cost, state };
  });
}
