// The angler's side of the cast: aim, charge, the bobber's flight, and the
// lure settling at the depth the player chose. Keyboard and mouse both cast.

import { DOCK, SURFACE_Y, zoneAt, depthY } from "./world.js";
import { clamp, lerp } from "./rng.js";

export const ROD_TIP = { x: DOCK.anglerX + 118, y: 300 };

export class Cast {
  constructor() {
    this.phase = "ready"; // ready | charging | flying | settled | reeling-in
    this.power = 0;
    this.chargeDir = 1;
    this.aimAngle = -0.72; // radians above horizontal
    this.bobber = { x: ROD_TIP.x, y: ROD_TIP.y, vx: 0, vy: 0 };
    this.lure = { x: ROD_TIP.x, y: ROD_TIP.y, depthFrac: 0.45, settled: false, zone: zoneAt(700) };
    this.bobberDip = 0; // how far the bobber is pulled under, px
    this.bobberWobble = 0;
    this.rodBend = 0; // 0 straight .. 1 fully loaded
    this.castCount = 0;
  }

  aimAt(mouseX, mouseY) {
    const dx = mouseX - ROD_TIP.x;
    const dy = ROD_TIP.y - mouseY;
    this.aimAngle = clamp(Math.atan2(dy, Math.max(60, dx)), 0.18, 1.25);
  }

  beginCharge() {
    if (this.phase !== "ready") return false;
    this.phase = "charging";
    this.power = 0;
    this.chargeDir = 1;
    return true;
  }

  updateCharge(dt) {
    if (this.phase !== "charging") return;
    this.power += this.chargeDir * dt * 0.85;
    if (this.power >= 1) {
      this.power = 1;
      this.chargeDir = -1;
    } else if (this.power <= 0.04 && this.chargeDir < 0) {
      this.power = 0.04;
      this.chargeDir = 1;
    }
    this.rodBend = lerp(this.rodBend, this.power * 0.55, dt * 8);
  }

  // Where this cast would land, for the dotted aim preview.
  previewLanding(rodCast) {
    const speed = lerp(430, 980, this.power) * rodCast;
    let x = ROD_TIP.x;
    let y = ROD_TIP.y;
    let vx = Math.cos(this.aimAngle) * speed;
    let vy = -Math.sin(this.aimAngle) * speed;
    const points = [];
    for (let i = 0; i < 90; i++) {
      vy += 980 / 60;
      x += vx / 60;
      y += vy / 60;
      if (i % 4 === 0) points.push({ x, y });
      if (y >= SURFACE_Y && vy > 0) break;
    }
    return { points, x: clamp(x, 356, 1246) };
  }

  release(rodCast) {
    if (this.phase !== "charging") return false;
    const speed = lerp(430, 980, this.power) * rodCast;
    this.bobber.x = ROD_TIP.x;
    this.bobber.y = ROD_TIP.y;
    this.bobber.vx = Math.cos(this.aimAngle) * speed;
    this.bobber.vy = -Math.sin(this.aimAngle) * speed;
    this.phase = "flying";
    this.castCount++;
    return true;
  }

  // Returns "splash" on the frame the bobber meets the water.
  updateFlight(dt) {
    if (this.phase !== "flying") return null;
    this.bobber.vy += 980 * dt;
    this.bobber.x += this.bobber.vx * dt;
    this.bobber.y += this.bobber.vy * dt;
    this.rodBend = lerp(this.rodBend, 0.12, dt * 5);
    if (this.bobber.y >= SURFACE_Y && this.bobber.vy > 0) {
      this.bobber.x = clamp(this.bobber.x, 356, 1246);
      this.bobber.y = SURFACE_Y;
      this.phase = "settled";
      this.lure.x = this.bobber.x;
      this.lure.y = SURFACE_Y + 8;
      this.lure.settled = false;
      this.lure.zone = zoneAt(this.bobber.x);
      return "splash";
    }
    return null;
  }

  // The lure sinks (or is winched up) toward the chosen depth under the bobber.
  updateLure(dt, time) {
    if (this.phase !== "settled") return;
    const targetY = depthY(this.lure.x, this.lure.depthFrac);
    const before = this.lure.y;
    this.lure.y = lerp(this.lure.y, targetY, dt * 1.6);
    this.lure.x = this.bobber.x + Math.sin(time * 0.7) * 3;
    this.lure.settled = Math.abs(this.lure.y - targetY) < 14 || Math.abs(this.lure.y - before) < 0.05;
    this.bobberWobble = Math.max(0, this.bobberWobble - dt * 2.2);
    this.bobberDip = lerp(this.bobberDip, 0, dt * 3.2);
    this.rodBend = lerp(this.rodBend, 0.08 + this.bobberDip * 0.01, dt * 5);
  }

  adjustDepth(delta) {
    this.lure.depthFrac = clamp(this.lure.depthFrac + delta, 0.06, 0.97);
    this.lure.settled = false;
  }

  nibbleDip() {
    this.bobberDip = Math.max(this.bobberDip, 7);
    this.bobberWobble = 1;
  }

  strikeDip() {
    this.bobberDip = 30;
    this.bobberWobble = 1;
  }

  // Reel the empty rig back in to cast again.
  retrieve() {
    this.phase = "ready";
    this.power = 0;
    this.bobberDip = 0;
    this.lure.settled = false;
    this.rodBend = 0;
  }
}
