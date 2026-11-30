// Sound, synthesised live with WebAudio — no audio files, no network.
// A chop, a pickup, a craft, a hurt, a wraith's wail, a win.
// M mutes everything.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One short oscillator blip: frequency slides from f0 to f1 over dur seconds.
function blip(f0, f1, dur, type, vol) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function playSfx(name) {
  switch (name) {
    case 'chop':
      blip(180, 90, 0.08, 'square', 0.08);
      break;
    case 'pickup':
      blip(660, 880, 0.09, 'sine', 0.1);
      break;
    case 'craft':
      blip(440, 440, 0.07, 'triangle', 0.1);
      setTimeout(() => blip(660, 660, 0.07, 'triangle', 0.1), 80);
      break;
    case 'cook':
      blip(300, 500, 0.12, 'sine', 0.08);
      break;
    case 'hurt':
      blip(220, 70, 0.25, 'sawtooth', 0.14);
      break;
    case 'wraith':
      blip(900, 300, 0.5, 'sine', 0.05);
      break;
    case 'dawn':
      blip(523, 523, 0.12, 'sine', 0.08);
      setTimeout(() => blip(659, 659, 0.12, 'sine', 0.08), 120);
      setTimeout(() => blip(784, 784, 0.18, 'sine', 0.08), 240);
      break;
    case 'win':
      blip(523, 523, 0.15, 'triangle', 0.1);
      setTimeout(() => blip(659, 659, 0.15, 'triangle', 0.1), 150);
      setTimeout(() => blip(784, 784, 0.15, 'triangle', 0.1), 300);
      setTimeout(() => blip(1047, 1047, 0.3, 'triangle', 0.1), 450);
      break;
    default:
      break;
  }
}
