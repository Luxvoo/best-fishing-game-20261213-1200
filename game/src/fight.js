// The fight: a hooked fish runs, sulks and leaps; the player reads the line
// and meters the reel. Hold to wind, ease off when the fish runs, or the
// line parts. Let it run too long and the hook shakes free.

import { SURFACE_Y, depthY } from "./world.js";
import { clamp, lerp } from "./rng.js";

export class Fight {
  constructor(fish, startX, lineStrength, rng) {
    this.fish = fish;
    this.rng = rng;
    this.lineStrength = lineStrength; // tension ceiling multiplier from gear
    this.distance = Math.max(90, startX - 330); // px of line out from the dock
    this.stamina = 0.55 + fish.species.fight * 0.75 + fish.weightKg * 0.06;
    this.maxStamina = this.stamina;
    this.tension = 0.25; // 0 slack .. 1 at the line's limit
    this.mood = "steady"; // steady | run | sulk | leap
    this.moodTime = 0;
    this.nextMoodIn = rng.range(1.2, 2.4);
    this.runDir = 1;
    this.slackTime = 0;
    this.overTime = 0;
    this.leapT = -1; // >=0 while airborne
    this.leapFrom = { x: 0, y: 0 };
    this.elapsed = 0;
    this.result = null; // caught | snapped | escaped
    fish.hooked = true;
    fish.state = "hooked";
  }

  get staminaFrac() {
    return clamp(this.stamina / this.maxStamina, 0, 1);
  }

  // Advance the fight. `reeling` is the held button. Returns events that
  // happened this frame so the caller can splash, click and announce.
  update(dt, reeling) {
    const events = [];
    if (this.result) return events;
    this.elapsed += dt;
    this.moodTime += dt;
    const f = this.fish;
    const strength = f.species.fight * (0.55 + this.staminaFrac * 0.65);

    // --- mood changes: the fish telegraphs, the player reads ---------------
    this.nextMoodIn -= dt;
    if (this.nextMoodIn <= 0 && this.leapT < 0) {
      const roll = this.rng.next();
      if (roll < 0.42 + strength * 0.2) {
        this.mood = "run";
        this.runDir = this.rng.chance(0.78) ? 1 : -1;
        events.push(this.runDir > 0 ? "run-away" : "run-toward");
      } else if (roll < 0.72) {
        this.mood = "sulk";
        events.push("sulk");
      } else if (this.distance < 520 && f.y < SURFACE_Y + 130) {
        this.startLeap();
        events.push("leap");
      } else {
        this.mood = "steady";
      }
      this.moodTime = 0;
      this.nextMoodIn = this.rng.range(1.1, 2.3) * (1.25 - strength * 0.4);
    }

    // --- forces -------------------------------------------------------------
    let pull = 0; // how hard the fish drags line out, px/s
    if (this.mood === "run") pull = (150 + 190 * strength) * this.runDir;
    else if (this.mood === "sulk") pull = 26 * strength;
    else pull = 58 * strength;

    const windRate = reeling ? 165 : 0;
    this.distance += (pull - windRate) * dt;
    this.distance = clamp(this.distance, 0, 980);

    // Tension: winding against a run loads the line; easing sheds it.
    let tensionTarget = 0.16 + strength * 0.3;
    if (reeling) tensionTarget += this.mood === "run" && this.runDir > 0 ? 0.62 : 0.3;
    if (this.mood === "run" && this.runDir > 0 && !reeling) tensionTarget += 0.18;
    if (this.leapT >= 0) tensionTarget = reeling ? 0.55 : 0.2;
    tensionTarget /= this.lineStrength;
    this.tension = lerp(this.tension, clamp(tensionTarget, 0, 1.25), dt * 3.4);

    // Stamina drains when the player gains line under load.
    if (reeling && this.tension > 0.3) {
      this.stamina -= dt * (0.16 + this.tension * 0.22) * (this.mood === "sulk" ? 0.45 : 1);
    }
    if (this.mood === "run" && !reeling) this.stamina = Math.min(this.maxStamina, this.stamina + dt * 0.03);

    // --- fish position --------------------------------------------------------
    const targetX = 330 + this.distance;
    if (this.leapT >= 0) {
      this.leapT += dt / 0.85;
      const t = Math.min(1, this.leapT);
      f.x = lerp(this.leapFrom.x, targetX, t);
      f.y = SURFACE_Y - Math.sin(t * Math.PI) * 118;
      f.dir = this.runDir;
      if (this.leapT >= 1) {
        this.leapT = -1;
        f.y = SURFACE_Y + 26;
        events.push("leap-landing");
      }
    } else {
      f.x = lerp(f.x, targetX, dt * 2.6);
      const tiredDepth = lerp(0.16, 0.55, this.staminaFrac);
      const moodDepth = this.mood === "sulk" ? 0.8 : tiredDepth;
      f.y = lerp(f.y, depthY(f.x, moodDepth), dt * 1.5);
      f.dir = this.mood === "run" ? this.runDir : -1;
    }
    f.tailPhase += dt * (this.mood === "run" ? 22 : 11);

    // --- outcomes -------------------------------------------------------------
    if (this.tension >= 1) {
      this.overTime += dt;
      if (this.overTime > 0.45) this.result = "snapped";
    } else {
      this.overTime = Math.max(0, this.overTime - dt * 2);
    }
    if (this.tension < 0.14) {
      this.slackTime += dt;
      if (this.slackTime > 2.6) this.result = "escaped";
    } else {
      this.slackTime = Math.max(0, this.slackTime - dt);
    }
    if (this.distance >= 975 && this.mood === "run") this.result = "escaped";
    if (this.distance <= 26 || (this.stamina <= 0 && this.distance < 150)) this.result = "caught";
    if (this.result) events.push(this.result);
    return events;
  }

  startLeap() {
    this.mood = "leap";
    this.leapT = 0;
    this.leapFrom = { x: this.fish.x, y: this.fish.y };
    this.runDir = this.rng.chance(0.6) ? -1 : 1;
  }

  // How the line should look: sag when slack, bar-taut and humming at limit.
  lineSag() {
    return clamp(1 - this.tension, 0, 1) * 46;
  }
}
