// rng.js — deterministic seeded randomness for Emberfall Derby.
// Every random choice in the simulation flows through one of these streams so a
// match seed always replays the same match, byte for byte.

export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function nextFloat() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  function nextRange(low, high) {
    return low + nextFloat() * (high - low);
  }
  function nextInt(low, highInclusive) {
    return low + Math.floor(nextFloat() * (highInclusive - low + 1));
  }
  function pick(list) {
    return list[Math.floor(nextFloat() * list.length)];
  }
  function chance(probability) {
    return nextFloat() < probability;
  }
  function gaussian(mean, deviation) {
    let u = 0;
    let v = 0;
    while (u === 0) u = nextFloat();
    while (v === 0) v = nextFloat();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    return mean + z * deviation;
  }
  return { nextFloat, nextRange, nextInt, pick, chance, gaussian };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
