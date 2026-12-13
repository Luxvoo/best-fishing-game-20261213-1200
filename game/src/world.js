// The lake itself: geometry, fishing zones, the evening's light, and the
// small ambient life (ripples, splashes, fireflies) that makes water feel wet.

import { clamp, lerp } from "./rng.js";

export const VIEW = { w: 1280, h: 800 };
export const SURFACE_Y = 428; // where air becomes water
export const DOCK = { x: 96, deckY: 442, endX: 330, anglerX: 262 };

// Three places a cast can land; each holds different fish.
export const ZONES = [
  { id: 0, name: "Reed Shallows", from: 340, to: 600, bedY: 640 },
  { id: 1, name: "The Drop-Off", from: 600, to: 920, bedY: 742 },
  { id: 2, name: "The Deep Hole", from: 920, to: 1240, bedY: 778 },
];

export function zoneAt(x) {
  for (const z of ZONES) if (x >= z.from && x < z.to) return z;
  return x < ZONES[0].from ? ZONES[0] : ZONES[ZONES.length - 1];
}

// Lake bed height under a point: shelves down through the zones.
export function bedYAt(x) {
  if (x < 600) return lerp(596, 664, clamp((x - 300) / 300, 0, 1));
  if (x < 920) return lerp(664, 752, (x - 600) / 320);
  return lerp(752, 786, clamp((x - 920) / 320, 0, 1));
}

// Convert a depth fraction (0 surface, 1 bed) at x into a y coordinate.
export function depthY(x, frac) {
  return SURFACE_Y + (bedYAt(x) - SURFACE_Y) * clamp(frac, 0, 1);
}

export function depthFracAt(x, y) {
  return clamp((y - SURFACE_Y) / (bedYAt(x) - SURFACE_Y), 0, 1);
}

// --- The evening -----------------------------------------------------------
// One day runs DAY_SECONDS of play, t = 0 late afternoon .. 1 full night.
export const DAY_SECONDS = 210;

const SKY_STOPS = [
  { t: 0.0, top: "#7fb2d9", mid: "#cfe3ee", low: "#f6e3bb", sun: "#fff3c4", water: "#3d7ea6", deep: "#173d57" },
  { t: 0.38, top: "#6d8fc4", mid: "#e8b98a", low: "#ffb877", sun: "#ffd98a", water: "#3a6f96", deep: "#14344e" },
  { t: 0.62, top: "#4a4a86", mid: "#c96a7a", low: "#ff9a5c", sun: "#ffab5e", water: "#2f5a80", deep: "#102a42" },
  { t: 0.82, top: "#232a52", mid: "#5a4a7a", low: "#c96a6a", sun: "#ff8a5e", water: "#24486c", deep: "#0c2136" },
  { t: 1.0, top: "#0d1530", mid: "#1d2a4e", low: "#33456e", sun: "#e8eef8", water: "#1a3856", deep: "#081728" },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(lerp(v, cb[i], t)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Palette for a moment of the evening, interpolated between the stops.
export function skyAt(t) {
  const x = clamp(t, 0, 1);
  let i = 0;
  while (i < SKY_STOPS.length - 2 && x > SKY_STOPS[i + 1].t) i++;
  const a = SKY_STOPS[i];
  const b = SKY_STOPS[i + 1];
  const f = clamp((x - a.t) / (b.t - a.t), 0, 1);
  const out = {};
  for (const key of ["top", "mid", "low", "sun", "water", "deep"]) out[key] = mixHex(a[key], b[key], f);
  // The sun sinks to the ridge by t=0.8; the moon takes over after.
  out.sunX = lerp(980, 1080, x);
  out.sunY = lerp(150, SURFACE_Y - 6, Math.min(1, x / 0.8) ** 1.4);
  out.sunAlpha = clamp(1 - (x - 0.78) / 0.1, 0, 1);
  out.moonAlpha = clamp((x - 0.72) / 0.18, 0, 1);
  out.stars = clamp((x - 0.66) / 0.24, 0, 1);
  out.lantern = clamp((x - 0.5) / 0.2, 0, 1);
  return out;
}

export function dayLabel(t) {
  if (t < 0.3) return "Late afternoon";
  if (t < 0.55) return "Golden hour";
  if (t < 0.75) return "Sunset";
  if (t < 0.92) return "Dusk";
  return "Nightfall";
}

// --- Ambient particles -----------------------------------------------------

export class Ambience {
  constructor(rng) {
    this.rng = rng;
    this.ripples = [];
    this.splashes = [];
    this.bubbles = [];
    this.fireflies = [];
    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({ x: rng.range(0, VIEW.w), y: rng.range(8, 330), r: rng.range(0.6, 1.9), tw: rng.range(0, 6.28) });
    }
    for (let i = 0; i < 26; i++) {
      this.fireflies.push({
        x: rng.range(60, 1240),
        y: rng.range(300, 500),
        phase: rng.range(0, 6.28),
        drift: rng.range(0.4, 1.1),
      });
    }
    this.ambientRippleTimer = 0;
  }

  ripple(x, strength = 1) {
    this.ripples.push({ x, r: 4, strength, age: 0 });
  }

  splash(x, count = 16, power = 1) {
    for (let i = 0; i < count; i++) {
      this.splashes.push({
        x: x + this.rng.range(-6, 6),
        y: SURFACE_Y,
        vx: this.rng.range(-70, 70) * power,
        vy: this.rng.range(-260, -90) * power,
        r: this.rng.range(1.2, 3.2),
        age: 0,
      });
    }
    this.ripple(x, 1.4 * power);
  }

  bubble(x, y) {
    this.bubbles.push({ x, y, r: this.rng.range(1, 2.6), wob: this.rng.range(0, 6.28), age: 0 });
  }

  update(dt, time) {
    this.ambientRippleTimer -= dt;
    if (this.ambientRippleTimer <= 0) {
      this.ambientRippleTimer = this.rng.range(0.5, 1.6);
      this.ripple(this.rng.range(360, 1230), this.rng.range(0.35, 0.8));
    }
    for (const r of this.ripples) {
      r.age += dt;
      r.r += dt * 46 * r.strength;
    }
    this.ripples = this.ripples.filter((r) => r.age < 1.6);
    for (const s of this.splashes) {
      s.age += dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.splashes = this.splashes.filter((s) => s.y < SURFACE_Y + 4 && s.age < 1.2);
    for (const b of this.bubbles) {
      b.age += dt;
      b.y -= dt * 34;
      b.x += Math.sin(time * 3 + b.wob) * dt * 9;
    }
    this.bubbles = this.bubbles.filter((b) => b.y > SURFACE_Y + 6);
    for (const f of this.fireflies) {
      f.x += Math.sin(time * f.drift + f.phase) * dt * 14;
      f.y += Math.cos(time * f.drift * 0.8 + f.phase * 1.7) * dt * 8;
    }
  }
}
