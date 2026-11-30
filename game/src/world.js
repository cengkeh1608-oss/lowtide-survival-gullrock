// Gullrock Isle: the world itself — terrain, gather nodes, the wreck,
// the stone-circle beacon point, and the fishing shore.
// Everything is placed from the seeded rng, so a seed always builds the same isle.

import { CFG } from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

// Distance from a point to the island centre, normalised so 1.0 is the shore.
function shoreFactor(x, y) {
  const cx = CFG.WORLD_W / 2;
  const cy = CFG.WORLD_H / 2;
  const dx = (x - cx) / (CFG.WORLD_W / 2);
  const dy = (y - cy) / (CFG.WORLD_H / 2);
  return Math.sqrt(dx * dx + dy * dy);
}

export function isBeach(x, y) {
  return shoreFactor(x, y) > 0.86;
}

export function isWater(x, y) {
  return shoreFactor(x, y) > 1.0;
}

// Scatter points inside the grass ring, keeping clear of the beacon circle,
// the wreck clearing and each other.
function scatter(rng, count, minGap, avoid) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < count * 60) {
    guard++;
    const x = range(rng, 90, CFG.WORLD_W - 90);
    const y = range(rng, 90, CFG.WORLD_H - 90);
    if (isBeach(x, y)) continue;
    if (avoid.some((a) => Math.hypot(x - a.x, y - a.y) < a.r)) continue;
    if (pts.some((p) => Math.hypot(x - p.x, y - p.y) < minGap)) continue;
    pts.push({ x, y });
  }
  return pts;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  // The beacon stone circle, north cliff — the win lives here.
  const beacon = { x: CFG.WORLD_W / 2, y: 210, radius: 90 };
  // The wreck, south beach — where Mara wakes up.
  const wreck = { x: CFG.WORLD_W / 2, y: CFG.WORLD_H - 260, radius: 120 };
  const avoid = [
    { x: beacon.x, y: beacon.y, r: 170 },
    { x: wreck.x, y: wreck.y, r: 190 },
    { x: CFG.WORLD_W / 2, y: CFG.WORLD_H / 2, r: 130 }, // the clearing
  ];

  const trees = scatter(rng, CFG.TREE_COUNT, 46, avoid).map((p, i) => ({
    id: `tree${i}`,
    kind: 'tree',
    x: p.x,
    y: p.y,
    hp: CFG.TREE_HITS,
    maxHp: CFG.TREE_HITS,
    radius: 20,
    lean: range(rng, -0.12, 0.12),
    shade: rangeInt(rng, 0, 2),
  }));
  const rocks = scatter(rng, CFG.ROCK_COUNT, 52, avoid).map((p, i) => ({
    id: `rock${i}`,
    kind: 'rock',
    x: p.x,
    y: p.y,
    hp: CFG.ROCK_HITS,
    maxHp: CFG.ROCK_HITS,
    radius: 18,
    shade: rangeInt(rng, 0, 2),
  }));
  const bushes = scatter(rng, CFG.BUSH_COUNT, 60, avoid).map((p, i) => ({
    id: `bush${i}`,
    kind: 'bush',
    x: p.x,
    y: p.y,
    hp: CFG.BUSH_HITS,
    maxHp: CFG.BUSH_HITS,
    radius: 16,
    berries: CFG.BUSH_BERRIES,
  }));

  // Fishing spots sit on the beach, just inside the waterline.
  const fishSpots = [];
  for (let i = 0; i < CFG.FISH_SPOT_COUNT; i++) {
    const angle = (i / CFG.FISH_SPOT_COUNT) * Math.PI * 2 + range(rng, -0.2, 0.2);
    const fx = CFG.WORLD_W / 2 + Math.cos(angle) * (CFG.WORLD_W / 2) * 0.94;
    const fy = CFG.WORLD_H / 2 + Math.sin(angle) * (CFG.WORLD_H / 2) * 0.94;
    fishSpots.push({
      id: `fish${i}`,
      kind: 'fish',
      x: Math.max(70, Math.min(CFG.WORLD_W - 70, fx)),
      y: Math.max(70, Math.min(CFG.WORLD_H - 70, fy)),
      left: CFG.FISH_SPOT_MAX,
      radius: 22,
    });
  }

  // A few grass tufts and shells for texture — pure decoration.
  const tufts = scatter(rng, 130, 24, []).map((p) => ({ x: p.x, y: p.y, s: range(rng, 0.6, 1.4) }));
  const shells = scatter(rng, 26, 40, []).map((p) => ({ x: p.x, y: p.y }));

  return {
    seed,
    trees,
    rocks,
    bushes,
    fishSpots,
    tufts,
    shells,
    beacon,
    wreck,
    campfires: [], // {x, y, lit, fuel}
    beaconBuilt: false,
    beaconLit: false,
    day: 1,
    time: 0, // seconds into the current day (0..DAY_LENGTH)
    rain: CFG.RAIN_DAYS.includes(1),
  };
}

// All gatherable nodes in one list, alive ones only.
export function liveNodes(world) {
  return [
    ...world.trees.filter((t) => t.hp > 0),
    ...world.rocks.filter((r) => r.hp > 0),
    ...world.bushes.filter((b) => b.hp > 0),
    ...world.fishSpots.filter((f) => f.left > 0),
  ];
}

// Reset the daily fish spots when a new day dawns.
export function refillFishSpots(world) {
  for (const f of world.fishSpots) f.left = CFG.FISH_SPOT_MAX;
}

// The nearest live node within range of a point, or null.
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of liveNodes(world)) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// True when a point stands inside any campfire's light.
export function nearCampfire(world, x, y, extra = 0) {
  for (const f of world.campfires) {
    if (!f.lit) continue;
    const r = (world.rain ? CFG.CAMPFIRE_RADIUS_RAIN : CFG.CAMPFIRE_RADIUS) + extra;
    if (Math.hypot(f.x - x, f.y - y) < r) return f;
  }
  return null;
}
