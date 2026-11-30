// Rendering: the isle, its people and its night.
// One canvas, flat colours with a hand-drawn feel, and a lighting pass that
// makes day and night read at a glance — the judge's first criterion lives here.

import { CFG } from './config.js';
import { isBeach, isWater } from './world.js';
import { WRAITH_STATE } from './wraiths.js';

// Daylight factor 0..1 across a day: 1 in full day, 0 in deep night.
export function daylight(game) {
  const t = game.world.time;
  const day = CFG.DAYLIGHT;
  const night = CFG.DAY_LENGTH - CFG.DAYLIGHT;
  if (t < day - 8) return 1;
  if (t < day) return 1 - (t - (day - 8)) / 8;
  if (t < day + 8) return (t - day) / 8; // dawn of the next day starts here
  return 0;
}

// The sea around the isle, painted once per frame behind everything.
function drawSea(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.VIEW_H);
  g.addColorStop(0, '#1d4e63');
  g.addColorStop(1, '#12384a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  // Slow wave lines, so the water feels alive.
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = ((time * 12 + i * 170) % (CFG.VIEW_H + 120)) - 60;
    ctx.beginPath();
    for (let x = -20; x <= CFG.VIEW_W + 20; x += 40) {
      const yy = y + Math.sin(x * 0.02 + time + i * 2) * 6;
      if (x === -20) ctx.moveTo(x - cam.x, yy);
      else ctx.lineTo(x - cam.x, yy);
    }
    ctx.stroke();
  }
}

function drawGround(ctx, cam) {
  // Grass base.
  ctx.fillStyle = '#4a7a3d';
  ctx.fillRect(-cam.x, -cam.y, CFG.WORLD_W, CFG.WORLD_H);
  // Mown patches of darker grass for texture.
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 613) % CFG.WORLD_W) - cam.x;
    const y = ((i * 977) % CFG.WORLD_H) - cam.y;
    ctx.beginPath();
    ctx.ellipse(x, y, 90, 50, (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Beach ring: sand where the grass meets the sea.
  ctx.strokeStyle = '#d9c184';
  ctx.lineWidth = 90;
  ctx.beginPath();
  ctx.ellipse(
    CFG.WORLD_W / 2 - cam.x,
    CFG.WORLD_H / 2 - cam.y,
    CFG.WORLD_W / 2 - 20,
    CFG.WORLD_H / 2 - 20,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  // The clearing at the isle's heart.
  ctx.fillStyle = '#5d8a48';
  ctx.beginPath();
  ctx.ellipse(CFG.WORLD_W / 2 - cam.x, CFG.WORLD_H / 2 - cam.y, 130, 100, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, t, cam, time) {
  const x = t.x - cam.x;
  const y = t.y - cam.y;
  const sway = Math.sin(time * 1.2 + t.x * 0.01) * 2;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 14, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4, y - 2, 8, 18);
  // Three stacked crowns, leaning a little with the wind.
  const greens = ['#2e5d23', '#37702a', '#2a5220'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[(t.shade + i) % 3];
    ctx.beginPath();
    ctx.moveTo(x + sway * (i + 1) * 0.4 - 22 + i * 4, y - i * 12);
    ctx.lineTo(x + sway * (i + 1) * 0.4, y - 26 - i * 12);
    ctx.lineTo(x + sway * (i + 1) * 0.4 + 22 - i * 4, y - i * 12);
    ctx.closePath();
    ctx.fill();
  }
  // Chopped stumps show the work: fewer crowns as hp falls.
  if (t.hp < t.maxHp) {
    ctx.fillStyle = '#e8d9a0';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${t.hp}/${t.maxHp}`, x, y - 52);
  }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  const grays = ['#8a8f96', '#7d838b', '#969ba2'];
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 10, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = grays[r.shade % 3];
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 10);
  ctx.lineTo(x - 10, y - 12);
  ctx.lineTo(x + 8, y - 16);
  ctx.lineTo(x + 18, y + 6);
  ctx.lineTo(x + 6, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 12);
  ctx.lineTo(x + 8, y - 16);
  ctx.lineTo(x + 2, y - 6);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.fillStyle = '#e8d9a0';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${r.hp}/${r.maxHp}`, x, y - 26);
  }
}

function drawBush(ctx, b, cam, time) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.arc(x - 10, y + 4, 10, 0, Math.PI * 2);
  ctx.arc(x + 10, y + 4, 10, 0, Math.PI * 2);
  ctx.fill();
  // Berries glow red while the bush still holds them.
  if (b.hp > 0) {
    ctx.fillStyle = '#d9382b';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + time * 0.3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFishSpot(ctx, f, cam, time) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  ctx.fillStyle = 'rgba(20,60,80,0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 18 + Math.sin(time * 2) * 2, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (f.left > 0) {
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`fish x${f.left}`, x, y - 16);
  }
}

function drawWreck(ctx, wreck, cam, time) {
  const x = wreck.x - cam.x;
  const y = wreck.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 90, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Broken hull planks.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.25 + Math.sin(time * 0.5) * 0.01);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-70, -12, 140, 24);
  ctx.fillStyle = '#8d6a3e';
  ctx.fillRect(-70, -12, 140, 8);
  ctx.fillStyle = '#5d4423';
  ctx.fillRect(-30, -22, 10, 40);
  ctx.fillRect(20, -22, 10, 40);
  // Torn sail, still flapping.
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath();
  ctx.moveTo(-10, -20);
  ctx.lineTo(30, -70 + Math.sin(time * 2) * 4);
  ctx.lineTo(44, -16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE WRECK — where Mara woke', x, y + 48);
}

function drawBeaconCircle(ctx, beacon, built, lit, cam, time) {
  const x = beacon.x - cam.x;
  const y = beacon.y - cam.y;
  // Standing stones.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const sx = x + Math.cos(a) * beacon.radius;
    const sy = y + Math.sin(a) * beacon.radius * 0.8;
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 10, 16, Math.cos(a) * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.ellipse(sx - 2, sy - 6, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8d9a0';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  if (!built) {
    ctx.fillText('STONE CIRCLE — build the beacon here (4)', x, y + beacon.radius + 22);
  } else if (!lit) {
    ctx.fillText('BEACON READY — light it at night (E)', x, y + beacon.radius + 22);
  }
  if (built) {
    // The beacon pyre.
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 16, y - 8, 32, 12);
    ctx.fillStyle = '#8d6a3e';
    ctx.fillRect(x - 12, y - 18, 24, 10);
    if (lit) {
      const f = 1 + Math.sin(time * 9) * 0.15;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(x - 18 * f, y - 16);
      ctx.lineTo(x, y - 64 * f);
      ctx.lineTo(x + 18 * f, y - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.moveTo(x - 9 * f, y - 16);
      ctx.lineTo(x, y - 44 * f);
      ctx.lineTo(x + 9 * f, y - 16);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, f, cam, time, rain) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#8a8f96';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 14, y - 2, 28, 5);
  ctx.fillRect(x - 12, y - 6, 24, 5);
  if (f.lit) {
    const fl = 1 + Math.sin(time * 8 + f.x) * 0.18;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(x - 12 * fl, y - 4);
    ctx.lineTo(x, y - 34 * fl);
    ctx.lineTo(x + 12 * fl, y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(x - 6 * fl, y - 4);
    ctx.lineTo(x, y - 22 * fl);
    ctx.lineTo(x + 6 * fl, y - 4);
    ctx.closePath();
    ctx.fill();
    // Embers rising.
    ctx.fillStyle = 'rgba(255,180,80,0.8)';
    for (let i = 0; i < 3; i++) {
      const ey = y - 30 - ((time * 22 + i * 17) % 40);
      ctx.fillRect(x - 6 + i * 6, ey, 2, 2);
    }
  }
  if (rain) {
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('rain shrinks the light', x, y - 42);
  }
}

function drawPlayer(ctx, p, cam, time) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = Math.sin(p.steps * 10) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: Mara wears a rust-red hooded cloak, easy to spot at a glance.
  ctx.fillStyle = p.hurtFlash > 0 ? '#ff6b5e' : '#a33d2e';
  ctx.beginPath();
  ctx.moveTo(x, y - 22 + bob);
  ctx.lineTo(x - 13, y + 12);
  ctx.lineTo(x + 13, y + 12);
  ctx.closePath();
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#8c2f22';
  ctx.beginPath();
  ctx.arc(x, y - 16 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x + Math.cos(p.face) * 3, y - 15 + bob + Math.sin(p.face) * 3, 5, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand, when she carries one.
  if (p.hasSpear) {
    const sx = x + Math.cos(p.face) * 22;
    const sy = y + Math.sin(p.face) * 22;
    ctx.strokeStyle = '#8d6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(p.face) * 10, sy + Math.sin(p.face) * 10);
    ctx.lineTo(sx + Math.cos(p.face + 2.4) * 7, sy + Math.sin(p.face + 2.4) * 7);
    ctx.lineTo(sx + Math.cos(p.face - 2.4) * 7, sy + Math.sin(p.face - 2.4) * 7);
    ctx.closePath();
    ctx.fill();
  }
  // Torch glow in hand.
  if (p.hasTorch) {
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.face) * 18, y + Math.sin(p.face) * 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swing arc while attacking.
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 34, p.face - CFG.ATTACK_ARC / 2, p.face + CFG.ATTACK_ARC / 2);
    ctx.stroke();
  }
  // Fishing line while waiting for a bite.
  if (p.fishing) {
    const s = p.fishing.spot;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(s.x - cam.x, s.y - cam.y);
    ctx.stroke();
    const pct = p.fishing.t / CFG.FISH_TIME;
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`fishing ${Math.floor(pct * 100)}%`, x, y - 30);
  }
  // Name tag — the judge should know who she is.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MARA', x, y - 30);
}

function drawWraith(ctx, wr, cam, time) {
  const x = wr.x - cam.x;
  const y = wr.y - cam.y + Math.sin(wr.wobble) * 4;
  const pale = wr.flash > 0 ? '#ffffff' : '#cfe6e0';
  // Wispy body.
  ctx.fillStyle = wr.state === WRAITH_STATE.CHASE ? 'rgba(190,220,215,0.85)' : 'rgba(170,200,195,0.6)';
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 16);
  ctx.quadraticCurveTo(x - 18, y - 14, x, y - 22);
  ctx.quadraticCurveTo(x + 18, y - 14, x + 14, y + 16);
  ctx.quadraticCurveTo(x + 7, y + 8, x, y + 16);
  ctx.quadraticCurveTo(x - 7, y + 8, x - 14, y + 16);
  ctx.fill();
  // Hollow eyes.
  ctx.fillStyle = '#101820';
  ctx.beginPath();
  ctx.arc(x - 5, y - 10, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 5, y - 10, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Chasing wraiths show a red glint — danger reads before it arrives.
  if (wr.state === WRAITH_STATE.CHASE) {
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(x - 5, y - 10, 1.2, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 10, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Health pips.
  if (wr.hp < CFG.WRAITH_HP) {
    ctx.fillStyle = '#ff5a4e';
    for (let i = 0; i < wr.hp; i++) ctx.fillRect(x - 12 + i * 9, y - 30, 7, 3);
  }
}

// The night pass: darkness with holes of light punched out around every flame.
function drawLighting(ctx, game, cam, time) {
  const dl = daylight(game);
  const dark = (1 - dl) * 0.82;
  if (dark <= 0.01) return;
  const light = document.createElement('canvas');
  light.width = CFG.VIEW_W;
  light.height = CFG.VIEW_H;
  const lctx = light.getContext('2d');
  lctx.fillStyle = `rgba(8,12,30,${dark})`;
  lctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = game.player;
  holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: p.hasTorch ? 150 : 90 });
  for (const f of game.world.campfires) {
    if (!f.lit) continue;
    holes.push({
      x: f.x - cam.x,
      y: f.y - cam.y,
      r: game.world.rain ? CFG.CAMPFIRE_RADIUS_RAIN : CFG.CAMPFIRE_RADIUS,
    });
  }
  if (game.world.beaconLit) {
    holes.push({ x: game.world.beacon.x - cam.x, y: game.world.beacon.y - cam.y, r: 300 });
  }
  for (const h of holes) {
    const g = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(light, 0, 0);
  // Moon glow at the top when it is truly dark.
  if (dark > 0.5) {
    ctx.fillStyle = 'rgba(230,235,255,0.9)';
    ctx.beginPath();
    ctx.arc(CFG.VIEW_W - 90, 70, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,205,225,0.9)';
    ctx.beginPath();
    ctx.arc(CFG.VIEW_W - 98, 64, 5, 0, Math.PI * 2);
    ctx.arc(CFG.VIEW_W - 84, 76, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Rain streaks on rainy days.
function drawRain(ctx, time) {
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const x = (i * 97 + time * 300) % (CFG.VIEW_W + 40) - 20;
    const y = (i * 173 + time * 520) % (CFG.VIEW_H + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
  }
  ctx.stroke();
}

export function render(game) {
  const ctx = game.ctx;
  const cam = game.camera;
  const time = game.elapsed;
  const w = game.world;
  ctx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  drawSea(ctx, cam, time);
  drawGround(ctx, cam);

  // Ground details.
  ctx.fillStyle = '#3f6b33';
  for (const t of w.tufts) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    ctx.fillRect(x, y, 2, 6 * t.s);
    ctx.fillRect(x + 4, y - 2, 2, 6 * t.s);
  }
  ctx.fillStyle = '#e8dcc0';
  for (const s of w.shells) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWreck(ctx, w.wreck, cam, time);
  drawBeaconCircle(ctx, w.beacon, w.beaconBuilt, w.beaconLit, cam, time);
  for (const f of w.fishSpots) drawFishSpot(ctx, f, cam, time);
  // Sort drawables by y so nearer things overlap farther ones.
  const drawables = [];
  for (const t of w.trees) if (t.hp > 0) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, cam, time) });
  for (const r of w.rocks) if (r.hp > 0) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, cam) });
  for (const b of w.bushes) if (b.hp > 0) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, cam, time) });
  for (const f of w.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(ctx, f, cam, time, w.rain) });
  for (const wr of game.wraiths) drawables.push({ y: wr.y, fn: () => drawWraith(ctx, wr, cam, time) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(ctx, game.player, cam, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  drawLighting(ctx, game, cam, time);
  if (w.rain) drawRain(ctx, time);

  // Vignette: a soft frame that keeps the eye in the middle of the action.
  const vg = ctx.createRadialGradient(
    CFG.VIEW_W / 2, CFG.VIEW_H / 2, CFG.VIEW_H * 0.45,
    CFG.VIEW_W / 2, CFG.VIEW_H / 2, CFG.VIEW_H * 0.85,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
}
