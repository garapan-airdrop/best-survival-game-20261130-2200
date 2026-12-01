// Embervale — world generation: a forest clearing with a pond, trees, rocks,
// berry bushes, flowers and grass. Everything is placed from the seed, so the
// same seed always grows the same valley.
import { makeRng } from './rng.js';

export const WORLD_W = 2400;
export const WORLD_H = 1800;

export function createWorld(seed) {
  const rng = makeRng(seed);
  const pond = { x: rng.range(700, 1700), y: rng.range(500, 1300), r: rng.range(150, 210) };
  const trees = [];
  const rocks = [];
  const bushes = [];
  const flowers = [];
  const tufts = [];

  const clearOfPond = (x, y, pad) => {
    const dx = x - pond.x;
    const dy = y - pond.y;
    return Math.sqrt(dx * dx + dy * dy) > pond.r + pad;
  };
  const clearOfSpawn = (x, y) => {
    const dx = x - WORLD_W / 2;
    const dy = y - WORLD_H / 2;
    return Math.sqrt(dx * dx + dy * dy) > 170;
  };

  for (let i = 0; i < 110; i++) {
    const x = rng.range(60, WORLD_W - 60);
    const y = rng.range(60, WORLD_H - 60);
    if (!clearOfPond(x, y, 40) || !clearOfSpawn(x, y)) continue;
    trees.push({
      x,
      y,
      kind: rng.pick(['pine', 'pine', 'oak']),
      hp: 3,
      sway: rng.range(0, Math.PI * 2),
      size: rng.range(0.85, 1.25),
    });
  }
  for (let i = 0; i < 42; i++) {
    const x = rng.range(60, WORLD_W - 60);
    const y = rng.range(60, WORLD_H - 60);
    if (!clearOfPond(x, y, 30) || !clearOfSpawn(x, y)) continue;
    rocks.push({ x, y, hp: 3, size: rng.range(0.7, 1.3) });
  }
  for (let i = 0; i < 30; i++) {
    const x = rng.range(80, WORLD_W - 80);
    const y = rng.range(80, WORLD_H - 80);
    if (!clearOfPond(x, y, 30) || !clearOfSpawn(x, y)) continue;
    bushes.push({ x, y, berries: 3, regen: 0 });
  }
  for (let i = 0; i < 70; i++) {
    const x = rng.range(40, WORLD_W - 40);
    const y = rng.range(40, WORLD_H - 40);
    if (!clearOfPond(x, y, 10)) continue;
    flowers.push({ x, y, color: rng.pick(['#e86a92', '#f2c14e', '#b388eb', '#f6f0e6']) });
  }
  for (let i = 0; i < 260; i++) {
    const x = rng.range(30, WORLD_W - 30);
    const y = rng.range(30, WORLD_H - 30);
    if (!clearOfPond(x, y, 0)) continue;
    tufts.push({ x, y, a: rng.range(0, Math.PI * 2) });
  }
  return { w: WORLD_W, h: WORLD_H, pond, trees, rocks, bushes, flowers, tufts, seed };
}

// Nearest harvestable thing to (x, y) inside maxD, or null.
export function nearestResource(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  const scan = (list, type) => {
    for (const it of list) {
      if (it.hp !== undefined && it.hp <= 0) continue;
      if (type === 'bush' && it.berries <= 0) continue;
      const dx = it.x - x;
      const dy = it.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) {
        bestD = d;
        best = { type, item: it, d };
      }
    }
  };
  scan(world.trees, 'tree');
  scan(world.rocks, 'rock');
  scan(world.bushes, 'bush');
  return best;
}

// A tree/rock/bush that blocks walking (solid trunk), or null.
export function solidAt(world, x, y) {
  for (const t of world.trees) {
    if (t.hp <= 0) continue;
    const dx = x - t.x;
    const dy = y - t.y;
    if (dx * dx + dy * dy < 15 * 15) return { x: t.x, y: t.y, r: 15 };
  }
  for (const r of world.rocks) {
    if (r.hp <= 0) continue;
    const dx = x - r.x;
    const dy = y - r.y;
    const rr = 17 * r.size;
    if (dx * dx + dy * dy < rr * rr) return { x: r.x, y: r.y, r: rr };
  }
  return null;
}
