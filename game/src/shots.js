// Screenshot staging: ?shot=day|night|craft|dawn sets the game up in a
// deterministic, photogenic state so the screenshots are real renders of the
// game's own code, taken at moments a player actually reaches.
//   day   — midday, Mara chopping a tree, campfire already lit nearby.
//   night — deep night, three Drowners closing in, torch in hand.
//   craft — dusk, inventory full, beacon half-built at the stone circle.
//   dawn  — sunrise after night 3, campfire still burning, wraiths dissolving.
// The staging only runs when the URL carries ?shot=; normal play is untouched.

import { CFG } from './config.js';
import { spawnNightWraiths } from './wraiths.js';
import { craft } from './crafting.js';

export function stageShot(game, shot) {
  const p = game.player;
  const w = game.world;
  const cx = CFG.WORLD_W / 2;

  if (shot === 'day') {
    w.day = 2;
    w.time = 30; // midday
    w.rain = false;
    p.x = cx - 40;
    p.y = 900;
    p.face = Math.PI / 4;
    p.inv.wood = 6;
    p.inv.stone = 4;
    p.inv.berry = 3;
    p.inv.fish = 1;
    // A campfire already burning beside her, and a tree half-chopped.
    w.campfires.push({ x: p.x + 90, y: p.y - 40, lit: true });
    const tree = w.trees.find((t) => t.hp > 0 && Math.hypot(t.x - p.x, t.y - p.y) < 400);
    if (tree) tree.hp = 1;
    game.message('Day 2 — the isle provides, if you work for it.', 0);
    return true;
  }

  if (shot === 'night') {
    w.day = 3;
    w.time = 95; // deep night
    w.rain = false;
    p.x = cx;
    p.y = 900;
    p.face = -Math.PI / 2;
    p.hasTorch = true;
    p.torchLeft = 60;
    p.inv.wood = 8;
    p.inv.stone = 5;
    p.inv.berry = 2;
    p.inv.fish = 2;
    p.hp = 72;
    p.hunger = 58;
    w.campfires.push({ x: p.x - 140, y: p.y + 60, lit: true });
    spawnNightWraiths(game);
    // The staging already spawned this night's wraiths: mark the transition
    // done so the game loop does not spawn a second wave at the same nightfall.
    game.isNight = true;
    game.wasNight = true;
    // Pull the wraiths into a ring around Mara so the threat reads at a glance.
    game.wraiths.forEach((wr, i) => {
      const ang = (i / game.wraiths.length) * Math.PI * 2 + 0.4;
      const d = 230 + (i % 3) * 50;
      wr.x = p.x + Math.cos(ang) * d;
      wr.y = p.y + Math.sin(ang) * d;
      wr.state = 'chase';
    });
    game.message('Night 3 — they rise from the fog.', 3);
    return true;
  }

  if (shot === 'craft') {
    w.day = 4;
    w.time = 68; // dusk, the light going gold
    w.rain = false;
    p.x = w.beacon.x;
    p.y = w.beacon.y + 60; // inside the stone circle (radius 90 + 30)
    p.face = -Math.PI / 2;
    p.inv.wood = 14;
    p.inv.stone = 8;
    p.inv.berry = 5;
    p.inv.fish = 3;
    p.inv.cooked = 2;
    p.hasSpear = true;
    w.campfires.push({ x: p.x - 120, y: p.y + 40, lit: true });
    craft(game, 'beacon');
    game.message('The beacon stands. One more night, then light it.', 0);
    return true;
  }

  if (shot === 'dawn') {
    w.day = 4;
    w.time = 3; // just past dawn — a new day begins at time 0, night ends at 120
    w.rain = false;
    game.isNight = false;
    game.wasNight = false;
    p.x = cx - 100;
    p.y = 1000;
    p.face = Math.PI / 3;
    p.inv.wood = 11;
    p.inv.stone = 6;
    p.inv.berry = 4;
    p.inv.cooked = 1;
    w.campfires.push({ x: p.x + 110, y: p.y - 30, lit: true });
    game.message('Dawn of day 4 — the fog burns away.', 0);
    return true;
  }

  return false;
}
