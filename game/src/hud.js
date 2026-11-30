// HUD: everything Mara needs to read at a glance, in the same art as the world —
// health and hunger bars, the day dial, the inventory, the craft menu,
// messages, and the title / game-over / win screens.

import { CFG } from './config.js';
import { craftMenu } from './crafting.js';
import { daylight } from './render.js';

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2f38';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

export function drawHUD(game) {
  const ctx = game.ctx;
  const p = game.player;
  const w = game.world;

  // Top bar: day + sun/moon dial, health, hunger.
  panel(ctx, 12, 10, 560, 54);
  const dl = daylight(game);
  const isNight = game.isNight;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`DAY ${w.day} / ${CFG.DAYS_TO_SURVIVE}`, 24, 32);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '13px sans-serif';
  ctx.fillText(isNight ? 'NIGHT — the Drowners are out' : 'DAYLIGHT — gather while you can', 24, 52);
  // Sun/moon dial: a small arc showing where the day stands.
  const cx = 400;
  const cy = 38;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 16, Math.PI, 0);
  ctx.stroke();
  const prog = w.time / CFG.DAY_LENGTH;
  const ax = cx + Math.cos(Math.PI * (1 - prog)) * 16;
  const ay = cy - Math.sin(Math.PI * prog) * 16;
  ctx.fillStyle = isNight ? '#dfe6ff' : '#ffd76a';
  ctx.beginPath();
  ctx.arc(ax, ay, 7, 0, Math.PI * 2);
  ctx.fill();
  if (w.rain) {
    ctx.fillStyle = '#9fc4e8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('RAIN', 440, 34);
  }

  bar(ctx, 590, 16, 220, 18, p.hp / CFG.PLAYER_MAX_HP, p.hp < 30 ? '#e0483e' : '#5cb85c', `HP ${Math.ceil(p.hp)}`);
  bar(ctx, 590, 40, 220, 18, p.hunger / CFG.PLAYER_MAX_HUNGER, p.hunger < 30 ? '#e08a3e' : '#e0a83e', `FOOD ${Math.ceil(p.hunger)}`);

  // Wraith count at night, so the threat is counted before it arrives.
  if (isNight && game.wraiths.length > 0) {
    panel(ctx, CFG.VIEW_W - 210, 10, 198, 30);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DROWNERS: ${game.wraiths.length}`, CFG.VIEW_W - 111, 30);
  }

  // Bottom-left: inventory, one slot per resource.
  const inv = p.inv;
  const slots = [
    ['Wood', inv.wood, '#a9803e'],
    ['Stone', inv.stone, '#9aa0a8'],
    ['Berry', inv.berry, '#d9382b'],
    ['Fish', inv.fish, '#7fb3d5'],
    ['Cooked', inv.cooked, '#e08a3e'],
    ['Torch', p.hasTorch ? 1 : 0, '#ffd76a'],
    ['Spear', p.hasSpear ? 1 : 0, '#c8ccd2'],
  ];
  panel(ctx, 12, CFG.VIEW_H - 64, 430, 52);
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.fillText('PACK', 22, CFG.VIEW_H - 44);
  slots.forEach(([name, n, color], i) => {
    const x = 70 + i * 52;
    ctx.fillStyle = color;
    ctx.fillRect(x, CFG.VIEW_H - 52, 14, 14);
    ctx.fillStyle = n > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(String(n), x + 18, CFG.VIEW_H - 40);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '10px sans-serif';
    ctx.fillText(name, x, CFG.VIEW_H - 24);
  });

  // Bottom-right: craft menu with costs and afford state.
  const menu = craftMenu(game);
  panel(ctx, CFG.VIEW_W - 330, CFG.VIEW_H - 118, 318, 106);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT — spend to survive', CFG.VIEW_W - 318, CFG.VIEW_H - 100);
  menu.forEach((m, i) => {
    const y = CFG.VIEW_H - 84 + i * 20;
    ctx.fillStyle = m.state === 'ready' ? '#8fe08a' : m.state === 'have' ? '#ffd76a' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`[${m.key}] ${m.name}`, CFG.VIEW_W - 318, y);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(m.state === 'have' ? 'owned' : m.cost, CFG.VIEW_W - 24, y);
    ctx.textAlign = 'left';
  });

  // Controls hint, small, bottom centre.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · E gather / attack / light · Q eat · C cook · 1-4 craft · M mute', CFG.VIEW_W / 2, CFG.VIEW_H - 12);

  // Centre-top message.
  if (game.messageText && game.messageT > 0) {
    ctx.font = 'bold 16px sans-serif';
    const tw = ctx.measureText(game.messageText).width;
    panel(ctx, CFG.VIEW_W / 2 - tw / 2 - 14, 78, tw + 28, 30);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(game.messageText, CFG.VIEW_W / 2, 99);
  }
}

function screenBase(ctx, title, titleColor) {
  ctx.fillStyle = 'rgba(6,10,18,0.78)';
  ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  ctx.fillStyle = titleColor;
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CFG.VIEW_W / 2, 200);
}

function screenLines(ctx, lines, y0) {
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#e8e0c8';
  ctx.textAlign = 'center';
  lines.forEach((ln, i) => ctx.fillText(ln, CFG.VIEW_W / 2, y0 + i * 30));
}

export function drawTitle(game) {
  const ctx = game.ctx;
  screenBase(ctx, 'LOWTIDE', '#ffd76a');
  ctx.fillStyle = '#e8e0c8';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('7 Days on Gullrock', CFG.VIEW_W / 2, 240);
  screenLines(ctx, [
    'Mara the cartographer wakes on a wrecked shore. The rescue ship passes in 7 days.',
    'Gather wood, stone and food by day. Keep a fire lit by night — the Drowners hate light.',
    'Raise the signal beacon at the stone circle and light it at night to go home early.',
    '',
    'WASD / arrows — move      E — gather, chop, attack, light      Q — eat',
    '1 campfire · 2 torch · 3 spear · 4 beacon      C — cook fish at a fire',
    '',
    'Press ENTER or click to begin.',
  ], 300);
}

export function drawGameOver(game) {
  const ctx = game.ctx;
  screenBase(ctx, 'THE TIDE TOOK HER', '#ff6b5e');
  screenLines(ctx, [
    game.overReason,
    `Mara survived ${game.world.day - 1} day${game.world.day - 1 === 1 ? '' : 's'} on Gullrock.`,
    `Wood ${game.player.inv.wood} · Stone ${game.player.inv.stone} · Fish cooked ${game.player.inv.cooked}`,
    '',
    'Press R to try the isle again.',
  ], 300);
}

export function drawWin(game) {
  const ctx = game.ctx;
  screenBase(ctx, 'RESCUED', '#8fe08a');
  screenLines(ctx, [
    game.winReason,
    `Mara leaves Gullrock after ${game.world.day} day${game.world.day === 1 ? '' : 's'} —`,
    'with a map of the isle, and a story no one back home will believe.',
    '',
    'Press R to play again.',
  ], 300);
}
