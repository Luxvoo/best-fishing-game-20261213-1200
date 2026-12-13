// Fish that live in the lake: how they are stocked, how they cruise their
// zone, and how one decides the bait is worth a bite. The hooked fight
// itself lives in fight.js; this file ends at the strike.

import { SPECIES, activityAt } from "./species.js";
import { ZONES, depthY, depthFracAt, zoneAt } from "./world.js";
import { clamp, lerp } from "./rng.js";

let nextFishId = 1;

export class Fish {
  constructor(species, rng) {
    this.id = nextFishId++;
    this.species = species;
    this.rng = rng;
    // Size first: length and weight roll together so big fish look big.
    const sizeRoll = rng.bell();
    this.lengthCm = Math.round(lerp(species.lengthCm[0], species.lengthCm[1], sizeRoll));
    this.weightKg = +(lerp(species.weightKg[0], species.weightKg[1], sizeRoll ** 1.25)).toFixed(2);
    this.pixels = lerp(46, 128, clamp((this.lengthCm - 12) / 95, 0, 1));
    const zone = ZONES[species.zones[0]];
    this.x = rng.range(zone.from + 40, zone.to - 40);
    this.depthFrac = rng.range(species.depth[0], species.depth[1]);
    this.y = depthY(this.x, this.depthFrac);
    this.dir = rng.chance(0.5) ? 1 : -1;
    this.speed = rng.range(16, 34) * (species.body === "pike" ? 0.55 : 1);
    this.tailPhase = rng.range(0, 6.28);
    this.state = "cruise"; // cruise | approach | inspect | nibble | strike | flee
    this.stateTime = 0;
    this.targetX = this.x;
    this.targetY = this.y;
    this.wanderTimer = rng.range(1, 4);
    this.nibblesLeft = 0;
    this.hooked = false;
  }

  get zone() {
    return zoneAt(this.x);
  }

  valueCoins(creelBonus) {
    return Math.max(1, Math.round(this.weightKg * this.species.coinsPerKg * creelBonus));
  }

  // Interest in a baited hook: species taste, zone match, depth match and
  // how hungrily this species feeds at this hour.
  interestIn(lure, baitId, dayT, allure) {
    const s = this.species;
    if (s.id === "boot") return 0.05;
    const taste = s.bait[baitId] ?? 0.1;
    const zoneMatch = s.zones.includes(lure.zone.id) ? 1 : 0.12;
    const lureDepth = depthFracAt(lure.x, lure.y);
    const mid = (s.depth[0] + s.depth[1]) / 2;
    const depthMatch = clamp(1.15 - Math.abs(lureDepth - mid) * 1.7, 0.08, 1);
    const hunger = 0.25 + activityAt(s, dayT);
    const distance = Math.abs(this.x - lure.x);
    const reach = clamp(1.1 - distance / 620, 0.05, 1);
    return taste * zoneMatch * depthMatch * hunger * reach * allure;
  }

  update(dt, lure, hooks) {
    this.stateTime += dt;
    this.tailPhase += dt * (this.state === "flee" ? 16 : 6 + this.speed * 0.12);
    if (this.hooked) return;

    if (this.state === "cruise") {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = this.rng.range(2, 5);
        const zone = ZONES[this.species.zones[this.rng.chance(0.75) ? 0 : this.species.zones.length - 1]];
        this.targetX = this.rng.range(zone.from + 30, zone.to - 30);
        this.targetY = depthY(this.targetX, this.rng.range(this.species.depth[0], this.species.depth[1]));
      }
      this.swimToward(this.targetX, this.targetY, this.speed, dt);
      // A settled lure may draw this fish in; the caller rolls the dice.
      if (lure && lure.settled && hooks.maybeApproach(this)) {
        this.state = "approach";
        this.stateTime = 0;
      }
    } else if (this.state === "approach") {
      if (!lure || !lure.settled) return this.giveUp();
      const arrived = this.swimToward(lure.x - this.dir * 34, lure.y + 4, 74, dt);
      if (arrived || this.stateTime > 7) {
        this.state = "inspect";
        this.stateTime = 0;
        this.nibblesLeft = this.rng.int(1, 3);
      }
    } else if (this.state === "inspect") {
      if (!lure || !lure.settled) return this.giveUp();
      // Hover nose-to-bait, fanning, deciding. The bobber trembles.
      this.swimToward(lure.x - this.dir * 30, lure.y + Math.sin(this.stateTime * 5) * 3, 40, dt);
      hooks.onInspect(this);
      if (this.stateTime > this.rng.range(0.9, 1.9)) {
        if (this.nibblesLeft > 0) {
          this.state = "nibble";
          this.stateTime = 0;
          hooks.onNibble(this);
        } else {
          this.state = "strike";
          this.stateTime = 0;
          hooks.onStrike(this);
        }
      }
    } else if (this.state === "nibble") {
      if (!lure || !lure.settled) return this.giveUp();
      // Dart in, mouth the bait, back off. Hooking now is too early.
      const phase = this.stateTime / 0.55;
      const dart = Math.sin(Math.min(1, phase) * Math.PI);
      this.x = lerp(this.x, lure.x - this.dir * (30 - dart * 24), dt * 10);
      this.y = lerp(this.y, lure.y, dt * 8);
      if (phase >= 1) {
        this.nibblesLeft--;
        this.state = "inspect";
        this.stateTime = 0;
      }
    } else if (this.state === "strike") {
      // The fish has the bait; the caller owns the hook window from here.
      if (lure) {
        this.x = lerp(this.x, lure.x - this.dir * 12, dt * 12);
        this.y = lerp(this.y, lure.y + 2, dt * 12);
      }
    } else if (this.state === "flee") {
      this.x += this.dir * 240 * dt;
      this.y = lerp(this.y, depthY(this.x, this.species.depth[1]), dt * 2);
      if (this.stateTime > 1.4) {
        this.state = "cruise";
        this.stateTime = 0;
        this.wanderTimer = 0;
      }
    }
    this.x = clamp(this.x, 348, 1252);
    this.y = clamp(this.y, depthY(this.x, 0.04), depthY(this.x, 0.97));
  }

  swimToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) return true;
    const step = Math.min(dist, speed * dt);
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    if (Math.abs(dx) > 4) this.dir = dx > 0 ? 1 : -1;
    return dist < 14;
  }

  giveUp() {
    this.state = "cruise";
    this.stateTime = 0;
    this.wanderTimer = this.rng.range(1, 3);
  }

  spook() {
    this.dir = this.x > 640 ? 1 : -1;
    this.state = "flee";
    this.stateTime = 0;
  }
}

// Stock the lake: a living mix per zone, rarer fish in ones and twos.
export function stockLake(rng) {
  const counts = { perch: 6, trout: 5, pike: 3, catfish: 3, koi: 2, eel: 2, boot: 2 };
  const fish = [];
  for (const species of SPECIES) {
    for (let i = 0; i < (counts[species.id] ?? 2); i++) fish.push(new Fish(species, rng));
  }
  return fish;
}

// A replacement swims in after a catch so the lake never empties.
export function restockOne(rng, dayT) {
  const weights = SPECIES.map((s) => 0.15 + activityAt(s, dayT));
  let roll = rng.next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return new Fish(SPECIES[i], rng);
  }
  return new Fish(SPECIES[0], rng);
}
