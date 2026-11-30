// LOWTIDE — 7 Days on Gullrock: boot, the game loop, and the state machine.
// Title → playing → (win | game over) → restart. One canvas, one loop.

import { CFG } from './config.js';
import { createWorld, refillFishSpots } from './world.js';
import { createPlayer, updatePlayer, updateFishing, act, eat } from './player.js';
import { spawnNightWraiths, updateWraiths, burnWraithsAtDawn } from './wraiths.js';
import { craft, cookFish, lightBeacon } from './crafting.js';
import { render, daylight } from './render.js';
import { drawHUD, drawTitle, drawGameOver, drawWin } from './hud.js';
import { playSfx, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const STATE = { TITLE: 'title', PLAYING: 'playing', OVER: 'over', WIN: 'win' };

function newGame(seed) {
  const world = createWorld(seed);
  const game = {
    state: STATE.TITLE,
    world,
    player: null,
    wraiths: [],
    camera: { x: 0, y: 0 },
    ctx: null,
    canvas: null,
    elapsed: 0,
    isNight: false,
    wasNight: false,
    messageText: '',
    messageT: 0,
    overReason: '',
    winReason: '',
    input: { up: false, down: false, left: false, right: false, act: false },
    actQueued: false, // one queued E-press / click, consumed once by update()
    shotMode: false,
  };
  game.player = createPlayer(world);
  game.message = (text, secs) => {
    game.messageText = text;
    game.messageT = secs;
  };
  game.sfx = (name) => playSfx(name);
  game.onGather = (node) => {
    const p = game.player;
    if (node.kind === 'tree') {
      if (node.hp <= 0) {
        p.inv.wood += CFG.TREE_WOOD;
        game.message(`+${CFG.TREE_WOOD} wood. The pine gives up its trunk.`, 1.6);
      }
      playSfx('chop');
    } else if (node.kind === 'rock') {
      if (node.hp <= 0) {
        p.inv.stone += CFG.ROCK_STONE;
        game.message(`+${CFG.ROCK_STONE} stone. Good, sharp edges.`, 1.6);
      }
      playSfx('chop');
    } else if (node.kind === 'bush') {
      if (node.hp <= 0) {
        p.inv.berry += CFG.BUSH_BERRIES;
        game.message(`+${CFG.BUSH_BERRIES} berries. Tart, but they keep you going.`, 1.6);
      }
      playSfx('pickup');
    }
  };
  game.onCatchFish = () => {
    game.message('+1 fish. The shore provides.', 1.6);
    playSfx('pickup');
  };
  game.onHitWraith = (wr) => {
    playSfx('chop');
    if (wr.hp <= 0) {
      game.message('A Drowner dissolves into fog.', 1.6);
      playSfx('wraith');
    }
  };
  game.onPlayerHurt = (dmg, text) => {
    const p = game.player;
    p.hp = Math.max(0, p.hp - dmg);
    p.hurtFlash = 0.3;
    game.message(text, 2);
    playSfx('hurt');
  };
  game.win = (how) => {
    if (game.state !== STATE.PLAYING) return;
    game.state = STATE.WIN;
    game.winReason =
      how === 'beacon'
        ? 'The beacon flame catches the ship’s eye — a boat turns toward Gullrock.'
        : 'Dawn of day 8: a sail on the horizon. Mara is going home.';
  };
  game.lose = (reason) => {
    if (game.state !== STATE.PLAYING) return;
    game.state = STATE.OVER;
    game.overReason = reason;
  };
  return game;
}

function updateCamera(game) {
  const p = game.player;
  const tx = Math.max(0, Math.min(CFG.WORLD_W - CFG.VIEW_W, p.x - CFG.VIEW_W / 2));
  const ty = Math.max(0, Math.min(CFG.WORLD_H - CFG.VIEW_H, p.y - CFG.VIEW_H / 2));
  // Ease the camera toward the player so it never snaps.
  game.camera.x += (tx - game.camera.x) * 0.12;
  game.camera.y += (ty - game.camera.y) * 0.12;
}

function updateClock(game, dt) {
  const w = game.world;
  const prevTime = w.time;
  w.time += dt;
  const dl = daylight(game);
  game.isNight = dl < 0.5;

  // Nightfall: the Drowners rise.
  if (game.isNight && !game.wasNight) {
    spawnNightWraiths(game);
    playSfx('wraith');
  }
  game.wasNight = game.isNight;

  // A full day has passed.
  if (w.time >= CFG.DAY_LENGTH) {
    w.time -= CFG.DAY_LENGTH;
    w.day += 1;
    w.rain = CFG.RAIN_DAYS.includes(w.day);
    refillFishSpots(w);
    burnWraithsAtDawn(game);
    playSfx('dawn');
    if (w.day > CFG.DAYS_TO_SURVIVE) {
      game.win('survived');
      return;
    }
    game.message(`Day ${w.day} dawns${w.rain ? ' — rain today, fires burn smaller' : ''}.`, 3);
  }
}

function update(game, dt) {
  if (game.state !== STATE.PLAYING) return;
  // Consume one queued action press (keyboard E or mouse click) before the
  // fishing check reads the held key, so a fresh fishing attempt survives.
  if (game.actQueued) {
    game.actQueued = false;
    act(game);
  }
  updateClock(game, dt);
  if (game.state !== STATE.PLAYING) return; // the clock may have ended the game
  updatePlayer(game, dt, game.input);
  updateFishing(game, dt, game.input.act);
  updateWraiths(game, dt);
  updateCamera(game);
  if (game.messageT > 0) game.messageT -= dt;
  if (game.player.hp <= 0) {
    const why = game.player.hunger <= 0
      ? 'Hunger took her first — an empty belly on an empty isle.'
      : 'The fog closed in, and the isle kept her.';
    game.lose(why);
  }
}

function draw(game) {
  const ctx = game.ctx;
  ctx.save();
  ctx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
  if (game.state === STATE.TITLE) {
    // The title plays over a live view of the isle at midday.
    render(game);
    drawTitle(game);
  } else {
    render(game);
    drawHUD(game);
    if (game.state === STATE.OVER) drawGameOver(game);
    if (game.state === STATE.WIN) drawWin(game);
  }
  ctx.restore();
}

function bindInput(game) {
  const keys = {};
  const keymap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    KeyE: 'act',
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys[e.code] = true;
    const dir = keymap[e.code];
    if (dir) game.input[dir] = true;
    if (e.code === 'KeyE') game.actQueued = true;

    if (game.state === STATE.TITLE && (e.code === 'Enter' || e.code === 'Space')) {
      startPlaying(game);
      return;
    }
    if ((game.state === STATE.OVER || game.state === STATE.WIN) && e.code === 'KeyR') {
      restart();
      return;
    }
    if (game.state !== STATE.PLAYING) return;
    if (e.code === 'KeyQ') eat(game);
    if (e.code === 'KeyC') game.message(cookFish(game), 2.5);
    if (e.code === 'Digit1') game.message(craft(game, 'campfire'), 2.5);
    if (e.code === 'Digit2') game.message(craft(game, 'torch'), 2.5);
    if (e.code === 'Digit3') game.message(craft(game, 'spear'), 2.5);
    if (e.code === 'Digit4') game.message(craft(game, 'beacon'), 2.5);
    if (e.code === 'KeyM') game.message(toggleMute() ? 'Sound off.' : 'Sound on.', 1.5);
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    const dir = keymap[e.code];
    if (dir) game.input[dir] = false;
  });

  // Mouse: click to act in that direction (gather, chop, swing, light the beacon).
  game.canvas.addEventListener('mousedown', (e) => {
    if (game.state === STATE.TITLE) {
      startPlaying(game);
      return;
    }
    if (game.state !== STATE.PLAYING) return;
    const rect = game.canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CFG.VIEW_W;
    const my = ((e.clientY - rect.top) / rect.height) * CFG.VIEW_H;
    const p = game.player;
    p.face = Math.atan2(my - CFG.VIEW_H / 2, mx - CFG.VIEW_W / 2);
    // Clicking near the beacon at night lights it; anywhere else it acts.
    const lit = lightBeacon(game);
    if (lit) game.message(lit, 3);
    else game.actQueued = true;
  });
}

function startPlaying(game) {
  game.state = STATE.PLAYING;
  game.message('Day 1 — gather wood, stone and food before dark.', 4);
  playSfx('dawn');
}

function restart() {
  // A fresh page load rebuilds the whole game state cleanly.
  window.location.reload();
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = CFG.VIEW_W;
  canvas.height = CFG.VIEW_H;

  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || CFG.SEED);
  const shot = params.get('shot');
  const game = newGame(seed);
  game.canvas = canvas;
  game.ctx = ctx;
  game.shotMode = Boolean(shot);
  bindInput(game);

  if (shot) {
    // Staged screenshots start playing immediately, mid-scene.
    stageShot(game, shot);
    game.state = STATE.PLAYING;
    updateCamera(game);
    game.camera.x = Math.max(0, Math.min(CFG.WORLD_W - CFG.VIEW_W, game.player.x - CFG.VIEW_W / 2));
    game.camera.y = Math.max(0, Math.min(CFG.WORLD_H - CFG.VIEW_H, game.player.y - CFG.VIEW_H / 2));
  } else {
    updateCamera(game);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.elapsed += dt;
    update(game, dt);
    draw(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // For screenshot tooling: the scene is ready once two frames have painted.
  window.__game = game;
  let painted = 0;
  const mark = () => {
    painted++;
    if (painted >= 2) window.__shotReady = true;
    else requestAnimationFrame(mark);
  };
  requestAnimationFrame(mark);
}

boot();
