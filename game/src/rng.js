// Seeded randomness: one small generator so a lake can be replayed exactly
// (the photo mode stages its scenes from a fixed seed).

export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    range(lo, hi) {
      return lo + next() * (hi - lo);
    },
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
    // A bell-ish spread around 0.5, handy for fish weights.
    bell() {
      return (next() + next() + next()) / 3;
    },
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Smoothstep easing used all over the lake: casts, leaps, panel slides.
export function ease(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}
