// Emberwater: one evening on the lake. Cast into the reeds, the drop-off or
// the deep hole; read the bobber through nibbles to the strike; play the
// fish on a singing line; and see what the day was worth in the log.
//
// Controls: mouse aims, hold and release to cast, click on the bite to hook,
// hold to reel and ease off on the run. W/S sets lure depth, 1/2/3 picks
// bait, L opens the catch log, B the tackle shop, M mutes.

import { makeRng, clamp } from "./rng.js";
import { SPECIES, BAITS, GEAR, speciesById } from "./species.js";
import { VIEW, SURFACE_Y, DAY_SECONDS, Ambience, dayLabel, zoneAt } from "./world.js";
import { Fish, stockLake, restockOne } from "./fish.js";
import { Cast } from "./angler.js";
import { Fight } from "./fight.js";
import { LakeAudio } from "./audio.js";
import {
  drawSky, drawWater, drawDockAndAngler, drawLineAndBobber, drawAimPreview,
  drawFish, drawEffects, drawFireflies, drawLure,
} from "./render.js";
import {
  drawTopBar, drawPowerMeter, drawTensionMeter, drawPrompt, drawBiteMarker,
  drawTackleBar, drawHelpFooter, drawCatchCard, drawLogPanel, drawShopPanel,
  drawDayEnd,
} from "./hud.js";

const canvas = document.getElementById("lake");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

class Game {
  constructor(seed) {
    this.rng = makeRng(seed);
    this.audio = new LakeAudio();
    this.ambience = new Ambience(this.rng);
    this.fish = stockLake(this.rng);
    this.cast = new Cast();
    this.fight = null;
    this.engaged = null; // fish approaching / inspecting / striking
    this.strikeTimer = 0;
    this.dayT = 0.04;
    this.time = 0;
    this.coins = 24;
    this.caughtCount = 0;
    this.dayWorth = 0;
    this.log = {};
    this.baitId = "worm";
    this.baitStock = { minnow: 4, glow: 1 };
    this.gear = { rod: 0, line: 0, tackle: 0, creel: 0 };
    this.panel = null; // "log" | "shop"
    this.shopRows = [];
    this.catchCard = null;
    this.toast = null;
    this.toastTimer = 0;
    this.reeling = false;
    this.dayOver = false;
    this.approachCooldown = 0;
  }

  get dayLabel() {
    return dayLabel(this.dayT);
  }

  gearEffect(id, key) {
    const gear = GEAR.find((g) => g.id === id);
    return gear.tiers[this.gear[id]][key];
  }

  say(message, seconds = 2.6) {
    this.toast = message;
    this.toastTimer = seconds;
  }

  // --- input actions --------------------------------------------------------

  press() {
    this.audio.ensure();
    if (this.dayOver || this.panel) return;
    if (this.cast.phase === "ready") {
      if (this.baitId !== "worm" && this.baitStock[this.baitId] <= 0) {
        this.say(`No ${BAITS.find((b) => b.id === this.baitId).name} left — buy more in the shop (B)`);
        this.audio.denied();
        return;
      }
      this.cast.beginCharge();
    } else if (this.cast.phase === "settled") {
      if (this.engaged && this.engaged.state === "strike") {
        this.hookFish();
      } else if (this.engaged && (this.engaged.state === "inspect" || this.engaged.state === "nibble")) {
        this.engaged.spook();
        this.engaged = null;
        this.say("Too soon — it felt the hook and bolted");
        this.audio.plop();
        this.ambience.splash(this.cast.bobber.x, 8, 0.7);
      } else if (!this.engaged) {
        this.cast.retrieve();
        this.say("Reeled in. Cast again when ready");
      }
    }
    if (this.fight) this.reeling = true;
  }

  release() {
    if (this.cast.phase === "charging") {
      if (this.baitId !== "worm") this.baitStock[this.baitId]--;
      this.cast.release(this.gearEffect("rod", "cast"));
      this.audio.castWhoosh(this.cast.power);
    }
    this.reeling = false;
  }

  hookFish() {
    const fish = this.engaged;
    this.engaged = null;
    this.fight = new Fight(fish, this.cast.bobber.x, this.gearEffect("line", "tension"), this.rng);
    this.cast.phase = "fighting";
    this.audio.hookSet();
    this.ambience.splash(fish.x, 18, 1);
    this.say(`Hooked — a ${fish.species.name}! Hold to reel, ease off on the run`, 3.2);
  }

  togglePanel(name) {
    this.audio.ensure();
    this.panel = this.panel === name ? null : name;
    this.audio.uiClick();
  }

  shopClick(x, y) {
    for (const row of this.shopRows) {
      if (x < row.x || x > row.x + row.w || y < row.y || y > row.y + row.h) continue;
      if (this.coins < row.price) {
        this.audio.denied();
        this.say("Not enough coins yet — the lake provides");
        return;
      }
      this.coins -= row.price;
      if (row.gearId) {
        this.gear[row.gearId]++;
        const gear = GEAR.find((g) => g.id === row.gearId);
        this.say(`${gear.tiers[this.gear[row.gearId]].name} — fine choice`);
      } else if (row.baitId) {
        this.baitStock[row.baitId] += 5;
        this.say("Bait restocked");
      }
      this.audio.coin();
      return;
    }
    this.panel = null;
  }

  restartEvening() {
    const keep = { coins: this.coins, gear: this.gear, baitStock: this.baitStock };
    const fresh = new Game((Math.random() * 1e9) | 0);
    Object.assign(this, fresh);
    this.coins = keep.coins;
    this.gear = keep.gear;
    this.baitStock = keep.baitStock;
    this.say("Another evening, another cast");
  }

  // --- simulation -------------------------------------------------------------

  update(dt) {
    this.time += dt;
    this.ambience.update(dt, this.time);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.catchCard) {
      this.catchCard.age += dt;
      if (this.catchCard.age > 3.6) this.catchCard = null;
    }
    if (this.panel || shotMode) return; // the evening waits while you read

    if (!this.dayOver && !this.fight) {
      this.dayT += dt / DAY_SECONDS;
      if (this.dayT >= 1) {
        this.dayT = 1;
        this.dayOver = true;
        this.cast.retrieve();
        this.engaged = null;
      }
    }

    this.cast.updateCharge(dt);
    const flightEvent = this.cast.updateFlight(dt);
    if (flightEvent === "splash") {
      this.audio.plop();
      this.ambience.splash(this.cast.bobber.x, 12, 0.8);
      const zone = zoneAt(this.cast.bobber.x);
      this.say(`${zone.name} — W/S sets the lure depth`, 2.2);
    }
    this.cast.updateLure(dt, this.time);
    this.approachCooldown = Math.max(0, this.approachCooldown - dt);

    const lure = this.cast.phase === "settled" ? this.cast.lure : null;
    const allure = this.gearEffect("tackle", "allure");
    for (const fish of this.fish) {
      fish.update(dt, lure, {
        maybeApproach: (f) => {
          if (this.engaged || this.approachCooldown > 0 || this.fight) return false;
          const interest = f.interestIn(lure, this.baitId, this.dayT, allure);
          if (this.rng.chance(interest * dt * 0.55)) {
            this.engaged = f;
            return true;
          }
          return false;
        },
        onInspect: (f) => {
          if (this.rng.chance(dt * 2.2)) this.ambience.bubble(f.x + f.dir * 30, f.y);
          this.cast.bobberWobble = Math.max(this.cast.bobberWobble, 0.35);
        },
        onNibble: () => {
          this.cast.nibbleDip();
          this.audio.nibble();
          this.ambience.ripple(this.cast.bobber.x, 0.8);
        },
        onStrike: () => {
          this.cast.strikeDip();
          this.audio.bite();
          this.ambience.splash(this.cast.bobber.x, 14, 0.9);
          this.strikeTimer = 0.72 + allure * 0.22;
        },
      });
    }
    if (this.engaged && this.engaged.state === "cruise") this.engaged = null;

    // The strike window: hook now or lose the bait.
    if (this.engaged && this.engaged.state === "strike") {
      this.strikeTimer -= dt;
      this.cast.bobberDip = Math.max(this.cast.bobberDip, 26);
      if (this.strikeTimer <= 0) {
        this.engaged.spook();
        this.engaged = null;
        this.approachCooldown = 1.2;
        this.say("It took the bait and left you the story");
        this.audio.plop();
      }
    }

    if (this.fight) this.updateFight(dt);
  }

  updateFight(dt) {
    const events = this.fight.update(dt, this.reeling);
    if (this.reeling) this.audio.reelTick(dt, this.fight.tension);
    for (const event of events) {
      if (event === "leap") this.ambience.splash(this.fight.fish.x, 20, 1.1);
      if (event === "leap-landing") {
        this.ambience.splash(this.fight.fish.x, 26, 1.3);
        this.audio.splashBig();
      }
      if (event === "run-away" && this.fight.tension > 0.7) this.say("Ease off — the line is singing!", 1.6);
    }
    if (!this.fight.result) return;

    const fish = this.fight.fish;
    const result = this.fight.result;
    this.fight = null;
    this.reeling = false;
    this.cast.retrieve();
    fish.hooked = false;

    if (result === "caught") {
      const value = fish.valueCoins(this.gearEffect("creel", "value"));
      this.coins += value;
      this.dayWorth += value;
      this.caughtCount++;
      const entry = this.log[fish.species.id] ?? { count: 0, bestKg: 0, worth: 0 };
      const isNewSpecies = entry.count === 0;
      const isBest = fish.weightKg > entry.bestKg && entry.count > 0;
      entry.count++;
      entry.bestKg = Math.max(entry.bestKg, fish.weightKg);
      entry.worth += value;
      this.log[fish.species.id] = entry;
      this.catchCard = { fish, value, isNewSpecies, isBest, age: 0 };
      this.audio.catchChime(fish.species.coinsPerKg >= 80);
      this.audio.splashBig();
      this.ambience.splash(352, 22, 1.1);
      this.fish = this.fish.filter((f) => f !== fish);
      this.fish.push(restockOne(this.rng, this.dayT));
      if (this.dayT >= 1) this.dayOver = true;
    } else if (result === "snapped") {
      this.audio.lineSnap();
      this.say(`The line parted — the ${fish.species.name} keeps your hook`);
      fish.spook();
      this.approachCooldown = 2;
    } else {
      this.say(`It shook free at the last moment`);
      fish.spook();
      this.approachCooldown = 2;
    }
  }

  // --- drawing ------------------------------------------------------------------

  draw() {
    drawSky(ctx, this.dayT, this.time, this.ambience);
    drawWater(ctx, this.dayT, this.time, this.ambience);

    // Ambient fish under the surface, dimmer with depth.
    for (const fish of this.fish) {
      if (fish.hooked) continue;
      const depthDim = clamp(1 - (fish.y - SURFACE_Y) / 620, 0.45, 0.95);
      drawFish(ctx, fish, { alpha: depthDim });
    }
    if (this.fight) {
      const f = this.fight.fish;
      const airborne = f.y < SURFACE_Y;
      drawFish(ctx, f, {
        alpha: 1,
        tilt: airborne ? (f.dir > 0 ? -0.5 : 0.5) * clamp((SURFACE_Y - f.y) / 90, 0, 1) : 0,
      });
      if (airborne) {
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = "#0c2233";
        ctx.beginPath();
        ctx.ellipse(f.x, SURFACE_Y + 6, f.pixels * 0.5, 7, 0, 0, 6.29);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    drawDockAndAngler(ctx, this.dayT, this.time, this.cast, this.fight ? this.fight.tension : 0);
    if (this.cast.phase === "charging") {
      drawAimPreview(ctx, this.cast, this.gearEffect("rod", "cast"), this.time);
    }
    drawLineAndBobber(ctx, this.cast, this.fight, this.time);
    if (this.cast.phase === "settled" && !this.fight) {
      drawLure(ctx, this.cast.lure, this.time, this.baitId);
    }
    drawEffects(ctx, this.ambience);
    drawFireflies(ctx, this.dayT, this.time, this.ambience);

    if (this.engaged && this.engaged.state === "strike") {
      drawBiteMarker(ctx, this.cast.bobber.x, SURFACE_Y, this.time, true);
    } else if (this.engaged && this.engaged.state === "nibble") {
      drawBiteMarker(ctx, this.cast.bobber.x, SURFACE_Y, this.time, false);
    }

    drawTopBar(ctx, this);
    drawTackleBar(ctx, this);
    drawPowerMeter(ctx, this.cast);
    drawTensionMeter(ctx, this.fight);
    drawPrompt(ctx, this.promptText(), this.time);
    drawCatchCard(ctx, this.catchCard, this.time);
    if (this.panel === "log") drawLogPanel(ctx, this);
    if (this.panel === "shop") drawShopPanel(ctx, this);
    if (this.dayOver) drawDayEnd(ctx, this, this.time);
    drawHelpFooter(ctx, this);
  }

  promptText() {
    if (this.panel || this.dayOver || this.catchCard) return null;
    if (this.toast) return this.toast;
    if (this.fight) return null;
    if (this.cast.phase === "ready") return "Aim with the mouse — hold to charge your cast";
    if (this.cast.phase === "charging") return "Release to cast";
    if (this.cast.phase === "flying") return null;
    if (this.cast.phase === "settled") {
      if (this.engaged?.state === "strike") return "STRIKE — click to hook it!";
      if (this.engaged?.state === "nibble") return "Nibbles… wait for the plunge";
      if (this.engaged) return "Something is looking at your bait…";
      return "Waiting. W/S depth · click to reel in";
    }
    return null;
  }
}

// --- Photo mode: staged scenes for the entry screenshots ---------------------
// Real renders of the game's own code, arranged at telling moments.

function stageShot(game, which) {
  game.coins = 128;
  game.caughtCount = 7;
  game.dayWorth = 214;
  game.log = {
    perch: { count: 3, bestKg: 0.38, worth: 24 },
    trout: { count: 2, bestKg: 1.24, worth: 88 },
    pike: { count: 1, bestKg: 3.18, worth: 121 },
    catfish: { count: 1, bestKg: 2.4, worth: 72 },
  };
  game.gear = { rod: 1, line: 1, tackle: 1, creel: 1 };
  game.baitStock = { minnow: 6, glow: 3 };

  if (which === "1") {
    // Cover: a golden koi airborne on a taut line at sunset.
    game.dayT = 0.62;
    game.baitId = "glow";
    const koi = new Fish(speciesById("koi"), game.rng);
    koi.weightKg = 3.42;
    koi.lengthCm = 61;
    koi.pixels = 138;
    koi.x = 716;
    koi.y = SURFACE_Y - 96;
    koi.dir = -1;
    koi.tailPhase = 2.1;
    game.fish.push(koi);
    game.fight = new Fight(koi, 716, 1.35, game.rng);
    game.fight.tension = 0.68;
    game.fight.mood = "leap";
    game.fight.leapT = 0.52;
    game.fight.leapFrom = { x: 770, y: SURFACE_Y + 20 };
    game.fight.distance = 386;
    game.fight.stamina = game.fight.maxStamina * 0.42;
    game.cast.phase = "fighting";
    game.cast.rodBend = 0.7;
    game.ambience.splash(770, 26, 1.25);
    game.ambience.ripple(716, 1.6);
  } else if (which === "2") {
    // The strike: bobber plunged, trout on the bait, marker up.
    game.dayT = 0.44;
    game.coins = 64;
    game.caughtCount = 3;
    game.dayWorth = 92;
    game.baitId = "worm";
    game.cast.phase = "settled";
    game.cast.bobber.x = 762;
    game.cast.bobber.y = SURFACE_Y;
    game.cast.bobberDip = 27;
    game.cast.lure.x = 762;
    game.cast.lure.y = SURFACE_Y + 118;
    game.cast.lure.depthFrac = 0.38;
    game.cast.lure.settled = true;
    game.cast.lure.zone = zoneAt(762);
    const trout = new Fish(speciesById("trout"), game.rng);
    trout.x = 716;
    trout.y = SURFACE_Y + 120;
    trout.dir = 1;
    trout.pixels = 104;
    trout.state = "strike";
    game.fish.push(trout);
    game.engaged = trout;
    game.strikeTimer = 0.8;
    game.ambience.splash(762, 16, 0.9);
    game.ambience.ripple(762, 1.5);
  } else if (which === "3") {
    // The log at dusk: what the day was worth, species by species.
    game.dayT = 0.78;
    game.panel = "log";
    game.cast.phase = "settled";
    game.cast.bobber.x = 688;
    game.cast.bobber.y = SURFACE_Y;
    game.cast.lure.x = 688;
    game.cast.lure.y = SURFACE_Y + 150;
    game.cast.lure.settled = true;
    game.cast.lure.zone = zoneAt(688);
  } else if (which === "4") {
    // The shop after dark, a moon eel glowing in the deep hole.
    game.dayT = 0.92;
    game.coins = 96;
    game.panel = "shop";
    const eel = new Fish(speciesById("eel"), game.rng);
    eel.x = 1086;
    eel.y = SURFACE_Y + 196;
    eel.dir = -1;
    eel.pixels = 150;
    game.fish.push(eel);
    game.cast.phase = "settled";
    game.cast.bobber.x = 1010;
    game.cast.bobber.y = SURFACE_Y;
    game.cast.lure.x = 1010;
    game.cast.lure.y = SURFACE_Y + 190;
    game.cast.lure.settled = true;
    game.cast.lure.zone = zoneAt(1010);
    game.baitId = "glow";
  }
}

// --- Boot and input -------------------------------------------------------------

const seed = shotMode ? 20261213 : (Math.random() * 1e9) | 0;
const game = new Game(seed);
if (shotMode) stageShot(game, shotMode);

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.h,
  };
}

canvas.addEventListener("mousemove", (event) => {
  const p = canvasPoint(event);
  game.cast.aimAt(p.x, p.y);
});
canvas.addEventListener("mousedown", (event) => {
  const p = canvasPoint(event);
  game.cast.aimAt(p.x, p.y);
  if (game.panel === "shop") game.shopClick(p.x, p.y);
  else if (game.panel) game.panel = null;
  else game.press();
});
window.addEventListener("mouseup", () => game.release());
canvas.addEventListener("wheel", (event) => {
  if (game.cast.phase === "settled") game.cast.adjustDepth(event.deltaY > 0 ? 0.05 : -0.05);
}, { passive: true });

const held = new Set();
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (event.repeat) return;
  held.add(key);
  if (key === " " || key === "enter") {
    event.preventDefault();
    if (!game.panel) game.press();
  } else if (key === "l") game.togglePanel("log");
  else if (key === "b") game.togglePanel("shop");
  else if (key === "escape") game.panel = null;
  else if (key === "m") game.say(game.audio.toggleMute() ? "Sound off" : "Sound on", 1.4);
  else if (key === "r" && game.dayOver) game.restartEvening();
  else if (["1", "2", "3"].includes(key) && game.cast.phase === "ready") {
    game.baitId = BAITS[Number(key) - 1].id;
    game.audio.ensure();
    game.audio.uiClick();
  }
});
window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  held.delete(key);
  if (key === " " || key === "enter") game.release();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.cast.phase === "settled") {
    if (held.has("w") || held.has("arrowup")) game.cast.adjustDepth(-dt * 0.55);
    if (held.has("s") || held.has("arrowdown")) game.cast.adjustDepth(dt * 0.55);
  }
  game.update(dt);
  game.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
