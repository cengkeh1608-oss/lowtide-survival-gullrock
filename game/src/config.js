// LOWTIDE — 7 Days on Gullrock: every tuning number in one place.
// The whole game is balanced from these constants; nothing magic lives elsewhere.

export const CFG = {
  // World
  WORLD_W: 2400,
  WORLD_H: 1600,
  VIEW_W: 1280,
  VIEW_H: 720,
  SEED: 20261201,

  // Clock: one full day is 120 seconds — 75 of daylight, 45 of night.
  DAY_LENGTH: 120,
  DAYLIGHT: 75,
  DAYS_TO_SURVIVE: 7,

  // Player
  PLAYER_SPEED: 175,
  PLAYER_RADIUS: 16,
  PLAYER_MAX_HP: 100,
  PLAYER_MAX_HUNGER: 100,
  HUNGER_DRAIN: 0.42, // per second — a full belly lasts ~4 minutes
  STARVE_DRAIN: 2, // hp per second while hunger is 0
  COLD_DRAIN: 1, // hp per second at night with no light nearby
  ATTACK_RANGE: 40,
  ATTACK_ARC: 1.9, // radians of swing in front of the player
  ATTACK_COOLDOWN: 0.35,
  ATTACK_DAMAGE: 1,
  GATHER_RANGE: 64,
  FISH_TIME: 2, // seconds holding E at a fishing spot

  // Food
  BERRY_HUNGER: 22,
  RAW_FISH_HUNGER: 12,
  COOKED_FISH_HUNGER: 45,

  // Gathering yields
  TREE_HITS: 3,
  TREE_WOOD: 2,
  ROCK_HITS: 3,
  ROCK_STONE: 2,
  BUSH_HITS: 1,
  BUSH_BERRIES: 3,
  FISH_SPOT_MAX: 3, // fish per spot per day

  // Crafting recipes: spend one resource to save another.
  RECIPES: {
    campfire: { wood: 5, stone: 3, key: '1', name: 'Campfire' },
    torch: { wood: 2, key: '2', name: 'Torch' },
    spear: { wood: 3, stone: 2, key: '3', name: 'Spear' },
    beacon: { wood: 10, stone: 5, key: '4', name: 'Signal Beacon' },
  },
  CAMPFIRE_RADIUS: 220,
  CAMPFIRE_RADIUS_RAIN: 165,
  TORCH_RADIUS: 140,
  TORCH_LIFE: 90, // seconds before a torch burns out
  SPEAR_DAMAGE: 2,
  SPEAR_RANGE: 52,

  // Drowners (fog wraiths): the night threat.
  WRAITH_BASE_COUNT: 2, // +1 per night: night 1 spawns 3, night 7 spawns 9
  WRAITH_SPEED: 105,
  WRAITH_SPEED_PER_NIGHT: 6,
  WRAITH_SPEED_MAX: 150,
  WRAITH_HP: 3,
  WRAITH_TOUCH_DAMAGE: 12,
  WRAITH_ATTACK_COOLDOWN: 1,
  WRAITH_CHASE_RANGE: 260,
  WRAITH_LIGHT_FLEE: 200, // a wraith will not enter this radius of a campfire

  // Weather: rain on days 2 and 5 — firelight shrinks, the world gets moodier.
  RAIN_DAYS: [2, 5],

  // World population (seeded, so every run of the same seed is the same isle)
  TREE_COUNT: 72,
  ROCK_COUNT: 30,
  BUSH_COUNT: 24,
  FISH_SPOT_COUNT: 8,
};
