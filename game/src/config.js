// Lantern Street Tycoon — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** Seconds of open trading in one in-game day. */
export const DAY_LENGTH = 90;

/** How many days a run lasts. */
export const MAX_DAY = 30;

/** Net worth at or above this wins the run. */
export const WIN_NET_WORTH = 25000;

/** Cash below this at settlement means bankruptcy. */
export const BANKRUPT_CASH = -50;

/** Starting cash. */
export const START_CASH = 400;

/** Daily ground rent for the whole street, charged at settlement. */
export const DAILY_RENT = 40;

/** A stall refunds this share of its invested value when demolished or counted. */
export const RESALE_RATE = 0.6;

/** The street's buildable plots: two rows of five. */
export const PLOTS = [];
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 5; col++) {
    PLOTS.push({
      id: row * 5 + col,
      x: 24 + col * 196,
      y: 92 + row * 208,
      w: 184,
      h: 132,
      // Where a customer stands while being served / waiting.
      frontX: 24 + col * 196 + 92,
      frontY: 92 + row * 208 + 132 + 8,
    });
  }
}

/**
 * Stall types. price: what a customer pays per visit at level 1.
 * serve: seconds one customer takes at the counter at level 1.
 * build: cost to build. upCost: cost to reach the next level (times level).
 * appeal: how strongly the stall pulls walk-in customers.
 * colour: awning colour; shape: which silhouette the renderer draws.
 */
export const STALL_TYPES = {
  noodle: {
    key: 'noodle', name: 'Noodle Stall', short: 'Noodles', icon: '🍜',
    build: 150, price: 8, serve: 8, appeal: 1.0,
    colour: '#e2574c', dark: '#8f2f27', shape: 'bowl',
    blurb: 'Steaming bowls. Fast, cheap, always busy.',
  },
  tea: {
    key: 'tea', name: 'Bubble Tea', short: 'Bubble Tea', icon: '🧋',
    build: 220, price: 6, serve: 6, appeal: 1.2,
    colour: '#f2a541', dark: '#9a6214', shape: 'cup',
    blurb: 'Sweet milk tea. Quick sales, happy queues.',
  },
  ring: {
    key: 'ring', name: 'Ring Toss', short: 'Ring Toss', icon: '🎯',
    build: 300, price: 5, serve: 5, appeal: 1.4,
    colour: '#4f9de0', dark: '#265a8f', shape: 'rings',
    blurb: 'Toss a ring, win a prize. Pure profit, slow-ish.',
  },
  souvenir: {
    key: 'souvenir', name: 'Souvenirs', short: 'Souvenirs', icon: '🏮',
    build: 400, price: 14, serve: 12, appeal: 0.8,
    colour: '#9b6dd6', dark: '#5b3a8a', shape: 'lantern',
    blurb: 'Handmade lanterns. Slow, but each sale is big.',
  },
};
export const STALL_ORDER = ['noodle', 'tea', 'ring', 'souvenir'];

/** Level multipliers: price and speed grow, service time shrinks. */
export const LEVEL = {
  max: 3,
  priceMul: [1, 1.35, 1.8],
  speedMul: [1, 1.3, 1.7],
  appealMul: [1, 1.15, 1.35],
};

/** Staff kinds. wage: charged every night per head. */
export const STAFF_TYPES = {
  cook: {
    key: 'cook', name: 'Cook', icon: '👨‍🍳', wage: 50,
    blurb: 'Serves 35% faster at every stall.',
  },
  server: {
    key: 'server', name: 'Server', icon: '🧑‍💼', wage: 35,
    blurb: 'Customers wait 40% longer, tip more.',
  },
  cleaner: {
    key: 'cleaner', name: 'Cleaner', icon: '🧹', wage: 20,
    blurb: 'Keeps stalls spotless; dirty stalls repel customers.',
  },
};
export const STAFF_ORDER = ['cook', 'server', 'cleaner'];

/** Customer tuning. */
export const CUSTOMER = {
  walkSpeed: 95,
  patience: 26,          // seconds of waiting before storming off
  patienceJitter: 10,
  tipRate: 0.25,         // share of price added as tip when very happy
  maxOnStreet: 26,
  baseSpawnInterval: 5.0, // seconds between arrivals at reputation 3
};

/** Reputation runs 0..5 stars; it steers spawn rate, tips and walk-ins. */
export const REPUTATION = {
  start: 3,
  happyGain: 0.03,
  angryLoss: 0.06,
  tipBonusPerStar: 0.05,
};

export const PALETTE = {
  skyTop: '#1a1440',
  skyBottom: '#2c1a4d',
  street: '#241a33',
  walkway: '#3a2b52',
  plotEmpty: '#33264a',
  plotEdge: '#6b558f',
  panel: '#1e1633',
  panelEdge: '#574a80',
  panelLight: '#2a2050',
  text: '#f5eedd',
  muted: '#b8aed4',
  gold: '#f2c94c',
  green: '#5ec97a',
  red: '#e2574c',
  blue: '#4f9de0',
  lantern: '#ff5a3c',
  lanternGlow: 'rgba(255, 110, 60, 0.35)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** localStorage key for the best net worth. */
export const BEST_KEY = 'lantern-street-tycoon.best';
