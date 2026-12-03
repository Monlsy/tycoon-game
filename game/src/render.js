// Lantern Street Tycoon — all canvas drawing. One clear job: turn the world
// state into a readable night-market street at 1280x720.

import {
  DAILY_RENT, DAY_LENGTH, FIELD, LEVEL, PALETTE, PLOTS, STAFF_ORDER, STAFF_TYPES,
  STALL_ORDER, STALL_TYPES, WIN_NET_WORTH, MAX_DAY,
} from './config.js';
import { netWorth, stallPrice, stallServeTime, stallValue, totalWages, upgradeCost } from './world.js';

/** Every clickable rect, shared with main.js hit-testing. */
export const LAYOUT = {
  speedBtns: [1, 2, 3].map((s, i) => ({ x: 896 + i * 38, y: 14, w: 34, h: 36, speed: s })),
  pauseBtn: { x: 1012, y: 14, w: 34, h: 36 },
  muteBtn: { x: 1052, y: 14, w: 34, h: 36 },
  endDayBtn: { x: 1096, y: 12, w: 164, h: 40 },
  panel: { x: 1000, y: 76, w: 272, h: 556 },
  buildCard: (i) => ({ x: 1008, y: 160 + i * 76, w: 256, h: 70 }),
  upgradeBtn: { x: 1008, y: 296, w: 256, h: 44 },
  demolishBtn: { x: 1008, y: 348, w: 256, h: 36 },
  staffRow: (i) => ({ x: 1008, y: 496 + i * 42, w: 256, h: 36 }),
  staffHireBtn: (i) => ({ x: 1172, y: 500 + i * 42, w: 42, h: 28 }),
  staffFireBtn: (i) => ({ x: 1220, y: 500 + i * 42, w: 42, h: 28 }),
  startBtn: { x: 490, y: 478, w: 300, h: 64 },
  settleBtn: { x: 490, y: 556, w: 300, h: 56 },
  againBtn: { x: 490, y: 516, w: 300, h: 56 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${'"Trebuchet MS", "Segoe UI", system-ui, sans-serif'}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function stars(rep) {
  const full = Math.floor(rep);
  const half = rep - full >= 0.5;
  let s = '';
  for (let i = 0; i < 5; i++) s += i < full ? '★' : (i === full && half ? '⯨' : '☆');
  return s;
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyBottom);
  g.addColorStop(1, '#17102a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Stars, fixed by seed so screenshots are stable.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173 + 41) % 1280;
    const sy = (i * 97 + 13) % 90 + 4;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 18;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon.
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.arc(1180, 52, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,200,160,0.5)';
  ctx.beginPath();
  ctx.arc(1172, 46, 6, 0, Math.PI * 2);
  ctx.arc(1188, 60, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawLantern(ctx, x, y, r, sway) {
  ctx.save();
  ctx.translate(x, y + Math.sin(sway) * 2);
  ctx.fillStyle = PALETTE.lanternGlow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.72, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb03c';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.4, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a1f0e';
  ctx.fillRect(-r * 0.3, -r - 4, r * 0.6, 5);
  ctx.fillRect(-r * 0.3, r - 1, r * 0.6, 5);
  ctx.restore();
}

function drawStreet(ctx, world) {
  // Ground.
  ctx.fillStyle = PALETTE.street;
  ctx.fillRect(0, 76, 1000, 556);
  // Walkway between the two rows.
  ctx.fillStyle = PALETTE.walkway;
  ctx.fillRect(0, 236, 1000, 56);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 8; x < 1000; x += 48) ctx.fillRect(x, 262, 28, 3);
  // Bottom promenade.
  ctx.fillStyle = '#2d2144';
  ctx.fillRect(0, 516, 1000, 116);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 8; x < 1000; x += 48) ctx.fillRect(x, 572, 28, 3);
  // String lights over the walkway.
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 228);
  ctx.quadraticCurveTo(500, 252, 1000, 228);
  ctx.stroke();
  const bulbs = ['#ff5a3c', '#f2c94c', '#5ec97a', '#4f9de0'];
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const bx = t * 1000;
    const by = 228 + Math.sin(t * Math.PI) * 20;
    ctx.fillStyle = bulbs[i % 4];
    ctx.beginPath();
    ctx.arc(bx, by + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hanging lanterns at the street ends.
  drawLantern(ctx, 30, 110, 12, world.animT * 1.1);
  drawLantern(ctx, 970, 110, 12, world.animT * 1.3 + 2);
  drawLantern(ctx, 30, 540, 10, world.animT * 0.9 + 1);
  drawLantern(ctx, 970, 540, 10, world.animT * 1.2 + 3);
}

function drawPlot(ctx, world, ui, idx) {
  const plot = PLOTS[idx];
  const stall = world.stalls[idx];
  const selected = ui.selectedPlot === idx;
  const hovered = ui.hoverPlot === idx;
  // Plot slab.
  ctx.fillStyle = PALETTE.plotEmpty;
  rr(ctx, plot.x, plot.y, plot.w, plot.h, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? PALETTE.gold : hovered ? '#a08fd0' : PALETTE.plotEdge;
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.stroke();
  if (!stall) {
    ctx.fillStyle = 'rgba(245,238,221,0.5)';
    text(ctx, '+', plot.x + plot.w / 2, plot.y + plot.h / 2 - 10, 40, 'rgba(245,238,221,0.55)', 'center');
    text(ctx, 'EMPTY PLOT — click to build', plot.x + plot.w / 2, plot.y + plot.h / 2 + 22, 12, 'rgba(184,174,212,0.8)', 'center');
    return;
  }
  const def = STALL_TYPES[stall.type];
  // Booth body.
  ctx.fillStyle = def.dark;
  rr(ctx, plot.x + 8, plot.y + 26, plot.w - 16, plot.h - 36, 8);
  ctx.fill();
  // Striped awning.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? def.colour : '#f5eedd';
    ctx.fillRect(plot.x + 8 + i * ((plot.w - 16) / 6), plot.y + 8, (plot.w - 16) / 6, 20);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(plot.x + 8, plot.y + 26, plot.w - 16, 4);
  // Stall shape: a distinct silhouette per type.
  const cx = plot.x + plot.w / 2;
  const cy = plot.y + 78;
  if (def.shape === 'bowl') {
    ctx.fillStyle = '#f5eedd';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#e2574c';
    ctx.fillRect(cx - 26, cy - 4, 52, 6);
    ctx.strokeStyle = 'rgba(245,238,221,0.8)';
    ctx.lineWidth = 3;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 14, cy - 8);
      ctx.quadraticCurveTo(cx + s * 14 + 6, cy - 22, cx + s * 14, cy - 30);
      ctx.stroke();
    }
    ctx.fillStyle = '#f2c94c';
    ctx.fillRect(cx - 4, cy - 34, 8, 8);
  } else if (def.shape === 'cup') {
    ctx.fillStyle = '#f5eedd';
    rr(ctx, cx - 18, cy - 24, 36, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#c98d5f';
    ctx.fillRect(cx - 14, cy - 6, 28, 12);
    ctx.fillStyle = '#3a2b52';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx - 9 + i * 9, cy + 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#e2574c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - 24);
    ctx.lineTo(cx + 16, cy - 40);
    ctx.stroke();
  } else if (def.shape === 'rings') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#4f9de0' : '#5ec97a';
      ctx.fillRect(cx + i * 16 - 4, cy - 6, 8, 26);
      ctx.beginPath();
      ctx.arc(cx + i * 16, cy - 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx + 24, cy - 26, 12, 5, -0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx - 20, cy - 32, 12, 5, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    for (let i = -1; i <= 1; i++) drawLantern(ctx, cx + i * 30, cy - 6, 11, world.animT + i);
  }
  // Sign: icon + short name + level stars.
  text(ctx, `${def.icon} ${def.short}`, cx, plot.y + plot.h - 22, 15, PALETTE.text, 'center', true);
  text(ctx, '★'.repeat(stall.level) + '☆'.repeat(LEVEL.max - stall.level), cx, plot.y + plot.h - 6, 12, PALETTE.gold, 'center');
  // Serving progress bar.
  if (stall.serving) {
    const total = stallServeTime(stall.type, stall.level, world.staff.cook);
    const frac = 1 - stall.serving.t / total;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, plot.x + 20, plot.y + 34, plot.w - 40, 7, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.green;
    rr(ctx, plot.x + 20, plot.y + 34, (plot.w - 40) * Math.max(0, Math.min(1, frac)), 7, 3);
    ctx.fill();
  }
  // Dirt: a grimy veil when the cleaner is slacking.
  if (stall.dirt > 0.35) {
    ctx.fillStyle = `rgba(60,40,20,${(stall.dirt - 0.35) * 0.55})`;
    rr(ctx, plot.x + 8, plot.y + 26, plot.w - 16, plot.h - 36, 8);
    ctx.fill();
    if (stall.dirt > 0.6) text(ctx, '🧹 DIRTY!', cx, plot.y + 48, 13, '#ffb03c', 'center', true);
  }
  // Queue count badge.
  if (stall.queue.length > 0) {
    ctx.fillStyle = PALETTE.blue;
    ctx.beginPath();
    ctx.arc(plot.x + plot.w - 16, plot.y + 16, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(stall.queue.length), plot.x + plot.w - 16, plot.y + 17, 12, '#fff', 'center', true);
  }
}

function drawCustomer(ctx, world, c) {
  const bobY = Math.sin(c.bob) * 1.5;
  const x = c.x;
  const y = c.y + bobY;
  // Body.
  ctx.fillStyle = c.shirt;
  rr(ctx, x - 9, y - 6, 18, 20, 6);
  ctx.fill();
  // Head.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(x, y - 13, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2050';
  ctx.beginPath();
  ctx.arc(x, y - 16, 8, Math.PI, 0);
  ctx.fill();
  // Patience bar while waiting.
  if (c.state === 'queue') {
    const frac = Math.max(0, c.patience / c.maxPatience);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    rr(ctx, x - 14, y - 32, 28, 5, 2);
    ctx.fill();
    ctx.fillStyle = frac > 0.5 ? PALETTE.green : frac > 0.25 ? PALETTE.gold : PALETTE.red;
    rr(ctx, x - 14, y - 32, 28 * frac, 5, 2);
    ctx.fill();
  }
  if (c.state === 'angry') {
    text(ctx, '💢', x, y - 32, 16, '#fff', 'center');
  }
  if (c.state === 'served') {
    text(ctx, '😋', x, y - 32, 15, '#fff', 'center');
  }
}

function drawStaffOnStreet(ctx, world) {
  // Idle staff wait on the bottom promenade, so the street shows who works here.
  const kinds = [];
  for (const k of STAFF_ORDER) for (let i = 0; i < world.staff[k]; i++) kinds.push(k);
  kinds.forEach((k, i) => {
    const x = 120 + i * 64;
    const y = 580;
    const def = STAFF_TYPES[k];
    ctx.fillStyle = k === 'cook' ? '#f5eedd' : k === 'server' ? '#4f9de0' : '#5ec97a';
    rr(ctx, x - 10, y - 4, 20, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(x, y - 11, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.icon, x, y - 34, 15, '#fff', 'center');
    text(ctx, def.name, x, y + 32, 11, PALETTE.muted, 'center');
  });
  if (kinds.length === 0) {
    text(ctx, 'No staff yet — hire help from the panel on the right →', 500, 585, 14, 'rgba(184,174,212,0.7)', 'center');
  }
}

function drawHud(ctx, world, ui) {
  ctx.fillStyle = '#160f2b';
  ctx.fillRect(0, 0, FIELD.width, 64);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 64, FIELD.width, 2);
  text(ctx, '🏮 Lantern Street', 16, 26, 18, PALETTE.text, 'left', true);
  text(ctx, 'TYCOON', 16, 50, 11, PALETTE.gold, 'left', true);
  // Day + time bar.
  text(ctx, `Day ${world.day}/${MAX_DAY}`, 210, 26, 19, PALETTE.text, 'left', true);
  const frac = 1 - world.timeLeft / DAY_LENGTH;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  rr(ctx, 210, 42, 130, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#ff9a3c';
  rr(ctx, 210, 42, 130 * frac, 8, 4);
  ctx.fill();
  text(ctx, `${Math.ceil(world.timeLeft)}s left`, 348, 46, 11, PALETTE.muted, 'left');
  // Money.
  text(ctx, `💰 $${world.cash.toLocaleString()}`, 420, 26, 20, PALETTE.gold, 'left', true);
  const nw = netWorth(world);
  text(ctx, `Net worth $${nw.toLocaleString()} / $${WIN_NET_WORTH.toLocaleString()}`, 420, 48, 12, nw >= WIN_NET_WORTH ? PALETTE.green : PALETTE.muted, 'left');
  // Reputation.
  text(ctx, stars(world.rep), 700, 26, 20, PALETTE.gold, 'left');
  text(ctx, `Reputation ${world.rep.toFixed(1)}`, 700, 48, 12, PALETTE.muted, 'left');
  // Speed / pause / mute / end day.
  for (const b of LAYOUT.speedBtns) {
    const active = world.speed === b.speed;
    ctx.fillStyle = active ? PALETTE.gold : PALETTE.panelLight;
    rr(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    text(ctx, `${b.speed}x`, b.x + b.w / 2, b.y + b.h / 2 + 1, 14, active ? '#1a1440' : PALETTE.text, 'center', true);
  }
  ctx.fillStyle = world.paused ? PALETTE.gold : PALETTE.panelLight;
  rr(ctx, LAYOUT.pauseBtn.x, LAYOUT.pauseBtn.y, 34, 36, 6);
  ctx.fill();
  text(ctx, world.paused ? '▶' : '⏸', LAYOUT.pauseBtn.x + 17, LAYOUT.pauseBtn.y + 19, 14, world.paused ? '#1a1440' : PALETTE.text, 'center');
  ctx.fillStyle = PALETTE.panelLight;
  rr(ctx, LAYOUT.muteBtn.x, LAYOUT.muteBtn.y, 34, 36, 6);
  ctx.fill();
  text(ctx, ui.muted ? '🔇' : '🔊', LAYOUT.muteBtn.x + 17, LAYOUT.muteBtn.y + 19, 14, PALETTE.text, 'center');
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, LAYOUT.endDayBtn.x, LAYOUT.endDayBtn.y, 164, 40, 8);
  ctx.fill();
  text(ctx, '🌙 End Day (N)', LAYOUT.endDayBtn.x + 82, LAYOUT.endDayBtn.y + 21, 15, '#1a1440', 'center', true);
}

function drawPanel(ctx, world, ui) {
  const p = LAYOUT.panel;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const sel = ui.selectedPlot;
  if (sel === null || sel === undefined) {
    text(ctx, '🏮 Your street', p.x + 14, p.y + 24, 17, PALETTE.text, 'left', true);
    text(ctx, 'Click an empty plot to build.', p.x + 14, p.y + 50, 13, PALETTE.muted, 'left');
    text(ctx, 'Click a stall to upgrade it.', p.x + 14, p.y + 70, 13, PALETTE.muted, 'left');
    text(ctx, 'Goal', p.x + 14, p.y + 108, 14, PALETTE.gold, 'left', true);
    text(ctx, `Reach $${WIN_NET_WORTH.toLocaleString()} net worth`, p.x + 14, p.y + 130, 13, PALETTE.text, 'left');
    text(ctx, `within ${MAX_DAY} days. Bankruptcy`, p.x + 14, p.y + 150, 13, PALETTE.text, 'left');
    text(ctx, 'below -$50 cash ends the run.', p.x + 14, p.y + 170, 13, PALETTE.text, 'left');
    text(ctx, 'Tonight', p.x + 14, p.y + 208, 14, PALETTE.gold, 'left', true);
    text(ctx, `Wages $${totalWages(world)}/day · Rent $${DAILY_RENT}/day`, p.x + 14, p.y + 230, 13, PALETTE.text, 'left');
    text(ctx, `Earned today $${world.stalls.reduce((a, s) => a + (s ? s.earnedToday : 0), 0)}`, p.x + 14, p.y + 250, 13, PALETTE.text, 'left');
    text(ctx, `Served today ${world.stalls.reduce((a, s) => a + (s ? s.servedToday : 0), 0)}`, p.x + 14, p.y + 270, 13, PALETTE.text, 'left');
  } else if (!world.stalls[sel]) {
    text(ctx, `Build — Plot ${sel + 1}`, p.x + 14, p.y + 24, 17, PALETTE.text, 'left', true);
    text(ctx, 'Pick a stall. Better stalls cost more', p.x + 14, p.y + 48, 12, PALETTE.muted, 'left');
    text(ctx, 'but earn more per customer.', p.x + 14, p.y + 66, 12, PALETTE.muted, 'left');
    STALL_ORDER.forEach((key, i) => {
      const def = STALL_TYPES[key];
      const r = LAYOUT.buildCard(i);
      const afford = world.cash >= def.build;
      ctx.fillStyle = afford ? PALETTE.panelLight : 'rgba(42,32,80,0.5)';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = ui.hoverBuild === key ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = ui.hoverBuild === key ? 2 : 1;
      ctx.stroke();
      text(ctx, `${def.icon} ${def.name}`, r.x + 10, r.y + 18, 15, afford ? PALETTE.text : PALETTE.muted, 'left', true);
      text(ctx, `$${def.build}`, r.x + r.w - 10, r.y + 18, 16, afford ? PALETTE.gold : '#8a7aa8', 'right', true);
      text(ctx, `$${def.price}/sale · ${def.serve}s · appeal ${def.appeal}`, r.x + 10, r.y + 40, 12, PALETTE.muted, 'left');
      text(ctx, def.blurb, r.x + 10, r.y + 58, 11, PALETTE.muted, 'left');
    });
  } else {
    const stall = world.stalls[sel];
    const def = STALL_TYPES[stall.type];
    text(ctx, `${def.icon} ${def.name}`, p.x + 14, p.y + 24, 17, PALETTE.text, 'left', true);
    text(ctx, `Level ${stall.level}/${LEVEL.max}  ·  Plot ${sel + 1}`, p.x + 14, p.y + 48, 13, PALETTE.muted, 'left');
    text(ctx, `Price $${stallPrice(stall.type, stall.level)} per sale`, p.x + 14, p.y + 76, 13, PALETTE.text, 'left');
    text(ctx, `Serve time ${stallServeTime(stall.type, stall.level, world.staff.cook).toFixed(1)}s`, p.x + 14, p.y + 98, 13, PALETTE.text, 'left');
    text(ctx, `Earned today $${stall.earnedToday} · served ${stall.servedToday}`, p.x + 14, p.y + 120, 13, PALETTE.text, 'left');
    text(ctx, `Invested $${stall.invested} · dirt ${Math.round(stall.dirt * 100)}%`, p.x + 14, p.y + 142, 13, PALETTE.text, 'left');
    const up = upgradeCost(stall);
    const b = LAYOUT.upgradeBtn;
    const canUp = up > 0 && world.cash >= up;
    ctx.fillStyle = canUp ? PALETTE.gold : 'rgba(120,110,140,0.4)';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    text(ctx, up > 0 ? `⬆ Upgrade to Lv${stall.level + 1} — $${up} (U)` : '★ Max level reached', b.x + b.w / 2, b.y + b.h / 2 + 1, 14, canUp ? '#1a1440' : PALETTE.muted, 'center', true);
    const d = LAYOUT.demolishBtn;
    ctx.fillStyle = '#5a2430';
    rr(ctx, d.x, d.y, d.w, d.h, 8);
    ctx.fill();
    text(ctx, `Demolish — refund $${stallValue(stall)}`, d.x + d.w / 2, d.y + d.h / 2 + 1, 13, '#ffb0a8', 'center');
  }
  // Staff section (always visible at the panel bottom).
  text(ctx, '👥 Staff — wages charged nightly', p.x + 14, 472, 14, PALETTE.gold, 'left', true);
  STAFF_ORDER.forEach((key, i) => {
    const def = STAFF_TYPES[key];
    const row = LAYOUT.staffRow(i);
    ctx.fillStyle = PALETTE.panelLight;
    rr(ctx, row.x, row.y, row.w, row.h, 7);
    ctx.fill();
    text(ctx, `${def.icon} ${def.name} ×${world.staff[key]}`, row.x + 10, row.y + 18, 13, PALETTE.text, 'left', true);
    text(ctx, `$${def.wage}/day`, row.x + 102, row.y + 18, 12, PALETTE.muted, 'left');
    const hb = LAYOUT.staffHireBtn(i);
    ctx.fillStyle = world.staff[key] >= 3 ? 'rgba(120,110,140,0.4)' : PALETTE.green;
    rr(ctx, hb.x, hb.y, hb.w, hb.h, 5);
    ctx.fill();
    text(ctx, 'Hire', hb.x + hb.w / 2, hb.y + hb.h / 2 + 1, 12, '#0e2a16', 'center', true);
    const fb = LAYOUT.staffFireBtn(i);
    ctx.fillStyle = world.staff[key] <= 0 ? 'rgba(120,110,140,0.4)' : '#5a2430';
    rr(ctx, fb.x, fb.y, fb.w, fb.h, 5);
    ctx.fill();
    text(ctx, 'Fire', fb.x + fb.w / 2, fb.y + fb.h / 2 + 1, 12, '#ffb0a8', 'center', true);
  });
  text(ctx, 'Keys: 1-4 build · U upgrade · F speed · N end day · M mute', p.x + 14, 626, 11, PALETTE.muted, 'left');
}

function drawBottomBar(ctx, world, ui) {
  ctx.fillStyle = '#160f2b';
  ctx.fillRect(0, 640, FIELD.width, 80);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 640, FIELD.width, 2);
  if (ui.message) {
    text(ctx, ui.message, 16, 668, 15, ui.messageGood === false ? '#ff9a8a' : PALETTE.gold, 'left', true);
  }
  world.log.slice(0, 2).forEach((entry, i) => {
    text(ctx, entry.text, 16, 692 + i * 18, 12, PALETTE.muted, 'left');
  });
  text(ctx, `Customers on street: ${world.customers.length} · Stalls: ${world.stalls.filter(Boolean).length}/10`, 900, 668, 12, PALETTE.muted, 'left');
  text(ctx, `Tips banked: $${world.stats.tips} · Served: ${world.stats.served} · Walked off: ${world.stats.lost}`, 900, 690, 12, PALETTE.muted, 'left');
}

function drawCoinsAndFloats(ctx, world) {
  for (const coin of world.coins) {
    const t = coin.t;
    const x = coin.x + (coin.tx - coin.x) * t;
    const y = coin.y + (coin.ty - coin.y) * t - Math.sin(t * Math.PI) * 40;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6d1f';
    text(ctx, '$', x, y + 1, 11, '#8a6d1f', 'center', true);
  }
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    text(ctx, f.text, f.x, f.y - f.t * 30, 14, f.colour, 'center', true);
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(10,6,26,0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawLantern(ctx, 340, 150, 26, world.animT);
  drawLantern(ctx, 940, 150, 26, world.animT + 2);
  drawLantern(ctx, 640, 120, 34, world.animT + 1);
  text(ctx, '🏮', 640, 190, 64, '#fff', 'center');
  text(ctx, 'LANTERN STREET', 640, 268, 54, PALETTE.text, 'center', true);
  text(ctx, 'T Y C O O N', 640, 316, 30, PALETTE.gold, 'center', true);
  text(ctx, 'Build a night market. Serve the crowds. Retire rich.', 640, 362, 17, PALETTE.muted, 'center');
  text(ctx, `Reach $${WIN_NET_WORTH.toLocaleString()} net worth in ${MAX_DAY} days — or go bankrupt trying.`, 640, 390, 15, PALETTE.text, 'center');
  const b = LAYOUT.startBtn;
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, '▶  Start Day 1', b.x + b.w / 2, b.y + b.h / 2 + 1, 22, '#1a1440', 'center', true);
  text(ctx, 'Click a plot to build · hire cooks, servers & cleaners · keep customers patient', 640, 566, 14, PALETTE.muted, 'center');
  text(ctx, 'Mouse + keyboard · Space pauses · N ends the day', 640, 590, 14, PALETTE.muted, 'center');
  if (ui.best > 0) text(ctx, `Best net worth so far: $${ui.best.toLocaleString()}`, 640, 626, 14, PALETTE.gold, 'center');
}

function drawSettle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(10,6,26,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const s = world.settle;
  const x = 390, w = 500;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, 84, w, 452, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `🌙 Night ${s.day} — Settlement`, 640, 124, 24, PALETTE.text, 'center', true);
  const rows = [
    ['Revenue (sales & tips)', `+$${s.revenue}`],
    ['Staff wages', `-$${s.wages}`],
    ['Ground rent', `-$${s.rent}`],
    ['Profit', `${s.profit >= 0 ? '+' : ''}$${s.profit}`],
    ['Customers served', `${s.served}`],
    ['Customers who walked off', `${s.lost}`],
    ['Reputation', `${s.rep.toFixed(1)} ★`],
    ['Cash now', `$${s.cash}`],
    ['Net worth', `$${s.netWorth} / $${WIN_NET_WORTH.toLocaleString()}`],
  ];
  rows.forEach(([label, val], i) => {
    const y = 168 + i * 34;
    const big = i === 3 || i === 8;
    text(ctx, label, x + 30, y, big ? 16 : 14, big ? PALETTE.gold : PALETTE.text, 'left', big);
    text(ctx, val, x + w - 30, y, big ? 16 : 14, i === 3 ? (s.profit >= 0 ? PALETTE.green : PALETTE.red) : PALETTE.text, 'right', big);
    if (i === 3 || i === 7) {
      ctx.fillStyle = PALETTE.panelEdge;
      ctx.fillRect(x + 30, y + 16, w - 60, 1);
    }
  });
  const b = LAYOUT.settleBtn;
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  text(ctx, `▶  Start Day ${s.day + 1}`, b.x + b.w / 2, b.y + b.h / 2 + 1, 19, '#1a1440', 'center', true);
  text(ctx, 'Press Enter or click to continue', 640, 640, 13, PALETTE.muted, 'center');
}

function drawOver(ctx, world, ui) {
  ctx.fillStyle = 'rgba(10,6,26,0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const won = world.screen === 'win';
  text(ctx, won ? '🎉' : '🌑', 640, 170, 64, '#fff', 'center');
  text(ctx, won ? 'LANTERN EMPIRE!' : 'THE LANTERNS GO DARK', 640, 250, 40, won ? PALETTE.gold : PALETTE.red, 'center', true);
  text(ctx, world.overReason, 640, 300, 17, PALETTE.text, 'center');
  text(ctx, `Final net worth: $${netWorth(world).toLocaleString()}  ·  Best: $${Math.max(ui.best, netWorth(world)).toLocaleString()}`, 640, 336, 16, PALETTE.muted, 'center');
  text(ctx, `Days played: ${world.day}  ·  Customers served: ${world.stats.served}  ·  Tips: $${world.stats.tips}`, 640, 366, 15, PALETTE.muted, 'center');
  const b = LAYOUT.againBtn;
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  text(ctx, '↻  Play Again', b.x + b.w / 2, b.y + b.h / 2 + 1, 19, '#1a1440', 'center', true);
}

/** Draw one frame. ui: {selectedPlot, hoverPlot, hoverBuild, muted, message, messageGood, best}. */
export function render(ctx, world, ui) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawSky(ctx, world);
  drawStreet(ctx, world);
  for (let i = 0; i < PLOTS.length; i++) drawPlot(ctx, world, ui, i);
  drawStaffOnStreet(ctx, world);
  for (const c of world.customers) drawCustomer(ctx, world, c);
  drawCoinsAndFloats(ctx, world);
  if (world.screen === 'play' || world.screen === 'settle') {
    drawHud(ctx, world, ui);
    drawPanel(ctx, world, ui);
    drawBottomBar(ctx, world, ui);
  }
  if (world.screen === 'title') drawTitle(ctx, world, ui);
  if (world.screen === 'settle') drawSettle(ctx, world, ui);
  if (world.screen === 'win' || world.screen === 'lose') drawOver(ctx, world, ui);
}
