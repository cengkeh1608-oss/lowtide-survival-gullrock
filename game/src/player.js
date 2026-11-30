// Mara, the shipwrecked cartographer: movement, the one-key gather/chop/attack,
// and eating. Everything she does costs nothing but time — time is the resource.

import { CFG } from './config.js';
import { nearestNode } from './world.js';

export function createPlayer(world) {
  return {
    x: world.wreck.x,
    y: world.wreck.y - 60,
    vx: 0,
    vy: 0,
    face: -Math.PI / 2, // facing up the isle, toward the beacon
    hp: CFG.PLAYER_MAX_HP,
    hunger: CFG.PLAYER_MAX_HUNGER,
    inv: { wood: 0, stone: 0, berry: 2, fish: 0, cooked: 0, torch: 0, spear: 0 },
    hasTorch: false,
    torchLeft: 0,
    hasSpear: false,
    swing: 0, // swing animation timer
    swingCd: 0,
    hurtFlash: 0,
    fishing: null, // {spot, t} while holding E at a fishing spot
    steps: 0,
  };
}

// Solid circles the player cannot walk through: live trees and rocks.
function blockedBy(world, x, y) {
  for (const t of world.trees) {
    if (t.hp > 0 && Math.hypot(t.x - x, t.y - y) < t.radius + CFG.PLAYER_RADIUS - 4) return true;
  }
  for (const r of world.rocks) {
    if (r.hp > 0 && Math.hypot(r.x - x, r.y - y) < r.radius + CFG.PLAYER_RADIUS - 4) return true;
  }
  return false;
}

export function updatePlayer(game, dt, input) {
  const p = game.player;
  const w = game.world;

  // Movement: WASD or arrows. Diagonal speed stays the same as straight.
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.face = Math.atan2(my, mx);
    const nx = p.x + mx * CFG.PLAYER_SPEED * dt;
    const ny = p.y + my * CFG.PLAYER_SPEED * dt;
    // Axis-separated so she slides along trunks instead of sticking.
    if (!blockedBy(w, nx, p.y)) p.x = nx;
    if (!blockedBy(w, p.x, ny)) p.y = ny;
    p.x = Math.max(40, Math.min(CFG.WORLD_W - 40, p.x));
    p.y = Math.max(40, Math.min(CFG.WORLD_H - 40, p.y));
    p.steps += dt;
  }

  if (p.swing > 0) p.swing -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (p.torchLeft > 0) {
    p.torchLeft -= dt;
    if (p.torchLeft <= 0) {
      p.hasTorch = false;
      game.message('Your torch sputters out.', 2.5);
    }
  }

  // Hunger always ticks; starving eats health.
  p.hunger = Math.max(0, p.hunger - CFG.HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - CFG.STARVE_DRAIN * dt);
  }
  // Night cold: health slips away unless light is near.
  if (game.isNight && !nearLight(game)) {
    p.hp = Math.max(0, p.hp - CFG.COLD_DRAIN * dt);
  }
}

// Light counts as: a lit campfire nearby, or a burning torch in hand.
export function nearLight(game) {
  const p = game.player;
  const w = game.world;
  if (p.hasTorch) return true;
  for (const f of w.campfires) {
    if (!f.lit) continue;
    const r = w.rain ? CFG.CAMPFIRE_RADIUS_RAIN : CFG.CAMPFIRE_RADIUS;
    if (Math.hypot(f.x - p.x, f.y - p.y) < r) return true;
  }
  return false;
}

// The one key: E (or a click) gathers the nearest node, or swings at the
// nearest wraith, in front of Mara. Returns a short label of what happened.
export function act(game) {
  const p = game.player;
  const w = game.world;
  if (p.swingCd > 0) return null;
  p.swingCd = CFG.ATTACK_COOLDOWN;
  p.swing = 0.22;

  // A wraith inside the swing arc dies faster than a tree does.
  const dmg = p.hasSpear ? CFG.SPEAR_DAMAGE : CFG.ATTACK_DAMAGE;
  const reach = p.hasSpear ? CFG.SPEAR_RANGE : CFG.ATTACK_RANGE;
  let bestW = null;
  let bestD = reach + 26;
  for (const wr of game.wraiths) {
    const d = Math.hypot(wr.x - p.x, wr.y - p.y);
    if (d > bestD) continue;
    const ang = Math.atan2(wr.y - p.y, wr.x - p.x);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CFG.ATTACK_ARC) {
      bestD = d;
      bestW = wr;
    }
  }
  if (bestW) {
    bestW.hp -= dmg;
    bestW.flash = 0.15;
    game.onHitWraith(bestW);
    return 'hit';
  }

  // Fishing needs patience: hold E at a spot instead of one swing.
  const node = nearestNode(w, p.x, p.y, CFG.GATHER_RANGE);
  if (node) {
    if (node.kind === 'fish') {
      p.fishing = { spot: node, t: 0 };
      return 'fishing';
    }
    node.hp -= 1;
    game.onGather(node);
    return node.kind;
  }
  return 'swing';
}

// Keep holding E at a fishing spot: after FISH_TIME seconds a fish is caught.
export function updateFishing(game, dt, holding) {
  const p = game.player;
  if (!p.fishing) return;
  const spot = p.fishing.spot;
  const near = Math.hypot(spot.x - p.x, spot.y - p.y) < CFG.GATHER_RANGE + 10;
  // The first frame of a fresh attempt always survives, so a tap on E still
  // starts the cast; letting go after that cancels it.
  if ((!holding && p.fishing.t > 0) || !near || spot.left <= 0) {
    p.fishing = null;
    return;
  }
  p.fishing.t += dt;
  if (p.fishing.t >= CFG.FISH_TIME) {
    spot.left -= 1;
    p.inv.fish += 1;
    game.onCatchFish();
    p.fishing = null;
  }
}

// Eat the best food in the pack: cooked fish first, then berries, then raw fish.
export function eat(game) {
  const p = game.player;
  if (p.inv.cooked > 0) {
    p.inv.cooked -= 1;
    p.hunger = Math.min(CFG.PLAYER_MAX_HUNGER, p.hunger + CFG.COOKED_FISH_HUNGER);
    game.message('Cooked fish. Warm, salty, worth the fire.', 2);
    return true;
  }
  if (p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = Math.min(CFG.PLAYER_MAX_HUNGER, p.hunger + CFG.BERRY_HUNGER);
    game.message('Berries. Tart, but they keep you going.', 2);
    return true;
  }
  if (p.inv.fish > 0) {
    p.inv.fish -= 1;
    p.hunger = Math.min(CFG.PLAYER_MAX_HUNGER, p.hunger + CFG.RAW_FISH_HUNGER);
    game.message('Raw fish. Chewy. You regret nothing. Almost.', 2);
    return true;
  }
  game.message('Nothing to eat. Gather berries or fish.', 2);
  return false;
}
