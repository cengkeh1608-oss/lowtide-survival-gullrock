// Seeded randomness (mulberry32) so the isle is the same every run of a seed,
// and screenshot staging can rebuild the exact same world.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a number in [min, max) from a rng function.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Roll an integer in [min, max] from a rng function.
export function rangeInt(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

// Pick one item from an array with a rng function.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A tiny deterministic hash of a string, for per-entity wobble seeds.
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
