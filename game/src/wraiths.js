// Drowners: fog wraiths that rise with the night.
// Three states a player can read at a glance:
//   DRIFT — wandering the fog, not yet a threat.
//   CHASE — seen you, coming for you.
//   FLEE  — campfire light hurts them; they keep their distance.

import { CFG } from './config.js';
import { mulberry32, range } from './random.js';
import { nearCampfire } from './world.js';

export const WRAITH_STATE = { DRIFT: 'drift', CHASE: 'chase', FLEE: 'flee' };

export function spawnNightWraiths(game) {
  const night = game.world.day;
  const count = CFG.WRAITH_BASE_COUNT + night;
  const rng = mulberry32(CFG.SEED + night * 7919);
  const p = game.player;
  for (let i = 0; i < count; i++) {
    // Rise at the island's edge, never on top of Mara.
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      const angle = rng() * Math.PI * 2;
      x = CFG.WORLD_W / 2 + Math.cos(angle) * (CFG.WORLD_W / 2) * range(rng, 0.8, 0.97);
      y = CFG.WORLD_H / 2 + Math.sin(angle) * (CFG.WORLD_H / 2) * range(rng, 0.8, 0.97);
      tries++;
    } while (Math.hypot(x - p.x, y - p.y) < 500 && tries < 20);
    game.wraiths.push({
      x,
      y,
      hp: CFG.WRAITH_HP,
      state: WRAITH_STATE.DRIFT,
      driftAngle: rng() * Math.PI * 2,
      driftT: range(rng, 1, 3),
      attackCd: 0,
      flash: 0,
      wobble: rng() * Math.PI * 2,
      speed: Math.min(
        CFG.WRAITH_SPEED_MAX,
        CFG.WRAITH_SPEED + (night - 1) * CFG.WRAITH_SPEED_PER_NIGHT,
      ),
    });
  }
  game.message(`Night ${night}: ${count} Drowners rise from the fog.`, 3);
}

export function updateWraiths(game, dt) {
  const p = game.player;
  const w = game.world;
  for (const wr of game.wraiths) {
    if (wr.flash > 0) wr.flash -= dt;
    if (wr.attackCd > 0) wr.attackCd -= dt;
    wr.wobble += dt * 3;

    const dPlayer = Math.hypot(p.x - wr.x, p.y - wr.y);
    const fire = nearCampfire(w, wr.x, wr.y, 0);
    const fireDist = fire ? Math.hypot(fire.x - wr.x, fire.y - wr.y) : Infinity;
    const fireR = w.rain ? CFG.CAMPFIRE_RADIUS_RAIN : CFG.CAMPFIRE_RADIUS;

    // Light decides the state: firelight pushes them back, darkness lets them hunt.
    if (fire && fireDist < fireR + 40) {
      wr.state = WRAITH_STATE.FLEE;
    } else if (dPlayer < CFG.WRAITH_CHASE_RANGE) {
      wr.state = WRAITH_STATE.CHASE;
    } else if (wr.state === WRAITH_STATE.CHASE && dPlayer > CFG.WRAITH_CHASE_RANGE + 120) {
      wr.state = WRAITH_STATE.DRIFT;
    }

    let mx = 0;
    let my = 0;
    if (wr.state === WRAITH_STATE.CHASE) {
      mx = (p.x - wr.x) / (dPlayer || 1);
      my = (p.y - wr.y) / (dPlayer || 1);
    } else if (wr.state === WRAITH_STATE.FLEE && fire) {
      mx = (wr.x - fire.x) / (fireDist || 1);
      my = (wr.y - fire.y) / (fireDist || 1);
    } else {
      wr.driftT -= dt;
      if (wr.driftT <= 0) {
        wr.driftAngle = Math.random() * Math.PI * 2;
        wr.driftT = 2 + Math.random() * 2;
      }
      mx = Math.cos(wr.driftAngle);
      my = Math.sin(wr.driftAngle);
    }

    const speed = wr.state === WRAITH_STATE.CHASE ? wr.speed : wr.speed * 0.45;
    wr.x += mx * speed * dt;
    wr.y += my * speed * dt;
    wr.x = Math.max(30, Math.min(CFG.WORLD_W - 30, wr.x));
    wr.y = Math.max(30, Math.min(CFG.WORLD_H - 30, wr.y));

    // Touch damage, with a cooldown so one wraith cannot melt Mara in a second.
    if (dPlayer < CFG.PLAYER_RADIUS + 18 && wr.attackCd <= 0) {
      wr.attackCd = CFG.WRAITH_ATTACK_COOLDOWN;
      game.onPlayerHurt(CFG.WRAITH_TOUCH_DAMAGE, 'A Drowner claws you.');
    }
  }
  // The dead dissolve into fog.
  game.wraiths = game.wraiths.filter((wr) => wr.hp > 0);
}

// Dawn burns the night away: every wraith left at sunrise dissolves.
export function burnWraithsAtDawn(game) {
  const n = game.wraiths.length;
  if (n > 0) {
    game.wraiths = [];
    game.message(`Dawn burns the fog away. ${n} Drowner${n > 1 ? 's' : ''} gone.`, 3);
  }
}
