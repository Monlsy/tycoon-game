// Lantern Street Tycoon — the simulation. Pure logic, no DOM, no canvas:
// the world can run headless (node) for balance tests as well as in the browser.

import {
  BANKRUPT_CASH, CUSTOMER, DAILY_RENT, DAY_LENGTH, LEVEL, MAX_DAY,
  PLOTS, REPUTATION, RESALE_RATE, STAFF_TYPES, STALL_TYPES, START_CASH,
  WIN_NET_WORTH,
} from './config.js';
import { createRandom, floatBetween, intBetween, pick } from './random.js';

const SHIRTS = ['#e2574c', '#4f9de0', '#5ec97a', '#f2a541', '#9b6dd6', '#e07fa8', '#3fb8af'];
const SKINS = ['#f2c9a0', '#e8b184', '#c98d5f', '#f7d7b0'];

let nextCustomerId = 1;

/** Price a customer pays at a stall of this type and level. */
export function stallPrice(typeKey, level) {
  const def = STALL_TYPES[typeKey];
  return Math.round(def.price * LEVEL.priceMul[level - 1]);
}

/** Seconds one customer spends being served. */
export function stallServeTime(typeKey, level, cooks) {
  const def = STALL_TYPES[typeKey];
  const cookMul = 1 + 0.35 * cooks;
  return def.serve / (LEVEL.speedMul[level - 1] * cookMul);
}

/** Cost to build a stall of this type. */
export function buildCost(typeKey) {
  return STALL_TYPES[typeKey].build;
}

/** Cost to upgrade a stall to its next level (0 when maxed). */
export function upgradeCost(stall) {
  if (!stall || stall.level >= LEVEL.max) return 0;
  return Math.round(STALL_TYPES[stall.type].build * 0.8 * stall.level);
}

/** What a stall is worth towards net worth. */
export function stallValue(stall) {
  return Math.round(stall.invested * RESALE_RATE);
}

export function createWorld(seed = 1) {
  const rng = createRandom(seed);
  const world = {
    seed,
    rng,
    screen: 'title', // title | play | settle | win | lose
    day: 1,
    cash: START_CASH,
    rep: REPUTATION.start,
    timeLeft: DAY_LENGTH,
    speed: 1,
    paused: false,
    stalls: PLOTS.map(() => null),
    staff: { cook: 0, server: 0, cleaner: 0 },
    customers: [],
    coins: [],      // flying coin particles {x,y,tx,ty,t}
    floats: [],     // floating "+$8" texts {x,y,text,t,colour}
    log: [],        // recent event lines {text, t}
    events: [],     // drained by main.js each frame: {kind, ...}
    spawnTimer: 2.0,
    settle: null,   // last night's ledger
    stats: { earned: 0, served: 0, lost: 0, tips: 0, bestNetWorth: START_CASH },
    overReason: '',
  };
  return world;
}

/** Cash + resale value of everything built. */
export function netWorth(world) {
  let v = world.cash;
  for (const s of world.stalls) if (s) v += stallValue(s);
  return Math.round(v);
}

export function totalWages(world) {
  let w = 0;
  for (const k of Object.keys(world.staff)) w += world.staff[k] * STAFF_TYPES[k].wage;
  return w;
}

export function stallCount(world) {
  return world.stalls.filter(Boolean).length;
}

function log(world, text) {
  world.log.unshift({ text, t: world.day });
  if (world.log.length > 5) world.log.pop();
}

function emit(world, kind, data = {}) {
  world.events.push({ kind, ...data });
}

function totalAppeal(world) {
  let a = 0;
  for (const s of world.stalls) {
    if (!s) continue;
    const def = STALL_TYPES[s.type];
    const dirtPenalty = 1 - 0.5 * s.dirt;
    a += def.appeal * LEVEL.appealMul[s.level - 1] * dirtPenalty;
  }
  return a;
}

function spawnInterval(world) {
  const appeal = totalAppeal(world);
  if (appeal <= 0) return Infinity;
  const repMul = 0.55 + world.rep * 0.3;
  // Evening rush: the middle of the day is busiest.
  const frac = 1 - world.timeLeft / DAY_LENGTH;
  const rush = 1 + 0.55 * Math.sin(Math.PI * frac);
  return CUSTOMER.baseSpawnInterval / (appeal * repMul * rush);
}

function spawnCustomer(world) {
  const built = world.stalls.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  if (built.length === 0) return;
  // Weight the pick by appeal so popular stalls draw bigger crowds.
  const weights = built.map((i) => {
    const s = world.stalls[i];
    return STALL_TYPES[s.type].appeal * LEVEL.appealMul[s.level - 1] * (1 - 0.5 * s.dirt);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = world.rng() * total;
  let idx = built[0];
  for (let k = 0; k < built.length; k++) {
    r -= weights[k];
    if (r <= 0) { idx = built[k]; break; }
  }
  const fromLeft = world.rng() < 0.5;
  const plot = PLOTS[idx];
  const patience = CUSTOMER.patience + floatBetween(world.rng, -CUSTOMER.patienceJitter / 2, CUSTOMER.patienceJitter / 2);
  const c = {
    id: nextCustomerId++,
    x: fromLeft ? -30 : 1310,
    y: plot.y + plot.h + 26 + floatBetween(world.rng, -6, 6),
    homeY: plot.y + plot.h + 26,
    state: 'walk',
    stall: idx,
    patience,
    maxPatience: patience,
    speed: CUSTOMER.walkSpeed * floatBetween(world.rng, 0.85, 1.2),
    shirt: pick(world.rng, SHIRTS),
    skin: pick(world.rng, SKINS),
    bob: world.rng() * Math.PI * 2,
    served: false,
  };
  world.customers.push(c);
}

function queueSlot(world, stallIdx, pos) {
  const plot = PLOTS[stallIdx];
  // Queue snakes to the right of the stall front, two per row.
  const col = pos % 2;
  const row = Math.floor(pos / 2);
  return { x: plot.frontX - 34 + col * 34, y: plot.frontY + 14 + row * 26 };
}

function payCustomer(world, stall, customer, happy) {
  const price = stallPrice(stall.type, stall.level);
  let tip = 0;
  if (happy) {
    const patienceFrac = customer.patience / customer.maxPatience;
    tip = Math.round(price * CUSTOMER.tipRate * patienceFrac * (1 + REPUTATION.tipBonusPerStar * world.rep) * (1 + 0.25 * world.staff.server));
  }
  const total = price + tip;
  world.cash += total;
  world.stats.earned += total;
  world.stats.tips += tip;
  world.stats.served += 1;
  stall.earnedToday += total;
  stall.servedToday += 1;
  stall.dirt = Math.min(1, stall.dirt + 0.09);
  world.rep = Math.min(5, world.rep + REPUTATION.happyGain);
  world.coins.push({ x: PLOTS[stall.idx].frontX, y: PLOTS[stall.idx].frontY, tx: 640, ty: 34, t: 0 });
  world.floats.push({
    x: PLOTS[stall.idx].frontX, y: PLOTS[stall.idx].frontY - 18,
    text: tip > 0 ? `+$${total} (tip $${tip})` : `+$${total}`,
    t: 0, colour: tip > 0 ? '#f2c94c' : '#f5eedd',
  });
  emit(world, tip > 0 ? 'tip' : 'coin');
}

function removeCustomer(world, customer) {
  const i = world.customers.indexOf(customer);
  if (i >= 0) world.customers.splice(i, 1);
}

/** One fixed simulation step (dt in game-seconds, already speed-scaled). */
export function updateWorld(world, dt) {
  if (world.screen !== 'play' || world.paused) return;
  world.timeLeft -= dt;

  // --- spawning ---
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    world.spawnTimer = spawnInterval(world) * floatBetween(world.rng, 0.7, 1.3);
    if (world.customers.length < CUSTOMER.maxOnStreet) spawnCustomer(world);
  }

  // --- customers ---
  for (const c of [...world.customers]) {
    c.bob += dt * 8;
    const stall = world.stalls[c.stall];
    if (!stall) { // stall was demolished under them: they leave
      c.state = 'leave';
    }
    if (c.state === 'walk') {
      const plot = PLOTS[c.stall];
      const targetX = plot.frontX - 40;
      const dx = targetX - c.x;
      const step = c.speed * dt * Math.sign(dx);
      c.x += Math.abs(step) > Math.abs(dx) ? dx : step;
      c.y += (c.homeY - c.y) * Math.min(1, dt * 4);
      if (Math.abs(dx) < 4) {
        const slot = queueSlot(world, c.stall, stall.queue.length);
        if (stall.queue.length < 4) {
          stall.queue.push(c);
          c.state = 'queue';
          c.slot = slot;
        } else {
          c.state = 'leave'; // queue full: walks away
          emit(world, 'angry');
        }
      }
    } else if (c.state === 'queue') {
      const patienceDrain = 1 / (1 + 0.4 * world.staff.server);
      c.patience -= dt * patienceDrain;
      const slot = queueSlot(world, c.stall, stall.queue.indexOf(c));
      c.x += (slot.x - c.x) * Math.min(1, dt * 5);
      c.y += (slot.y - c.y) * Math.min(1, dt * 5);
      if (c.patience <= 0) {
        const qi = stall.queue.indexOf(c);
        if (qi >= 0) stall.queue.splice(qi, 1);
        c.state = 'angry';
        world.rep = Math.max(0, world.rep - REPUTATION.angryLoss);
        world.stats.lost += 1;
        log(world, 'A customer stormed off — reputation down.');
        emit(world, 'angry');
      }
    } else if (c.state === 'served') {
      // Eating at the stall front, then leaves happy.
      c.serveT -= dt;
      if (c.serveT <= 0) {
        c.state = 'leave';
      }
    } else if (c.state === 'leave' || c.state === 'angry') {
      const dir = c.x < 640 ? -1 : 1;
      c.x += dir * c.speed * 1.3 * dt;
      if (c.x < -60 || c.x > 1340) removeCustomer(world, c);
    }
  }

  // --- stalls serve their queues ---
  for (const stall of world.stalls) {
    if (!stall) continue;
    if (world.staff.cleaner > 0) stall.dirt = Math.max(0, stall.dirt - dt * 0.02 * world.staff.cleaner);
    if (!stall.serving && stall.queue.length > 0) {
      const c = stall.queue.shift();
      stall.serving = { customer: c, t: stallServeTime(stall.type, stall.level, world.staff.cook) };
      c.state = 'served';
      c.serveT = 0.4; // brief eating pause after paying
      payCustomer(world, stall, c, c.patience > c.maxPatience * 0.35);
    }
    if (stall.serving) {
      stall.serving.t -= dt;
      if (stall.serving.t <= 0) stall.serving = null;
    }
  }

  // --- particles ---
  for (const coin of [...world.coins]) {
    coin.t += dt * 1.6;
    if (coin.t >= 1) world.coins.splice(world.coins.indexOf(coin), 1);
  }
  for (const f of [...world.floats]) {
    f.t += dt;
    if (f.t > 1.4) world.floats.splice(world.floats.indexOf(f), 1);
  }

  // --- best net worth tracking ---
  const nw = netWorth(world);
  if (nw > world.stats.bestNetWorth) world.stats.bestNetWorth = nw;
  if (nw >= WIN_NET_WORTH) {
    endRun(world, 'win', `Net worth hit $${WIN_NET_WORTH.toLocaleString()} — a lantern empire!`);
    return;
  }

  if (world.timeLeft <= 0) endDay(world);
}

function endDay(world) {
  const revenue = world.stalls.reduce((a, s) => a + (s ? s.earnedToday : 0), 0);
  const wages = totalWages(world);
  const rent = DAILY_RENT;
  const profit = revenue - wages - rent;
  world.cash -= wages + rent;
  const nw = netWorth(world);
  world.settle = {
    day: world.day,
    revenue, wages, rent, profit,
    cash: world.cash, netWorth: nw,
    served: world.stalls.reduce((a, s) => a + (s ? s.servedToday : 0), 0),
    lost: world.stats.lost,
    rep: world.rep,
  };
  for (const s of world.stalls) {
    if (s) { s.earnedToday = 0; s.servedToday = 0; }
  }
  world.customers = [];
  world.timeLeft = DAY_LENGTH;
  emit(world, 'bell');
  if (world.cash < BANKRUPT_CASH) {
    endRun(world, 'lose', `Bankrupt: cash fell to $${world.cash}. The lanterns go dark.`);
    return;
  }
  if (world.day >= MAX_DAY) {
    if (nw >= WIN_NET_WORTH) endRun(world, 'win', `Day ${MAX_DAY}: net worth $${nw.toLocaleString()} — you did it!`);
    else endRun(world, 'lose', `Day ${MAX_DAY}: net worth $${nw.toLocaleString()} — short of $${WIN_NET_WORTH.toLocaleString()}.`);
    return;
  }
  world.day += 1;
  world.screen = 'settle';
  log(world, `Day ${world.settle.day} closed: ${profit >= 0 ? '+' : ''}$${profit}.`);
}

/** End the whole run (win or lose). */
export function endRun(world, kind, reason) {
  world.screen = kind;
  world.overReason = reason;
  world.customers = [];
  emit(world, kind);
}

/** Start a fresh run from the title screen. */
export function startRun(world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh, { screen: 'play' });
  emit(world, 'start');
}

// --- player actions (return {ok, msg}) ---

export function buildStall(world, plotIdx, typeKey) {
  if (world.screen !== 'play') return { ok: false, msg: 'Not playing.' };
  if (world.stalls[plotIdx]) return { ok: false, msg: 'Plot already built.' };
  const cost = buildCost(typeKey);
  if (world.cash < cost) return { ok: false, msg: `Need $${cost} — you have $${world.cash}.` };
  world.cash -= cost;
  world.stalls[plotIdx] = {
    idx: plotIdx, type: typeKey, level: 1, invested: cost,
    queue: [], serving: null, dirt: 0, earnedToday: 0, servedToday: 0, earnedTotal: 0,
  };
  log(world, `Built ${STALL_TYPES[typeKey].name} for $${cost}.`);
  emit(world, 'build');
  return { ok: true, msg: `${STALL_TYPES[typeKey].name} open for business!` };
}

export function upgradeStall(world, plotIdx) {
  const stall = world.stalls[plotIdx];
  if (!stall) return { ok: false, msg: 'Nothing here to upgrade.' };
  const cost = upgradeCost(stall);
  if (cost === 0) return { ok: false, msg: 'Already at max level.' };
  if (world.cash < cost) return { ok: false, msg: `Upgrade costs $${cost} — you have $${world.cash}.` };
  world.cash -= cost;
  stall.invested += cost;
  stall.level += 1;
  log(world, `${STALL_TYPES[stall.type].name} upgraded to Lv${stall.level}.`);
  emit(world, 'upgrade');
  return { ok: true, msg: `Upgraded to Lv${stall.level}!` };
}

export function demolishStall(world, plotIdx) {
  const stall = world.stalls[plotIdx];
  if (!stall) return { ok: false, msg: 'Nothing here.' };
  const refund = stallValue(stall);
  for (const c of [...stall.queue]) { c.state = 'leave'; }
  if (stall.serving) stall.serving.customer.state = 'leave';
  world.cash += refund;
  world.stalls[plotIdx] = null;
  log(world, `Demolished — refunded $${refund}.`);
  emit(world, 'build');
  return { ok: true, msg: `Demolished, refunded $${refund}.` };
}

export function hireStaff(world, kind) {
  if (world.screen !== 'play') return { ok: false, msg: 'Not playing.' };
  if (world.staff[kind] >= 3) return { ok: false, msg: `Max 3 ${STAFF_TYPES[kind].name}s.` };
  world.staff[kind] += 1;
  log(world, `Hired a ${STAFF_TYPES[kind].name} ($${STAFF_TYPES[kind].wage}/day).`);
  emit(world, 'hire');
  return { ok: true, msg: `${STAFF_TYPES[kind].name} hired!` };
}

export function fireStaff(world, kind) {
  if (world.staff[kind] <= 0) return { ok: false, msg: `No ${STAFF_TYPES[kind].name} to fire.` };
  world.staff[kind] -= 1;
  log(world, `Fired a ${STAFF_TYPES[kind].name}.`);
  return { ok: true, msg: 'Fired.' };
}

/** Skip to the nightly settlement now. */
export function endDayNow(world) {
  if (world.screen !== 'play') return;
  world.timeLeft = 0;
}
