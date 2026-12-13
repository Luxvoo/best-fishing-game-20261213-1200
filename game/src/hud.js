// Everything the player reads: the top bar with the day's tally, cast power
// and line-tension meters, prompts, the catch card, and the two panels that
// show what the day was worth — the catch log and the tackle shop.

import { VIEW } from "./world.js";
import { BAITS, GEAR, SPECIES } from "./species.js";
import { drawFish } from "./render.js";
import { clamp, lerp } from "./rng.js";

const INK = "#f6ecd8";
const PANEL = "rgba(18,30,46,0.92)";
const PANEL_EDGE = "rgba(255,196,130,0.45)";
const GOLD = "#ffd98a";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = INK, align = "left", weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function coinIcon(ctx, x, y, r = 9) {
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "#b8862c";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#8a5f18";
  ctx.font = `700 ${r * 1.15}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText("c", x, y + r * 0.42);
}

// --- Top bar: title, evening clock, tally -----------------------------------

export function drawTopBar(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "rgba(10,20,34,0.82)");
  grad.addColorStop(1, "rgba(10,20,34,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, 64);

  text(ctx, "EMBERWATER", 26, 38, 27, GOLD, "left", 700);
  text(ctx, "one evening on the lake", 228, 38, 16, "rgba(246,236,216,0.75)", "left", 400);

  // Evening clock: a sun sliding to a moon.
  const cx = 640;
  text(ctx, game.dayLabel, cx, 26, 16, INK, "center");
  ctx.strokeStyle = "rgba(246,236,216,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, 58, 25, Math.PI, 6.29);
  ctx.stroke();
  const angle = Math.PI + game.dayT * Math.PI;
  const sx = cx + Math.cos(angle) * 25;
  const sy = 58 + Math.sin(angle) * 25;
  ctx.fillStyle = game.dayT > 0.8 ? "#e8eef8" : "#ffcf7a";
  ctx.beginPath();
  ctx.arc(sx, sy, 6.4, 0, 6.29);
  ctx.fill();

  // Tally: caught count and coins.
  coinIcon(ctx, 1052, 30);
  text(ctx, `${game.coins}`, 1070, 38, 24, GOLD, "left", 700);
  drawMiniFishIcon(ctx, 1168, 30);
  text(ctx, `${game.caughtCount} caught`, 1192, 38, 20, INK, "left");
  text(ctx, `day's worth ${game.dayWorth}c`, 1254, 60, 15, "rgba(246,236,216,0.8)", "right", 400);
}

function drawMiniFishIcon(ctx, x, y) {
  ctx.fillStyle = "#9fd0e8";
  ctx.beginPath();
  ctx.ellipse(x, y, 15, 7, 0, 0, 6.29);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 13, y);
  ctx.lineTo(x - 23, y - 8);
  ctx.lineTo(x - 23, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#16202c";
  ctx.beginPath();
  ctx.arc(x + 8, y - 2, 2.2, 0, 6.29);
  ctx.fill();
}

// --- Meters and prompts -------------------------------------------------------

export function drawPowerMeter(ctx, cast) {
  if (cast.phase !== "charging") return;
  const x = 470;
  const y = 700;
  const w = 340;
  panel(ctx, x - 16, y - 34, w + 32, 62, 12);
  text(ctx, "CAST POWER", x, y - 12, 15, "rgba(246,236,216,0.85)");
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 16, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#7ac74f");
  grad.addColorStop(0.62, "#f2c14e");
  grad.addColorStop(1, "#e0583c");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(14, w * cast.power), 16, 8);
  ctx.fill();
  // Sweet-spot ticks for the three zones.
  ctx.fillStyle = "rgba(16,28,44,0.75)";
  for (const f of [0.34, 0.62]) ctx.fillRect(x + w * f, y, 2.4, 16);
}

export function drawTensionMeter(ctx, fight) {
  if (!fight) return;
  const x = 390;
  const y = 706;
  const w = 500;
  panel(ctx, x - 18, y - 44, w + 36, 92, 12);
  const moodLabel = {
    run: fight.runDir > 0 ? "IT RUNS — ease off!" : "It charges the dock — wind!",
    sulk: "It sulks deep — steady pressure",
    leap: "Airborne! Keep the line tight",
    steady: "Steady… read the line",
  }[fight.mood];
  text(ctx, moodLabel, x + w / 2, y - 16, 19, fight.mood === "run" && fight.runDir > 0 ? "#ff9a7a" : INK, "center", 700);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 18, 9);
  ctx.fill();
  const t = clamp(fight.tension, 0, 1);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#5aa7d6");
  grad.addColorStop(0.55, "#7ac74f");
  grad.addColorStop(0.8, "#f2c14e");
  grad.addColorStop(1, "#e0583c");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(16, w * t), 18, 9);
  ctx.fill();
  // Danger zone hatch near the limit.
  ctx.strokeStyle = "rgba(224,88,60,0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.86, y - 3);
  ctx.lineTo(x + w * 0.86, y + 21);
  ctx.stroke();
  text(ctx, "LINE TENSION", x, y + 38, 13, "rgba(246,236,216,0.75)");
  // Fish stamina as a slim bar under the tension.
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.roundRect(x + 150, y + 27, w - 150, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = "#9fd0e8";
  ctx.beginPath();
  ctx.roundRect(x + 150, y + 27, (w - 150) * fight.staminaFrac, 7, 3.5);
  ctx.fill();
}

export function drawPrompt(ctx, prompt, time) {
  if (!prompt) return;
  ctx.font = "600 21px Georgia, serif";
  const w = ctx.measureText(prompt).width + 44;
  const x = (VIEW.w - w) / 2;
  const y = 648 + Math.sin(time * 2.4) * 2;
  panel(ctx, x, y, w, 42, 21);
  text(ctx, prompt, VIEW.w / 2, y + 28, 21, INK, "center");
}

export function drawBiteMarker(ctx, x, y, time, urgent) {
  const bounce = Math.abs(Math.sin(time * (urgent ? 10 : 5))) * 12;
  ctx.save();
  ctx.translate(x, y - 58 - bounce);
  ctx.fillStyle = urgent ? "#e0583c" : "#f2c14e";
  ctx.beginPath();
  ctx.arc(0, 0, urgent ? 21 : 16, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, "!", 0, urgent ? 10 : 8, urgent ? 30 : 24, "#fff8ea", "center", 700);
  ctx.restore();
}

// --- Bait and depth readout ---------------------------------------------------

export function drawTackleBar(ctx, game) {
  const x = 22;
  const y = VIEW.h - 118;
  panel(ctx, x, y, 316, 96, 12);
  text(ctx, "BAIT  (1/2/3)", x + 16, y + 26, 14, "rgba(246,236,216,0.8)");
  BAITS.forEach((bait, i) => {
    const bx = x + 16 + i * 100;
    const active = game.baitId === bait.id;
    ctx.fillStyle = active ? "rgba(255,217,138,0.24)" : "rgba(255,255,255,0.07)";
    ctx.beginPath();
    ctx.roundRect(bx, y + 36, 92, 30, 8);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    const stock = bait.price === 0 ? "∞" : `${game.baitStock[bait.id]}`;
    text(ctx, `${bait.name.split(" ")[1] ?? bait.name} ${stock}`, bx + 46, y + 56, 15, active ? GOLD : INK, "center");
  });
  const depthLabel = game.fight
    ? "hold to reel · ease off when it runs"
    : game.cast.phase === "settled"
      ? `lure depth ${Math.round(game.cast.lure.depthFrac * 100)}%  ·  W/S to adjust`
      : "hold mouse / Space to cast";
  text(ctx, depthLabel, x + 16, y + 88, 14.5, "rgba(246,236,216,0.85)", "left", 400);
}

export function drawHelpFooter(ctx, game) {
  const hints = game.panel
    ? "Esc / click outside to close"
    : "Mouse aim · hold & release to cast · click on the bite · hold to reel · L log · B shop · M mute";
  text(ctx, hints, VIEW.w - 22, VIEW.h - 16, 14.5, "rgba(246,236,216,0.62)", "right", 400);
}

// --- Catch card -----------------------------------------------------------------

export function drawCatchCard(ctx, card, time) {
  if (!card) return;
  const t = clamp(card.age / 0.45, 0, 1);
  const rise = (1 - t) * 46;
  const w = 430;
  const h = 252;
  const x = (VIEW.w - w) / 2;
  const y = 150 + rise;
  ctx.save();
  ctx.globalAlpha = t;
  panel(ctx, x, y, w, h, 18);
  const fish = card.fish;
  // Species portrait swimming in place.
  const portrait = { ...fish, tailPhase: time * 7, pixels: 190 };
  drawFish(ctx, portrait, { x: x + w / 2, y: y + 92, pixels: 190, dir: 1 });
  text(ctx, fish.species.name, x + w / 2, y + 168, 30, GOLD, "center", 700);
  text(ctx, fish.species.latin, x + w / 2, y + 192, 16, "rgba(246,236,216,0.7)", "center", 400);
  const stats = `${fish.weightKg.toFixed(2)} kg · ${fish.lengthCm} cm · +${card.value} coins`;
  text(ctx, stats, x + w / 2, y + 224, 21, INK, "center");
  if (card.isNewSpecies) {
    ctx.fillStyle = "#b84a3c";
    ctx.beginPath();
    ctx.roundRect(x + w - 148, y + 16, 132, 30, 15);
    ctx.fill();
    text(ctx, "NEW SPECIES", x + w - 82, y + 37, 15, "#fff3e0", "center", 700);
  }
  if (card.isBest) {
    text(ctx, "★ personal best", x + 18, y + 37, 16, GOLD, "left", 700);
  }
  ctx.restore();
}

// --- Log panel: what the day was worth ------------------------------------------

export function drawLogPanel(ctx, game) {
  const w = 560;
  const h = 520;
  const x = (VIEW.w - w) / 2;
  const y = 118;
  panel(ctx, x, y, w, h, 18);
  text(ctx, "Catch Log", x + 32, y + 50, 32, GOLD, "left", 700);
  text(ctx, "what the evening has given so far", x + 32, y + 78, 16, "rgba(246,236,216,0.75)", "left", 400);
  const cols = [x + 32, x + 292, x + 372, x + 462];
  ["Species", "Caught", "Best", "Worth"].forEach((h2, i) => {
    text(ctx, h2, cols[i], y + 108, 15, "rgba(246,236,216,0.65)", i === 0 ? "left" : "center");
  });
  let rowY = y + 148;
  for (const species of SPECIES) {
    const entry = game.log[species.id];
    const caught = entry && entry.count > 0;
    ctx.globalAlpha = caught ? 1 : 0.42;
    if (caught) {
      const ghost = { species, id: 7, tailPhase: 1.2, pixels: 46, dir: 1 };
      drawFish(ctx, ghost, { x: x + 52, y: rowY - 8, pixels: 46, dir: 1 });
    }
    text(ctx, caught ? species.name : "— not yet —", x + 104, rowY, 19, INK);
    text(ctx, caught ? `${entry.count}` : "·", cols[1], rowY, 19, INK, "center");
    text(ctx, caught ? `${entry.bestKg.toFixed(2)} kg` : "·", cols[2], rowY, 18, INK, "center", 400);
    text(ctx, caught ? `${entry.worth}c` : "·", cols[3], rowY, 19, GOLD, "center");
    ctx.globalAlpha = 1;
    rowY += 44;
  }
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 32, rowY + 2);
  ctx.lineTo(x + w - 32, rowY + 2);
  ctx.stroke();
  text(ctx, `Day's worth`, x + 32, rowY + 38, 22, INK, "left", 700);
  const worthLabel = `${game.dayWorth} coins · ${game.caughtCount} fish`;
  ctx.font = "700 22px Georgia, serif";
  const worthW = ctx.measureText(worthLabel).width;
  coinIcon(ctx, x + w - 44 - worthW, rowY + 30);
  text(ctx, worthLabel, x + w - 32, rowY + 38, 22, GOLD, "right", 700);
}

// --- Shop panel -------------------------------------------------------------------

export function drawShopPanel(ctx, game) {
  const w = 640;
  const h = 540;
  const x = (VIEW.w - w) / 2;
  const y = 108;
  panel(ctx, x, y, w, h, 18);
  text(ctx, "Tackle Shop", x + 32, y + 50, 32, GOLD, "left", 700);
  coinIcon(ctx, x + w - 150, y + 40);
  text(ctx, `${game.coins} coins`, x + w - 32, y + 50, 22, GOLD, "right", 700);
  text(ctx, "better gear, longer casts, surer bites", x + 32, y + 78, 16, "rgba(246,236,216,0.75)", "left", 400);

  let rowY = y + 104;
  game.shopRows = [];
  for (const gear of GEAR) {
    const level = game.gear[gear.id];
    const next = gear.tiers[level + 1];
    text(ctx, gear.name, x + 32, rowY + 24, 20, INK, "left", 700);
    // Tier pips beside the gear name.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i <= level ? GOLD : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.arc(x + 128 + i * 22, rowY + 17, 7, 0, 6.29);
      ctx.fill();
    }
    text(ctx, `${gear.tiers[level].name} — ${gear.note.charAt(0).toLowerCase()}${gear.note.slice(1)}`,
      x + 32, rowY + 50, 15, "rgba(246,236,216,0.8)", "left", 400);
    if (next) {
      const afford = game.coins >= next.price;
      const bx = x + w - 196;
      const by = rowY + 6;
      ctx.fillStyle = afford ? "rgba(122,199,79,0.28)" : "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(bx, by, 164, 46, 10);
      ctx.fill();
      ctx.strokeStyle = afford ? "#7ac74f" : "rgba(255,255,255,0.2)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      text(ctx, next.name, bx + 82, by + 20, 15.5, afford ? INK : "rgba(246,236,216,0.55)", "center");
      text(ctx, `${next.price} coins`, bx + 82, by + 39, 14.5, afford ? GOLD : "rgba(246,236,216,0.5)", "center", 700);
      game.shopRows.push({ x: bx, y: by, w: 164, h: 46, gearId: gear.id, price: next.price });
    } else {
      text(ctx, "finest owned", x + w - 114, rowY + 36, 16, GOLD, "center", 700);
    }
    rowY += 74;
  }

  // Bait refills.
  text(ctx, "Bait", x + 32, rowY + 22, 20, INK, "left", 700);
  rowY += 34;
  for (const bait of BAITS) {
    if (bait.price === 0) continue;
    text(ctx, `${bait.name} ×5 — you hold ${game.baitStock[bait.id]}`, x + 32, rowY + 18, 17, INK, "left", 400);
    text(ctx, bait.note, x + 32, rowY + 40, 14.5, "rgba(246,236,216,0.7)", "left", 400);
    const price = bait.price * 5;
    const afford = game.coins >= price;
    const bx = x + w - 196;
    const by = rowY;
    ctx.fillStyle = afford ? "rgba(122,199,79,0.28)" : "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.roundRect(bx, by, 164, 40, 10);
    ctx.fill();
    ctx.strokeStyle = afford ? "#7ac74f" : "rgba(255,255,255,0.2)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, `Buy 5 · ${price}c`, bx + 82, by + 26, 16, afford ? GOLD : "rgba(246,236,216,0.5)", "center", 700);
    game.shopRows.push({ x: bx, y: by, w: 164, h: 40, baitId: bait.id, price });
    rowY += 52;
  }
}

// --- Day end ------------------------------------------------------------------------

export function drawDayEnd(ctx, game, time) {
  ctx.fillStyle = "rgba(6,12,22,0.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 600;
  const h = 470;
  const x = (VIEW.w - w) / 2;
  const y = 140;
  panel(ctx, x, y, w, h, 20);
  text(ctx, "Nightfall", x + w / 2, y + 62, 40, GOLD, "center", 700);
  text(ctx, "the lantern is lit, the lake keeps its secrets", x + w / 2, y + 94, 17, "rgba(246,236,216,0.8)", "center", 400);
  let rowY = y + 140;
  for (const species of SPECIES) {
    const entry = game.log[species.id];
    if (!entry || entry.count === 0) continue;
    const ghost = { species, id: 7, tailPhase: time * 5, pixels: 56, dir: 1 };
    drawFish(ctx, ghost, { x: x + 90, y: rowY - 8, pixels: 56, dir: 1 });
    text(ctx, `${species.name} × ${entry.count}`, x + 140, rowY, 19, INK);
    text(ctx, `best ${entry.bestKg.toFixed(2)} kg`, x + 380, rowY, 16, "rgba(246,236,216,0.75)", "left", 400);
    text(ctx, `${entry.worth}c`, x + w - 44, rowY, 19, GOLD, "right");
    rowY += 40;
  }
  if (game.caughtCount === 0) {
    text(ctx, "An empty creel — but what an evening.", x + w / 2, rowY + 10, 19, INK, "center", 400);
    rowY += 40;
  }
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(x + 40, rowY + 6);
  ctx.lineTo(x + w - 40, rowY + 6);
  ctx.stroke();
  text(ctx, `The day was worth ${game.dayWorth} coins`, x + w / 2, rowY + 48, 26, GOLD, "center", 700);
  const speciesFound = SPECIES.filter((s) => game.log[s.id]?.count > 0).length;
  text(ctx, `${game.caughtCount} fish · ${speciesFound} of ${SPECIES.length} species · press R for another evening`,
    x + w / 2, rowY + 82, 16.5, "rgba(246,236,216,0.85)", "center", 400);
  void lerp;
}
