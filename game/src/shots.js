// Deterministic screenshot scenes: each one builds a fixed game state from the
// seeded RNG alone, so the same URL always renders the same picture.
// ?shot=title|build|crowd|settle&seed=1
// (Scene setups may top up cash: they stage a mid-game street, they are not play.)

import { buildStall, hireStaff, startRun, updateWorld } from './world.js';

/** Step the simulation forward in fixed slices until `until(world)` is true. */
function stepUntil(world, until, maxSeconds = 400) {
  let t = 0;
  while (!until(world) && t < maxSeconds) {
    updateWorld(world, 0.25);
    t += 0.25;
  }
  return t;
}

/** A run with four stalls built and one of each staff hired. */
function baseStreet(world) {
  world.cash = 1500;
  buildStall(world, 0, 'noodle');
  buildStall(world, 1, 'tea');
  buildStall(world, 5, 'ring');
  buildStall(world, 6, 'souvenir');
  hireStaff(world, 'cook');
  hireStaff(world, 'server');
  hireStaff(world, 'cleaner');
}

const SCENES = {
  build(world, ui) {
    world.cash = 900;
    buildStall(world, 0, 'noodle');
    buildStall(world, 1, 'tea');
    buildStall(world, 5, 'ring');
    ui.selectedPlot = 2; // empty plot: the build menu lists all four stall types
    world.timeLeft = 62;
  },
  crowd(world, ui) {
    baseStreet(world);
    stepUntil(world, (s) => s.customers.length >= 12 && s.stats.served >= 8, 120);
    // Show the detail panel of whichever stall earned the most so far.
    let best = 0;
    let bestEarned = -1;
    world.stalls.forEach((s, i) => {
      if (s && s.earnedToday > bestEarned) { bestEarned = s.earnedToday; best = i; }
    });
    ui.selectedPlot = best;
    world.timeLeft = 58;
  },
  settle(world, ui) {
    baseStreet(world);
    // Fast-forward a whole trading day so the ledger holds real numbers.
    stepUntil(world, (s) => s.screen === 'settle', 400);
  },
};

/**
 * Apply a shot scene to a fresh world. Returns nothing; unknown shot names
 * (including 'title') leave the title screen untouched. The ui overrides for
 * the scene are written onto `ui`.
 */
export function applyShot(world, ui, name) {
  const scene = SCENES[name];
  if (!scene) return;
  startRun(world);
  scene(world, ui);
  ui.shot = true;
}
