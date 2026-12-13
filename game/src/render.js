// Drawing the lake: evening sky, mountains, water above and below, the
// dock and angler, species-true fish, line and bobber, and all the small
// effects (ripples, splashes, lantern glow, fireflies) that sell the mood.

import { VIEW, SURFACE_Y, DOCK, ZONES, bedYAt, skyAt } from "./world.js";
import { ROD_TIP } from "./angler.js";
import { clamp, lerp } from "./rng.js";

// --- Sky and shore ---------------------------------------------------------

export function drawSky(ctx, dayT, time, ambience) {
  const sky = skyAt(dayT);
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, SURFACE_Y);

  if (sky.stars > 0) {
    for (const s of ambience.stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + s.tw);
      ctx.globalAlpha = sky.stars * tw;
      ctx.fillStyle = "#eef2ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun with a warm halo, sinking toward the ridge.
  if (sky.sunAlpha > 0) {
    const halo = ctx.createRadialGradient(sky.sunX, sky.sunY, 8, sky.sunX, sky.sunY, 190);
    halo.addColorStop(0, "rgba(255,196,110,0.55)");
    halo.addColorStop(1, "rgba(255,196,110,0)");
    ctx.globalAlpha = sky.sunAlpha;
    ctx.fillStyle = halo;
    ctx.fillRect(sky.sunX - 200, sky.sunY - 200, 400, 400);
    ctx.fillStyle = sky.sun;
    ctx.beginPath();
    ctx.arc(sky.sunX, sky.sunY, 34, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Moon rising opposite, with a crescent shadow.
  if (sky.moonAlpha > 0) {
    const mx = 190;
    const my = lerp(240, 108, sky.moonAlpha);
    ctx.globalAlpha = sky.moonAlpha;
    const halo = ctx.createRadialGradient(mx, my, 6, mx, my, 110);
    halo.addColorStop(0, "rgba(200,218,255,0.4)");
    halo.addColorStop(1, "rgba(200,218,255,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(mx - 120, my - 120, 240, 240);
    ctx.fillStyle = "#eef2fa";
    ctx.beginPath();
    ctx.arc(mx, my, 25, 0, 6.29);
    ctx.fill();
    // Craters, softly shadowed.
    ctx.fillStyle = "rgba(160,176,200,0.5)";
    for (const [ox, oy, r] of [[-8, -6, 5], [7, 4, 4], [-2, 11, 3.4], [11, -11, 3]]) {
      ctx.beginPath();
      ctx.arc(mx + ox, my + oy, r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawRidge(ctx, dayT, 0.55, "#5a6d8c", 318, 46, 7);
  drawRidge(ctx, dayT, 0.8, "#3d506e", 368, 34, 13);
  drawPineShore(ctx, dayT);
}

function ridgeShade(hex, dayT) {
  // Ridges darken into silhouette as night comes.
  const dark = clamp(dayT * 1.15, 0, 0.82);
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - dark) + 10 * dark);
  const g = Math.round(((n >> 8) & 255) * (1 - dark) + 16 * dark);
  const b = Math.round((n & 255) * (1 - dark) + 32 * dark);
  return `rgb(${r},${g},${b})`;
}

function drawRidge(ctx, dayT, alpha, colour, baseY, amp, seedStep) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ridgeShade(colour, dayT);
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  for (let x = 0; x <= VIEW.w; x += 32) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seedStep)) * amp - Math.sin(x * 0.011 + seedStep * 2) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.w, SURFACE_Y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPineShore(ctx, dayT) {
  // A dark treeline hugging the far shore, denser to the right.
  ctx.fillStyle = ridgeShade("#2c4238", dayT);
  for (let i = 0; i < 46; i++) {
    const x = 560 + i * 16 + Math.sin(i * 12.9898) * 7;
    const h = 34 + ((i * 37) % 29);
    pineTree(ctx, x, SURFACE_Y + 2, h);
  }
  for (let i = 0; i < 12; i++) {
    const x = 18 + i * 15;
    pineTree(ctx, x, SURFACE_Y + 2, 26 + ((i * 23) % 20));
  }
}

function pineTree(ctx, x, baseY, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + h * 0.24, baseY - h * 0.45);
  ctx.lineTo(x + h * 0.13, baseY - h * 0.45);
  ctx.lineTo(x + h * 0.3, baseY);
  ctx.lineTo(x - h * 0.3, baseY);
  ctx.lineTo(x - h * 0.13, baseY - h * 0.45);
  ctx.lineTo(x - h * 0.24, baseY - h * 0.45);
  ctx.closePath();
  ctx.fill();
}

// --- Water -----------------------------------------------------------------

export function drawWater(ctx, dayT, time, ambience) {
  const sky = skyAt(dayT);
  const grad = ctx.createLinearGradient(0, SURFACE_Y, 0, VIEW.h);
  grad.addColorStop(0, sky.water);
  grad.addColorStop(0.45, sky.deep);
  grad.addColorStop(1, "#06121f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE_Y, VIEW.w, VIEW.h - SURFACE_Y);

  drawLightRays(ctx, dayT, time);
  drawLakeBed(ctx, dayT, time);
  drawWeedsAndRocks(ctx, time);

  // Sun/moon glitter path on the surface.
  const glitterX = sky.sunAlpha > 0.25 ? sky.sunX : 190;
  const glitterAlpha = Math.max(sky.sunAlpha, sky.moonAlpha * 0.8);
  if (glitterAlpha > 0) {
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const y = SURFACE_Y + 4 + i * 4.4;
      const spread = 26 + i * 3.4;
      const wob = Math.sin(time * 2.2 + i * 1.7) * spread * 0.5;
      const len = 14 + ((i * 29) % 34);
      ctx.globalAlpha = glitterAlpha * 0.34 * (1 - i / 46);
      ctx.fillStyle = sky.sunAlpha > 0.25 ? "#ffd9a0" : "#cfe0ff";
      ctx.fillRect(glitterX + wob - len / 2, y, len, 2.2);
    }
    ctx.restore();
  }

  // Surface wave line.
  ctx.strokeStyle = "rgba(230,244,255,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.w; x += 16) {
    const y = SURFACE_Y + Math.sin(x * 0.02 + time * 1.7) * 1.8 + Math.sin(x * 0.007 - time) * 1.4;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Ripples: expanding ellipses that fade.
  for (const r of ambience.ripples) {
    ctx.globalAlpha = clamp(0.5 - r.age * 0.32, 0, 0.5);
    ctx.strokeStyle = "#dff0ff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(r.x, SURFACE_Y + 2, r.r, r.r * 0.22, 0, 0, 6.29);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawLightRays(ctx, dayT, time) {
  const strength = clamp(1 - dayT * 1.25, 0, 1) * 0.16;
  if (strength <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    const x = 480 + i * 130 + Math.sin(time * 0.24 + i * 2.1) * 26;
    const grad = ctx.createLinearGradient(x, SURFACE_Y, x - 90, VIEW.h);
    grad.addColorStop(0, `rgba(255,214,150,${strength})`);
    grad.addColorStop(1, "rgba(255,214,150,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 22, SURFACE_Y);
    ctx.lineTo(x + 22, SURFACE_Y);
    ctx.lineTo(x - 30, VIEW.h);
    ctx.lineTo(x - 130, VIEW.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLakeBed(ctx, dayT, time) {
  ctx.fillStyle = dayT > 0.7 ? "#0a1a26" : "#14303c";
  ctx.beginPath();
  ctx.moveTo(0, VIEW.h);
  for (let x = 0; x <= VIEW.w; x += 40) ctx.lineTo(x, bedYAt(x));
  ctx.lineTo(VIEW.w, VIEW.h);
  ctx.closePath();
  ctx.fill();
  // Sand ripples catching the last light in the shallows.
  ctx.strokeStyle = "rgba(220,196,150,0.16)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = 360 + i * 34;
    const y = bedYAt(x) + 12 + (i % 3) * 9;
    ctx.beginPath();
    ctx.arc(x, y, 15, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  void time;
}

function drawWeedsAndRocks(ctx, time) {
  // Reed and weed beds in the shallows, swaying.
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const x = 352 + i * 8.5 + Math.sin(i * 7.3) * 4;
    const bed = bedYAt(x);
    const h = 74 + ((i * 41) % 66);
    const sway = Math.sin(time * 0.9 + i * 1.3) * 7;
    ctx.strokeStyle = i % 3 ? "rgba(46,102,74,0.85)" : "rgba(64,128,84,0.85)";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, bed);
    ctx.quadraticCurveTo(x + sway * 0.4, bed - h * 0.6, x + sway, bed - h);
    ctx.stroke();
  }
  // Cattails poking above the surface at the reed edge.
  for (let i = 0; i < 9; i++) {
    const x = 356 + i * 26 + Math.sin(i * 5.1) * 5;
    const top = SURFACE_Y - 44 - ((i * 31) % 26);
    ctx.strokeStyle = "#3d6b4a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE_Y + 26);
    ctx.quadraticCurveTo(x + 3, (top + SURFACE_Y) / 2, x + Math.sin(time + i) * 2.5, top);
    ctx.stroke();
    ctx.fillStyle = "#6e4a2c";
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(time + i) * 2.5, top + 13, 4.4, 15, 0, 0, 6.29);
    ctx.fill();
  }
  // Rocks around the deep hole.
  ctx.fillStyle = "#22384a";
  const rocks = [
    [948, 756, 58, 30], [1036, 770, 76, 36], [1148, 760, 64, 32], [1226, 776, 52, 26], [676, 726, 44, 22],
  ];
  for (const [x, y, w, h] of rocks) {
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, 0, Math.PI, 6.29);
    ctx.lineTo(x + w / 2, y + 8);
    ctx.lineTo(x - w / 2, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(180,210,230,0.14)";
    ctx.beginPath();
    ctx.ellipse(x - w * 0.14, y - h * 0.26, w * 0.24, h * 0.2, -0.4, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = "#22384a";
  }
  // A sunken log on the drop-off.
  ctx.save();
  ctx.translate(742, 728);
  ctx.rotate(-0.06);
  ctx.fillStyle = "#2c2620";
  ctx.beginPath();
  ctx.roundRect(-88, -11, 176, 22, 11);
  ctx.fill();
  ctx.fillStyle = "#453a2c";
  ctx.beginPath();
  ctx.ellipse(88, 0, 8, 11, 0, 0, 6.29);
  ctx.fill();
  ctx.restore();
}

// --- Dock, angler, lantern ---------------------------------------------------

export function drawDockAndAngler(ctx, dayT, time, cast, fightTension) {
  const sky = skyAt(dayT);
  // Dock posts and planks.
  ctx.fillStyle = "#4a3826";
  for (const px of [120, 196, 272, 322]) ctx.fillRect(px, DOCK.deckY, 13, 120);
  ctx.fillStyle = "#6e5136";
  ctx.fillRect(DOCK.x - 26, DOCK.deckY - 12, DOCK.endX - DOCK.x + 44, 13);
  ctx.strokeStyle = "rgba(30,20,12,0.5)";
  ctx.lineWidth = 1.6;
  for (let x = DOCK.x - 8; x < DOCK.endX + 16; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, DOCK.deckY - 12);
    ctx.lineTo(x, DOCK.deckY + 1);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,196,130,0.18)";
  ctx.fillRect(DOCK.x - 26, DOCK.deckY - 12, DOCK.endX - DOCK.x + 44, 3);

  drawLanternPost(ctx, sky, time);
  drawCreelAndBucket(ctx);
  drawAngler(ctx, time, cast, fightTension);
}

function drawLanternPost(ctx, sky, time) {
  const x = 322;
  ctx.fillStyle = "#3c2c1e";
  ctx.fillRect(x - 4, 318, 8, DOCK.deckY - 318);
  ctx.fillRect(x - 4, 318, 34, 6);
  const lx = x + 26;
  const ly = 348;
  if (sky.lantern > 0) {
    const flicker = 0.92 + Math.sin(time * 9) * 0.04 + Math.sin(time * 23) * 0.03;
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 240 * flicker);
    glow.addColorStop(0, `rgba(255,186,92,${0.5 * sky.lantern})`);
    glow.addColorStop(0.4, `rgba(255,150,70,${0.18 * sky.lantern})`);
    glow.addColorStop(1, "rgba(255,150,70,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 250, ly - 250, 500, 500);
    // Lantern light spilling on the water.
    ctx.globalAlpha = sky.lantern * 0.3;
    ctx.fillStyle = "#ffbe6a";
    for (let i = 0; i < 12; i++) {
      const y = SURFACE_Y + 5 + i * 5;
      const w = 30 + i * 7 + Math.sin(time * 3 + i * 2) * 9;
      ctx.fillRect(lx + 8 - w / 2, y, w, 2.4);
    }
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = "#2c2016";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, 324);
  ctx.lineTo(lx, ly - 15);
  ctx.stroke();
  ctx.fillStyle = "#2c2016";
  ctx.fillRect(lx - 10, ly - 16, 20, 5);
  ctx.fillRect(lx - 10, ly + 12, 20, 5);
  ctx.fillStyle = sky.lantern > 0.15 ? "#ffd98a" : "#8a97a8";
  ctx.beginPath();
  ctx.roundRect(lx - 8, ly - 11, 16, 23, 4);
  ctx.fill();
  if (sky.lantern > 0.15) {
    ctx.fillStyle = "#fff3d0";
    ctx.beginPath();
    ctx.ellipse(lx, ly + 2, 3.6, 6.5, 0, 0, 6.29);
    ctx.fill();
  }
}

function drawCreelAndBucket(ctx) {
  // Wicker creel beside the angler.
  const x = 168;
  const y = DOCK.deckY - 12;
  ctx.fillStyle = "#9a7444";
  ctx.beginPath();
  ctx.moveTo(x - 24, y);
  ctx.lineTo(x - 19, y - 34);
  ctx.lineTo(x + 19, y - 34);
  ctx.lineTo(x + 24, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,24,0.65)";
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 24 + i * 1.6, y - i * 8.5);
    ctx.lineTo(x + 24 - i * 1.6, y - i * 8.5);
    ctx.stroke();
  }
  ctx.strokeStyle = "#6e5136";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(x, y - 34, 17, Math.PI, 6.29);
  ctx.stroke();
  // Bait bucket.
  ctx.fillStyle = "#7a8894";
  ctx.beginPath();
  ctx.moveTo(206, y);
  ctx.lineTo(210, y - 26);
  ctx.lineTo(238, y - 26);
  ctx.lineTo(242, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#aebac4";
  ctx.fillRect(209, y - 29, 30, 5);
}

function drawAngler(ctx, time, cast, fightTension) {
  const x = DOCK.anglerX;
  const deckY = DOCK.deckY - 12;
  const breathe = Math.sin(time * 1.6) * 1.4;
  const lean = cast.phase === "charging" ? -cast.power * 7 : fightTension * 9;
  ctx.save();
  ctx.translate(x, deckY);
  // Legs in waders, boots on the planks.
  ctx.fillStyle = "#37424e";
  ctx.fillRect(-13, -58, 11, 52);
  ctx.fillRect(3, -58, 11, 52);
  ctx.fillStyle = "#26313c";
  ctx.fillRect(-16, -8, 17, 8);
  ctx.fillRect(1, -8, 17, 8);
  // Torso: waxed jacket, leaning into the work.
  ctx.save();
  ctx.translate(0, -56 + breathe * 0.3);
  ctx.rotate(lean * 0.012);
  ctx.fillStyle = "#7a4a2e";
  ctx.beginPath();
  ctx.roundRect(-17, -58, 36, 62, 10);
  ctx.fill();
  ctx.fillStyle = "#8f5a38";
  ctx.beginPath();
  ctx.roundRect(-17, -58, 36, 20, 10);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = "#b84a3c";
  ctx.fillRect(-9, -62, 22, 9);
  ctx.beginPath();
  ctx.moveTo(-8, -54);
  ctx.lineTo(2, -54);
  ctx.lineTo(-3 + Math.sin(time * 2.2) * 2, -30);
  ctx.closePath();
  ctx.fill();
  // Head and flat cap.
  ctx.fillStyle = "#e0aa7e";
  ctx.beginPath();
  ctx.arc(3, -74, 13, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#4e5a44";
  ctx.beginPath();
  ctx.ellipse(3, -84, 15, 7, 0, Math.PI, 6.29);
  ctx.fill();
  ctx.fillRect(8, -86, 17, 4.4);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = "#7a4a2e";
  ctx.lineCap = "round";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(8, -46);
  ctx.quadraticCurveTo(30, -38, 44, -26 + breathe);
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(2, -40);
  ctx.quadraticCurveTo(22, -26, 34, -14 + breathe);
  ctx.stroke();
  ctx.fillStyle = "#e0aa7e";
  ctx.beginPath();
  ctx.arc(45, -26 + breathe, 5.4, 0, 6.29);
  ctx.arc(35, -14 + breathe, 5, 0, 6.29);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  drawRod(ctx, cast, fightTension, time);
}

function drawRod(ctx, cast, fightTension, time) {
  const gripX = DOCK.anglerX + 44;
  const gripY = DOCK.deckY - 96;
  const bend = clamp(cast.rodBend + fightTension * 0.75, 0, 1.15);
  const tipX = ROD_TIP.x - bend * 26;
  const tipY = ROD_TIP.y + bend * 58 + Math.sin(time * 30) * fightTension * 1.6;
  ctx.strokeStyle = "#5a4030";
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gripX - 16, gripY + 12);
  ctx.lineTo(gripX + 6, gripY - 4);
  ctx.stroke();
  ctx.strokeStyle = "#9a7448";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(
    lerp(gripX, tipX, 0.55),
    lerp(gripY, tipY, 0.55) - 16 + bend * 30,
    tipX,
    tipY,
  );
  ctx.stroke();
  // Reel.
  ctx.fillStyle = "#c8b088";
  ctx.beginPath();
  ctx.arc(gripX + 2, gripY + 9, 7, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "#6e5a3c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gripX + 2, gripY + 9, 7, 0, 6.29);
  ctx.stroke();
  return { tipX, tipY };
}

// --- Line, bobber, lure ------------------------------------------------------

export function drawLineAndBobber(ctx, cast, fight, time) {
  const bend = clamp(cast.rodBend + (fight ? fight.tension * 0.75 : 0), 0, 1.15);
  const tipX = ROD_TIP.x - bend * 26;
  const tipY = ROD_TIP.y + bend * 58;
  const tension = fight ? fight.tension : cast.phase === "settled" ? 0.18 : 0.05;

  let endX;
  let endY;
  if (fight) {
    endX = fight.fish.x - fight.fish.dir * fight.fish.pixels * 0.42;
    endY = fight.fish.y - 2;
  } else if (cast.phase === "flying" || cast.phase === "settled") {
    endX = cast.bobber.x;
    endY = cast.bobber.y + cast.bobberDip;
  } else {
    endX = tipX + 26;
    endY = tipY + 44 + Math.sin(time * 1.8) * 3;
  }

  const sag = fight ? fight.lineSag() : cast.phase === "settled" ? 34 : 8;
  const hum = tension > 0.72 ? Math.sin(time * 46) * (tension - 0.72) * 7 : 0;
  ctx.strokeStyle = tension > 0.82 ? "rgba(255,120,90,0.95)" : "rgba(240,248,255,0.85)";
  ctx.lineWidth = tension > 0.6 ? 1.9 : 1.4;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + endX) / 2, (tipY + endY) / 2 + sag + hum, endX, endY);
  ctx.stroke();

  if (cast.phase === "flying" || cast.phase === "settled") {
    drawBobber(ctx, cast, time);
  }
  if (cast.phase === "settled" && !fight) {
    // Faint leader from bobber down to the lure, and the lure itself.
    ctx.strokeStyle = "rgba(220,238,255,0.35)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cast.bobber.x, SURFACE_Y + cast.bobberDip);
    ctx.lineTo(cast.lure.x, cast.lure.y);
    ctx.stroke();
    drawLure(ctx, cast.lure, time);
  }
}

function drawBobber(ctx, cast, time) {
  const bob = cast.phase === "settled" ? Math.sin(time * 2.4 + cast.bobber.x) * 2.2 : 0;
  const x = cast.bobber.x + (cast.bobberWobble > 0 ? Math.sin(time * 26) * cast.bobberWobble * 2.4 : 0);
  const y = cast.bobber.y + bob + cast.bobberDip;
  ctx.fillStyle = "#f4f0e6";
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#d84a3c";
  ctx.beginPath();
  ctx.arc(x, y, 8, Math.PI, 6.29);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2c2016";
  ctx.fillRect(x - 1.4, y - 15, 2.8, 8);
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.arc(x, y - 16, 3, 0, 6.29);
  ctx.fill();
}

export function drawLure(ctx, lure, time, baitId = "worm") {
  const { x, y } = lure;
  if (baitId === "glow") {
    const pulse = 0.75 + Math.sin(time * 4) * 0.25;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44 * pulse);
    glow.addColorStop(0, "rgba(150,255,190,0.55)");
    glow.addColorStop(1, "rgba(150,255,190,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 48, y - 48, 96, 96);
    ctx.fillStyle = "#b8ffd0";
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 4.6, 0.5, 0, 6.29);
    ctx.fill();
  } else if (baitId === "minnow") {
    ctx.fillStyle = "#c8d6e2";
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 4, Math.sin(time * 6) * 0.24, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = "#8aa4ba";
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x - 17, y - 5 + Math.sin(time * 9) * 2);
    ctx.lineTo(x - 17, y + 5 - Math.sin(time * 9) * 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = "#c96a7a";
    ctx.lineWidth = 3.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const px = x - 8 + i * 4;
      const py = y + Math.sin(time * 3.4 + i * 1.4) * 3.4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Hook glint.
  ctx.strokeStyle = "rgba(230,240,248,0.9)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x + 3, y + 5, 4, 0.4, 4.4);
  ctx.stroke();
}

// Dotted cast preview with the landing ring and zone name.
export function drawAimPreview(ctx, cast, rodCast, time) {
  const { points, x } = cast.previewLanding(rodCast);
  ctx.fillStyle = "rgba(255,240,210,0.85)";
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, 6.29);
    ctx.fill();
  }
  const pulse = 1 + Math.sin(time * 5) * 0.12;
  ctx.strokeStyle = "rgba(255,217,138,0.95)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, SURFACE_Y + 3, 30 * pulse, 8 * pulse, 0, 0, 6.29);
  ctx.stroke();
  const zone = ZONES.find((z) => x >= z.from && x < z.to) ?? ZONES[ZONES.length - 1];
  ctx.font = "600 19px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(16,28,44,0.55)";
  const label = zone.name;
  const w = ctx.measureText(label).width + 26;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, SURFACE_Y - 52, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = "#ffe9c4";
  ctx.fillText(label, x, SURFACE_Y - 31);
}

// --- Fish art ----------------------------------------------------------------
// One painter per body plan so each species reads as itself at a glance.

export function drawFish(ctx, fish, opts = {}) {
  const s = fish.species;
  const len = opts.pixels ?? fish.pixels;
  const dir = opts.dir ?? fish.dir;
  const wag = Math.sin(fish.tailPhase) * 0.16;
  ctx.save();
  ctx.translate(opts.x ?? fish.x, opts.y ?? fish.y);
  ctx.scale(dir, 1);
  if (opts.tilt) ctx.rotate(opts.tilt);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  const painter = BODY_PAINTERS[s.body] ?? BODY_PAINTERS.torpedo;
  painter(ctx, s, len, wag, fish);
  ctx.restore();
}

function bodyGradient(ctx, s, h) {
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, s.back);
  grad.addColorStop(0.52, s.flank);
  grad.addColorStop(1, s.belly);
  return grad;
}

function fishEye(ctx, x, y, r = 3.2) {
  ctx.fillStyle = "#f4f0e0";
  ctx.beginPath();
  ctx.arc(x, y, r + 1.1, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#16202c";
  ctx.beginPath();
  ctx.arc(x + r * 0.3, y, r, 0, 6.29);
  ctx.fill();
}

function tailFin(ctx, s, x, size, wag, forked = true) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(wag);
  ctx.fillStyle = s.fin;
  ctx.globalAlpha *= 0.92;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-size * 0.7, -size * 0.72, -size, -size * (forked ? 0.86 : 0.5));
  ctx.quadraticCurveTo(-size * 0.62, 0, -size, size * (forked ? 0.86 : 0.5));
  ctx.quadraticCurveTo(-size * 0.7, size * 0.72, 0, 0);
  ctx.fill();
  ctx.restore();
}

const BODY_PAINTERS = {
  deep(ctx, s, len, wag) {
    const h = len * 0.52;
    tailFin(ctx, s, -len * 0.4, len * 0.3, wag);
    // Spiny dorsal.
    ctx.fillStyle = s.back;
    ctx.beginPath();
    ctx.moveTo(-len * 0.3, -h * 0.34);
    for (let i = 0; i <= 6; i++) {
      const x = -len * 0.3 + (i / 6) * len * 0.52;
      ctx.lineTo(x, -h * 0.52 - (i % 2 ? 3 : 8));
    }
    ctx.lineTo(len * 0.24, -h * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = bodyGradient(ctx, s, h);
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.46, h / 2, 0, 0, 6.29);
    ctx.fill();
    // Vertical bars.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.46, h / 2, 0, 0, 6.29);
    ctx.clip();
    ctx.fillStyle = "rgba(52,64,30,0.5)";
    for (let i = 0; i < s.bars; i++) {
      const x = -len * 0.3 + i * len * 0.14;
      ctx.beginPath();
      ctx.ellipse(x, 0, len * 0.045, h * 0.52, 0.12, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
    // Orange pelvic fin and gill curve.
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.ellipse(len * 0.05, h * 0.34, len * 0.13, h * 0.16, 0.7, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = "rgba(40,50,26,0.55)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(len * 0.26, 0, h * 0.34, -1.1, 1.1);
    ctx.stroke();
    fishEye(ctx, len * 0.33, -h * 0.14, len * 0.045);
  },

  torpedo(ctx, s, len, wag, fish) {
    const h = len * 0.3;
    tailFin(ctx, s, -len * 0.42, len * 0.28, wag);
    ctx.fillStyle = s.fin;
    ctx.beginPath(); // dorsal
    ctx.moveTo(-len * 0.08, -h * 0.42);
    ctx.quadraticCurveTo(len * 0.04, -h * 0.95, len * 0.16, -h * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = bodyGradient(ctx, s, h);
    ctx.beginPath();
    ctx.moveTo(-len * 0.46, 0);
    ctx.quadraticCurveTo(-len * 0.1, -h * 0.62, len * 0.3, -h * 0.34);
    ctx.quadraticCurveTo(len * 0.5, -h * 0.08, len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.5, h * 0.14, len * 0.3, h * 0.36);
    ctx.quadraticCurveTo(-len * 0.1, h * 0.6, -len * 0.46, 0);
    ctx.fill();
    if (s.stripe) {
      ctx.strokeStyle = s.stripe;
      ctx.globalAlpha *= 0.75;
      ctx.lineWidth = h * 0.22;
      ctx.beginPath();
      ctx.moveTo(-len * 0.4, h * 0.04);
      ctx.quadraticCurveTo(0, -h * 0.06, len * 0.42, h * 0.02);
      ctx.stroke();
      ctx.globalAlpha /= 0.75;
    }
    if (s.speckles) {
      ctx.fillStyle = "rgba(38,52,44,0.65)";
      for (let i = 0; i < 26; i++) {
        const x = -len * 0.4 + ((i * 37 + fish.id * 11) % 100) / 100 * len * 0.82;
        const y = -h * 0.36 + ((i * 53 + fish.id * 7) % 100) / 100 * h * 0.62;
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, 6.29);
        ctx.fill();
      }
    }
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.ellipse(len * 0.16, h * 0.3, len * 0.1, h * 0.2, 0.8, 0, 6.29);
    ctx.fill();
    fishEye(ctx, len * 0.38, -h * 0.12, len * 0.036);
  },

  pike(ctx, s, len, wag, fish) {
    const h = len * 0.2;
    tailFin(ctx, s, -len * 0.44, len * 0.24, wag);
    ctx.fillStyle = bodyGradient(ctx, s, h);
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, 0);
    ctx.quadraticCurveTo(-len * 0.15, -h * 0.66, len * 0.18, -h * 0.5);
    // Duckbill snout: long, flat, slightly upturned jaw.
    ctx.lineTo(len * 0.52, -h * 0.2);
    ctx.quadraticCurveTo(len * 0.56, -h * 0.05, len * 0.52, h * 0.02);
    ctx.lineTo(len * 0.2, h * 0.3);
    ctx.quadraticCurveTo(-len * 0.15, h * 0.62, -len * 0.48, 0);
    ctx.fill();
    // Pale bean spots.
    ctx.fillStyle = s.spots;
    ctx.globalAlpha *= 0.8;
    for (let i = 0; i < 30; i++) {
      const x = -len * 0.44 + ((i * 41 + fish.id * 13) % 100) / 100 * len * 0.72;
      const y = -h * 0.34 + ((i * 59) % 100) / 100 * h * 0.68;
      ctx.beginPath();
      ctx.ellipse(x, y, 3.4, 2, 0.3, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha /= 0.8;
    // Fins set far back, pike-style.
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.ellipse(-len * 0.3, -h * 0.52, len * 0.1, h * 0.42, -0.5, 0, 6.29);
    ctx.ellipse(-len * 0.3, h * 0.52, len * 0.1, h * 0.42, 0.5, 0, 6.29);
    ctx.fill();
    // Jaw line with a hint of teeth.
    ctx.strokeStyle = "rgba(30,42,28,0.7)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(len * 0.52, h * 0.02);
    ctx.lineTo(len * 0.24, h * 0.14);
    ctx.stroke();
    fishEye(ctx, len * 0.3, -h * 0.3, len * 0.032);
  },

  catfish(ctx, s, len, wag) {
    const h = len * 0.34;
    tailFin(ctx, s, -len * 0.42, len * 0.26, wag, false);
    ctx.fillStyle = bodyGradient(ctx, s, h);
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, 0);
    ctx.quadraticCurveTo(-len * 0.1, -h * 0.5, len * 0.22, -h * 0.52);
    ctx.quadraticCurveTo(len * 0.52, -h * 0.4, len * 0.52, 0);
    ctx.quadraticCurveTo(len * 0.52, h * 0.42, len * 0.2, h * 0.5);
    ctx.quadraticCurveTo(-len * 0.12, h * 0.48, -len * 0.48, 0);
    ctx.fill();
    // Long anal fin ribbon.
    ctx.fillStyle = s.fin;
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.moveTo(-len * 0.44, h * 0.1);
    ctx.quadraticCurveTo(-len * 0.05, h * 0.72, len * 0.14, h * 0.42);
    ctx.quadraticCurveTo(-len * 0.1, h * 0.34, -len * 0.44, h * 0.1);
    ctx.fill();
    ctx.globalAlpha /= 0.85;
    // Whiskers: two long, two short.
    ctx.strokeStyle = "#d8dee6";
    ctx.lineCap = "round";
    for (const [lenW, droop, w] of [[0.34, 0.5, 2.6], [0.2, 0.75, 2]]) {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(len * 0.48, h * 0.08);
      ctx.quadraticCurveTo(len * (0.48 + lenW * 0.6), h * droop * 0.5, len * (0.48 + lenW), h * droop);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(len * 0.48, -h * 0.02);
      ctx.quadraticCurveTo(len * (0.48 + lenW * 0.55), -h * 0.3, len * (0.48 + lenW * 0.85), -h * 0.16);
      ctx.stroke();
    }
    ctx.fillStyle = s.fin;
    ctx.beginPath();
    ctx.ellipse(len * 0.2, h * 0.36, len * 0.11, h * 0.2, 0.9, 0, 6.29);
    ctx.fill();
    fishEye(ctx, len * 0.38, -h * 0.2, len * 0.03);
  },

  koi(ctx, s, len, wag, fish) {
    const h = len * 0.36;
    // Flowing tail, translucent.
    ctx.save();
    ctx.translate(-len * 0.4, 0);
    ctx.rotate(wag * 1.2);
    ctx.fillStyle = s.fin;
    ctx.globalAlpha *= 0.75;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-len * 0.3, -h * 0.85, -len * 0.42, -h * 0.7);
    ctx.quadraticCurveTo(-len * 0.26, 0, -len * 0.42, h * 0.7);
    ctx.quadraticCurveTo(-len * 0.3, h * 0.85, 0, 0);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = bodyGradient(ctx, s, h);
    ctx.beginPath();
    ctx.moveTo(-len * 0.46, 0);
    ctx.quadraticCurveTo(-len * 0.08, -h * 0.66, len * 0.28, -h * 0.42);
    ctx.quadraticCurveTo(len * 0.52, -h * 0.1, len * 0.52, h * 0.06);
    ctx.quadraticCurveTo(len * 0.3, h * 0.48, -len * 0.08, h * 0.58);
    ctx.quadraticCurveTo(-len * 0.36, h * 0.4, -len * 0.46, 0);
    ctx.fill();
    // Gilded patches, seeded per fish so each koi is its own.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(len * 0.02, 0, len * 0.47, h * 0.56, 0, 0, 6.29);
    ctx.clip();
    ctx.fillStyle = s.patches;
    for (let i = 0; i < 5; i++) {
      const x = -len * 0.34 + ((i * 47 + fish.id * 29) % 100) / 100 * len * 0.78;
      const y = -h * 0.3 + ((i * 61 + fish.id * 17) % 100) / 100 * h * 0.55;
      ctx.beginPath();
      ctx.ellipse(x, y, len * (0.09 + (i % 3) * 0.035), h * 0.3, i * 0.7, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
    // Flowing pectoral fin and small barbels.
    ctx.fillStyle = s.fin;
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.ellipse(len * 0.18, h * 0.42, len * 0.16, h * 0.2, 0.9 + wag, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha /= 0.8;
    ctx.strokeStyle = "#e8dcc2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len * 0.5, h * 0.12);
    ctx.quadraticCurveTo(len * 0.58, h * 0.3, len * 0.56, h * 0.44);
    ctx.stroke();
    fishEye(ctx, len * 0.4, -h * 0.14, len * 0.034);
  },

  eel(ctx, s, len, wag, fish) {
    const h = len * 0.13;
    const wave = fish.tailPhase;
    if (s.glow) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.62);
      glow.addColorStop(0, "rgba(150,200,255,0.28)");
      glow.addColorStop(1, "rgba(150,200,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-len * 0.65, -len * 0.4, len * 1.3, len * 0.8);
      ctx.restore();
    }
    // Ribbon body following a travelling sine.
    ctx.fillStyle = bodyGradient(ctx, s, h * 2);
    ctx.beginPath();
    const segments = 16;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = lerp(len * 0.5, -len * 0.5, t);
      const y = Math.sin(wave - t * 5.2) * h * (0.4 + t * 1.5);
      const thick = h * (1 - t * 0.72) * (t < 0.08 ? 0.7 + t * 3.4 : 1);
      if (i === 0) ctx.moveTo(x, y - thick / 2);
      else ctx.lineTo(x, y - thick / 2);
    }
    for (let i = segments; i >= 0; i--) {
      const t = i / segments;
      const x = lerp(len * 0.5, -len * 0.5, t);
      const y = Math.sin(wave - t * 5.2) * h * (0.4 + t * 1.5);
      const thick = h * (1 - t * 0.72) * (t < 0.08 ? 0.7 + t * 3.4 : 1);
      ctx.lineTo(x, y + thick / 2);
    }
    ctx.closePath();
    ctx.fill();
    // Silver lateral line.
    ctx.strokeStyle = "rgba(230,244,255,0.8)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = lerp(len * 0.48, -len * 0.48, t);
      const y = Math.sin(wave - t * 5.2) * h * (0.4 + t * 1.5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    fishEye(ctx, len * 0.42, -h * 0.2, len * 0.026);
  },

  boot(ctx, s, len, wag) {
    ctx.save();
    ctx.rotate(0.5 + wag * 0.4);
    ctx.fillStyle = s.flank;
    ctx.beginPath();
    ctx.moveTo(-len * 0.16, -len * 0.42);
    ctx.lineTo(len * 0.14, -len * 0.42);
    ctx.lineTo(len * 0.16, len * 0.08);
    ctx.quadraticCurveTo(len * 0.44, len * 0.16, len * 0.46, len * 0.3);
    ctx.lineTo(len * 0.46, len * 0.4);
    ctx.lineTo(-len * 0.16, len * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = s.back;
    ctx.fillRect(-len * 0.16, -len * 0.42, len * 0.3, len * 0.1);
    ctx.fillStyle = "#33261a";
    ctx.fillRect(-len * 0.18, len * 0.38, len * 0.66, len * 0.09);
    ctx.strokeStyle = "rgba(220,200,170,0.7)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-len * 0.08, -len * 0.2 + i * len * 0.12);
      ctx.lineTo(len * 0.08, -len * 0.14 + i * len * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  },
};

// Splashes and bubbles above the fish layer.
export function drawEffects(ctx, ambience) {
  for (const b of ambience.bubbles) {
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#dff2ff";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, 6.29);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const s of ambience.splashes) {
    ctx.globalAlpha = clamp(0.9 - s.age, 0, 0.9);
    ctx.fillStyle = "#eaf6ff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFireflies(ctx, dayT, time, ambience) {
  const alpha = clamp((dayT - 0.58) / 0.2, 0, 1);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const f of ambience.fireflies) {
    const blink = Math.max(0, Math.sin(time * 1.7 + f.phase * 3)) ** 3;
    if (blink < 0.05) continue;
    const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10);
    glow.addColorStop(0, `rgba(255,240,160,${0.85 * alpha * blink})`);
    glow.addColorStop(1, "rgba(255,240,160,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(f.x - 11, f.y - 11, 22, 22);
  }
  ctx.restore();
}
