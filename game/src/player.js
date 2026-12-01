// Embervale — the keeper. Movement, chopping, gathering, eating, and the
// slow drains (hunger, warmth, health) that make the night dangerous.
import { clamp, dist } from './rng.js';
import { solidAt, nearestResource } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    dir: 1, // facing: 1 right, -1 left
    hp: 100,
    hunger: 100,
    warm: 100,
    wood: 0,
    stone: 0,
    berry: 0,
    fiber: 0,
    pelts: 0,
    swing: 0, // swing animation timer
    swingTarget: null,
    torchT: 0, // seconds of carried torch light left
    moving: false,
    hurtT: 0, // invulnerability flash after a bite
  };
}

// Walk with WASD/arrows. Trees and rocks block; the pond slows to a wade.
export function movePlayer(G, dt) {
  const p = G.player;
  const input = G.input;
  let mx = 0;
  let my = 0;
  if (input.held('w', 'arrowup')) my -= 1;
  if (input.held('s', 'arrowdown')) my += 1;
  if (input.held('a', 'arrowleft')) mx -= 1;
  if (input.held('d', 'arrowright')) mx += 1;
  const len = Math.hypot(mx, my) || 1;
  const speed = 175;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.dir = mx < 0 ? -1 : mx > 0 ? 1 : p.dir;
    const nx = p.x + (mx / len) * speed * dt;
    const ny = p.y + (my / len) * speed * dt;
    const pond = G.world.pond;
    const inPond = dist(nx, ny, pond.x, pond.y) < pond.r;
    const step = inPond ? 0.55 : 1;
    const tryX = p.x + (mx / len) * speed * dt * step;
    const tryY = p.y + (my / len) * speed * dt * step;
    if (!solidAt(G.world, tryX, p.y)) p.x = clamp(tryX, 30, G.world.w - 30);
    if (!solidAt(G.world, p.x, tryY)) p.y = clamp(tryY, 30, G.world.h - 30);
  }
}

// Chop / mine / pick / fight: one action against the nearest thing in reach.
// With (px, py) the action targets the clicked point; otherwise it acts
// around the player (Space key). Reach is capped so the keeper cannot chop
// a tree on the other side of the clearing.
export function doAction(G, px, py) {
  const p = G.player;
  if (p.swing > 0) return;
  p.swing = 0.28;
  // Wolves first — self-defence outranks gathering.
  let wolf = null;
  let wolfD = 95;
  for (const w of G.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf) {
    wolf.hp -= 25;
    p.swingTarget = { x: wolf.x, y: wolf.y };
    G.sfx.chop();
    G.burst(wolf.x, wolf.y, '#c94f5e', 6);
    G.addFloater(wolf.x, wolf.y - 18, '-25', '#ff9aa2');
    return;
  }
  const ax = px ?? p.x;
  const ay = py ?? p.y;
  const res = nearestResource(G.world, ax, ay, 110);
  if (!res || dist(p.x, p.y, res.item.x, res.item.y) > 175) {
    p.swingTarget = { x: ax, y: ay };
    return;
  }
  p.swingTarget = { x: res.item.x, y: res.item.y };
  G.sfx.chop();
  if (res.type === 'tree') {
    res.item.hp -= 1;
    G.burst(res.item.x, res.item.y - 20, '#8a6b46', 5);
    if (res.item.hp <= 0) {
      p.wood += 3;
      G.score.gathered += 3;
      G.addFloater(res.item.x, res.item.y - 34, '+3 Wood', '#e8c07a');
      G.sfx.pickup();
    }
  } else if (res.type === 'rock') {
    res.item.hp -= 1;
    G.burst(res.item.x, res.item.y - 10, '#9aa5b1', 5);
    if (res.item.hp <= 0) {
      p.stone += 3;
      G.score.gathered += 3;
      G.addFloater(res.item.x, res.item.y - 24, '+3 Stone', '#c7d0da');
      G.sfx.pickup();
    }
  } else {
    res.item.berries -= 1;
    res.item.regen = 25;
    p.berry += 2;
    G.score.gathered += 2;
    G.addFloater(res.item.x, res.item.y - 24, '+2 Berry', '#e86a92');
    G.sfx.pickup();
  }
}

export function eatBerry(G) {
  const p = G.player;
  if (p.berry <= 0) {
    G.toast('No berries — pick a bush first.', '#e86a92');
    return;
  }
  if (p.hunger >= 99) {
    G.toast('Already full.', '#c7d0da');
    return;
  }
  p.berry -= 1;
  p.hunger = clamp(p.hunger + 30, 0, 100);
  G.sfx.eat();
  G.addFloater(p.x, p.y - 30, '+30 Food', '#e86a92');
}

// The slow drains. Returns nothing; sets mode 'over' when the keeper falls.
export function updateNeeds(G, dt) {
  const p = G.player;
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.torchT > 0) p.torchT -= dt;

  p.hunger = clamp(p.hunger - dt * (100 / 260), 0, 100);
  if (p.hunger <= 0) {
    p.hp -= 2.2 * dt;
    if (G.time - (G.lastStarveToast || -99) > 6) {
      G.lastStarveToast = G.time;
      G.toast('Starving! Eat berries (F).', '#ff9aa2');
    }
  }

  const nearFire = G.nearFire(p.x, p.y, 230);
  const nearShelter = G.nearStructure('shelter', p.x, p.y, 150);
  const night = G.daylight < 0.35;
  if (night && !nearFire && p.torchT <= 0) {
    p.warm = clamp(p.warm - dt * (100 / 150), 0, 100);
    if (p.warm <= 0) {
      p.hp -= 2.6 * dt;
      if (G.time - (G.lastColdToast || -99) > 6) {
        G.lastColdToast = G.time;
        G.toast('Freezing! Get to a campfire or light a torch.', '#9fc4ff');
      }
    }
  } else if (!night || nearFire || p.torchT > 0) {
    p.warm = clamp(p.warm + dt * (night ? 6 : 14), 0, 100);
  }
  if (nearShelter && p.hp < 100) p.hp = clamp(p.hp + 2.5 * dt, 0, 100);
  if (p.hp <= 0) {
    p.hp = 0;
    G.mode = 'over';
    G.sfx.gameOver();
  }
}
