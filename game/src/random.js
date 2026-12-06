// A tiny seeded random generator (mulberry32) so screenshot shots and
// replays can be reproduced from one seed number.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from the clock, for real play. */
export function randomSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}
