// Lantern Street Tycoon — entry point: game loop, clicks, keys, sounds, and the
// self-test / screenshot hooks (?shot=…&seed=… and ?selftest=1).

import { BEST_KEY, FIELD, PLOTS, STALL_ORDER } from './config.js';
import { createAudio } from './audio.js';
import { createInput, pointInRect } from './input.js';
import { LAYOUT, render } from './render.js';
import { applyShot } from './shots.js';
import {
  buildStall, createWorld, demolishStall, endDayNow, fireStaff,
  hireStaff, netWorth, startRun, updateWorld, upgradeStall,
} from './world.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot') || '';
const runSelftest = params.has('selftest');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const testEl = document.getElementById('test-result');

const audio = createAudio();
const world = createWorld(seed);
world.animT = 0;

const ui = {
  selectedPlot: null,
  hoverPlot: null,
  hoverBuild: null,
  muted: false,
  message: '',
  messageGood: true,
  messageT: 0,
  best: Number(localStorage.getItem(BEST_KEY) || 0),
  shot: false,
};

const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message || e.error)));

function showMessage(text, good = true) {
  ui.message = text;
  ui.messageGood = good;
  ui.messageT = 4;
  statusEl.textContent = text;
}

function saveBest() {
  const nw = netWorth(world);
  if (nw > ui.best) {
    ui.best = nw;
    localStorage.setItem(BEST_KEY, String(nw));
  }
}

/** Drain the simulation's event queue into sounds and messages. */
function drainEvents() {
  for (const ev of world.events) {
    if (ev.kind === 'coin') audio.coin();
    else if (ev.kind === 'tip') audio.tip();
    else if (ev.kind === 'build') audio.build();
    else if (ev.kind === 'upgrade') audio.upgrade();
    else if (ev.kind === 'hire') audio.click();
    else if (ev.kind === 'angry') audio.angry();
    else if (ev.kind === 'bell') audio.bell();
    else if (ev.kind === 'win') { audio.win(); saveBest(); }
    else if (ev.kind === 'lose') { audio.lose(); saveBest(); }
  }
  world.events.length = 0;
}

function act(result) {
  if (result) showMessage(result.msg, result.ok);
  if (!result?.ok) audio.error();
}

function clickPlot(idx) {
  ui.selectedPlot = ui.selectedPlot === idx ? null : idx;
  audio.click();
}

function handleClick(x, y) {
  // Title screen.
  if (world.screen === 'title') {
    if (pointInRect(x, y, LAYOUT.startBtn)) {
      audio.unlock();
      startRun(world);
      showMessage('Day 1 — click an empty plot to build your first stall!');
    }
    return;
  }
  // Settlement screen.
  if (world.screen === 'settle') {
    if (pointInRect(x, y, LAYOUT.settleBtn)) {
      audio.click();
      world.screen = 'play';
      showMessage(`Day ${world.day} — the lanterns are lit. Good luck!`);
    }
    return;
  }
  // Win / lose screens.
  if (world.screen === 'win' || world.screen === 'lose') {
    if (pointInRect(x, y, LAYOUT.againBtn)) {
      audio.click();
      startRun(world);
      showMessage('A new street, a new fortune. Day 1!');
    }
    return;
  }
  // Playing: top bar.
  for (const b of LAYOUT.speedBtns) {
    if (pointInRect(x, y, b)) { world.speed = b.speed; audio.click(); return; }
  }
  if (pointInRect(x, y, LAYOUT.pauseBtn)) {
    world.paused = !world.paused;
    showMessage(world.paused ? 'Paused — Space to resume.' : 'Back to business!');
    return;
  }
  if (pointInRect(x, y, LAYOUT.muteBtn)) {
    ui.muted = audio.toggleMute();
    showMessage(ui.muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (pointInRect(x, y, LAYOUT.endDayBtn)) {
    endDayNow(world);
    showMessage('Closing up… the night ledger is coming.');
    return;
  }
  // Playing: side panel buttons.
  if (x >= LAYOUT.panel.x && x <= LAYOUT.panel.x + LAYOUT.panel.w) {
    const sel = ui.selectedPlot;
    if (sel !== null && !world.stalls[sel]) {
      for (let i = 0; i < STALL_ORDER.length; i++) {
        if (pointInRect(x, y, LAYOUT.buildCard(i))) {
          act(buildStall(world, sel, STALL_ORDER[i]));
          return;
        }
      }
    }
    if (sel !== null && world.stalls[sel]) {
      if (pointInRect(x, y, LAYOUT.upgradeBtn)) { act(upgradeStall(world, sel)); return; }
      if (pointInRect(x, y, LAYOUT.demolishBtn)) { act(demolishStall(world, sel)); return; }
    }
    for (let i = 0; i < 3; i++) {
      if (pointInRect(x, y, LAYOUT.staffHireBtn(i))) {
        act(hireStaff(world, ['cook', 'server', 'cleaner'][i]));
        return;
      }
      if (pointInRect(x, y, LAYOUT.staffFireBtn(i))) {
        act(fireStaff(world, ['cook', 'server', 'cleaner'][i]));
        return;
      }
    }
    return;
  }
  // Playing: plots.
  for (let i = 0; i < PLOTS.length; i++) {
    const p = PLOTS[i];
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
      clickPlot(i);
      return;
    }
  }
  // Clicked empty street: close the panel.
  ui.selectedPlot = null;
}

function handleKey(key) {
  const k = key.toLowerCase();
  if (world.screen === 'title' && (k === 'enter' || k === ' ')) {
    audio.unlock();
    startRun(world);
    showMessage('Day 1 — click an empty plot to build your first stall!');
    return;
  }
  if (world.screen === 'settle' && k === 'enter') {
    world.screen = 'play';
    showMessage(`Day ${world.day} — the lanterns are lit. Good luck!`);
    return;
  }
  if ((world.screen === 'win' || world.screen === 'lose') && k === 'enter') {
    startRun(world);
    return;
  }
  if (world.screen !== 'play') return;
  if (k >= '1' && k <= '4') {
    const sel = ui.selectedPlot;
    if (sel !== null && !world.stalls[sel]) act(buildStall(world, sel, STALL_ORDER[Number(k) - 1]));
    return;
  }
  if (k === 'u' && ui.selectedPlot !== null) { act(upgradeStall(world, ui.selectedPlot)); return; }
  if (k === ' ') { world.paused = !world.paused; return; }
  if (k === 'f') { world.speed = world.speed >= 3 ? 1 : world.speed + 1; return; }
  if (k === 'n') { endDayNow(world); return; }
  if (k === 'm') { ui.muted = audio.toggleMute(); return; }
  if (k === 'escape') { ui.selectedPlot = null; return; }
}

function handleMove(x, y) {
  ui.hoverPlot = null;
  ui.hoverBuild = null;
  if (world.screen !== 'play') return;
  for (let i = 0; i < PLOTS.length; i++) {
    const p = PLOTS[i];
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) ui.hoverPlot = i;
  }
  if (ui.selectedPlot !== null && !world.stalls[ui.selectedPlot]) {
    for (let i = 0; i < STALL_ORDER.length; i++) {
      if (pointInRect(x, y, LAYOUT.buildCard(i))) ui.hoverBuild = STALL_ORDER[i];
    }
  }
}

createInput(canvas, {
  onClick: handleClick,
  onKey: handleKey,
  onMove: handleMove,
  onFirstGesture: () => audio.unlock(),
});

// Fit the fixed 1280x720 canvas to the window.
function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// Screenshot scenes render one fixed frame.
if (shotName) {
  applyShot(world, ui, shotName);
  world.animT = 1.23;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!ui.shot) world.animT += dt;
  if (ui.messageT > 0) {
    ui.messageT -= dt;
    if (ui.messageT <= 0) ui.message = '';
  }
  updateWorld(world, dt * world.speed);
  drainEvents();
  render(ctx, world, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- Self-test (?selftest=1): plays the game with real clicks and reports. ---
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function selftest() {
  const steps = [];
  const check = (name, ok, detail = '') => steps.push({ name, ok, detail });
  try {
    await sleep(300);
    handleClick(640, 510); // Start button
    check('start', world.screen === 'play', `screen=${world.screen}`);
    handleClick(116, 158); // plot 0
    check('select plot', ui.selectedPlot === 0, `selected=${ui.selectedPlot}`);
    handleClick(1136, 195); // build noodle (card 0 centre)
    check('build noodle', !!world.stalls[0] && world.stalls[0].type === 'noodle', `cash=${world.cash}`);
    handleClick(312, 158); // plot 1
    handleKey('2'); // keyboard: build bubble tea on the selected plot
    check('build tea via key', !!world.stalls[1] && world.stalls[1].type === 'tea', `cash=${world.cash}`);
    handleClick(1193, 514); // hire cook
    check('hire cook', world.staff.cook === 1, `cook=${world.staff.cook}`);
    handleClick(989, 32); // speed 3x
    check('speed 3x', world.speed === 3, `speed=${world.speed}`);
    // Let most of day 1 play out at 3x (24s real = 72 game-seconds).
    await sleep(24000);
    check('customers served', world.stats.served > 0, `served=${world.stats.served} cash=${world.cash}`);
    check('customers present', world.customers.length > 0, `on street=${world.customers.length}`);
    handleClick(1178, 32); // End Day
    await sleep(1200);
    check('settlement shown', world.screen === 'settle', `screen=${world.screen}`);
    check('ledger sane', !!world.settle && world.settle.revenue > 0, `revenue=${world.settle?.revenue}`);
    handleClick(640, 584); // continue
    await sleep(300);
    check('day 2', world.screen === 'play' && world.day === 2, `day=${world.day} screen=${world.screen}`);
    // Upgrade path (cash should cover the $120 noodle upgrade after a lean day 1).
    handleClick(116, 158); // select stall 0
    handleClick(1136, 318); // upgrade
    check('upgrade', world.stalls[0].level === 2, `level=${world.stalls[0].level} cash=${world.cash}`);
    // Demolish path: refund is 60% of invested.
    const before = world.cash;
    handleClick(1136, 366); // demolish
    check('demolish refunds', !world.stalls[0] && world.cash > before, `cash ${before} -> ${world.cash}`);
  } catch (err) {
    errors.push(`selftest threw: ${err.message}`);
  }
  const passed = steps.filter((s) => s.ok).length;
  const result = { passed, total: steps.length, steps, errors, cash: world.cash, day: world.day, screen: world.screen };
  if (testEl) testEl.textContent = JSON.stringify(result);
  document.title = `SELFTEST ${passed}/${steps.length} errors=${errors.length}`;
}

if (runSelftest) void selftest();

window.__game = { world, ui };
