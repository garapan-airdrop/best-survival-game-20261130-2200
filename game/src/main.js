// Embervale — game orchestration: the loop, day/night cycle, wolf spawns,
// crafting keys, click-to-gather, and the deterministic screenshot mode
// (?shot=name&seed=N renders one settled frame and stops).
import { createWorld } from './world.js';
import { makeRng, clamp, dist } from './rng.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { createPlayer, movePlayer, doAction, eatBerry, updateNeeds } from './player.js';
import { spawnWolf, updateWolves } from './enemies.js';
import { RECIPES, canAfford, pay, makeStructure, updateSpikes } from './craft.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';

export const DAY_LENGTH = 120; // seconds per full day/night cycle

export function createGame(canvas) {
  const params = new URLSearchParams(location.search);
  const seed = params.get('seed') || 'embervale-1';
  const rng = makeRng(seed);
  const world = createWorld(seed);
  const G = {
    canvas,
    ctx: canvas.getContext('2d'),
    view: { w: window.innerWidth, h: window.innerHeight },
    lightCanvas: document.createElement('canvas'),
    world,
    rng,
    seed,
    player: createPlayer(world.w / 2, world.h / 2),
    wolves: [],
    structures: [],
    particles: [],
    floaters: [],
    toasts: [],
    input: new Input(canvas),
    sfx: new Sfx(),
    time: DAY_LENGTH * 0.18, // start on a bright morning
    day: 1,
    daylight: 1,
    mode: 'title',
    camera: { x: 0, y: 0 },
    score: { kills: 0, built: 0, gathered: 0, total: 0 },
    spawnTimer: 6,
    moveTarget: null,
    lastStarveToast: -99,
    lastColdToast: -99,
    shot: params.get('shot'),
  };
  G.lightCanvas.width = G.view.w;
  G.lightCanvas.height = G.view.h;

  G.updateDaylight = () => {
    const tod = (G.time / DAY_LENGTH) % 1;
    G.timeOfDay = tod;
    G.daylight = 0.5 + 0.5 * Math.cos((tod - 0.25) * Math.PI * 2);
    return tod;
  };
  G.nearFire = (x, y, r) => {
    for (const s of G.structures) {
      if (s.type === 'campfire' && dist(x, y, s.x, s.y) < r) return true;
    }
    return false;
  };
  G.nearStructure = (type, x, y, r) => {
    for (const s of G.structures) {
      if (s.type === type && dist(x, y, s.x, s.y) < r) return true;
    }
    return false;
  };
  G.hurtPlayer = (dmg) => {
    const p = G.player;
    if (p.hurtT > 0 || G.mode !== 'playing') return;
    p.hp -= dmg;
    p.hurtT = 0.7;
    G.sfx.hurt();
    G.burst(p.x, p.y - 10, '#c94f5e', 8);
    G.addFloater(p.x, p.y - 30, `-${dmg}`, '#ff9aa2');
  };
  G.addFloater = (x, y, text, color) => {
    G.floaters.push({ x, y, text, color, life: 1.2 });
  };
  G.burst = (x, y, color, n) => {
    for (let i = 0; i < n; i++) {
      const a = G.rng.range(0, Math.PI * 2);
      const sp = G.rng.range(20, 70);
      G.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        color,
        life: 0.5,
        max: 0.5,
      });
    }
  };
  G.toast = (text, color) => {
    G.toasts.push({ text, color: color || '#fff', life: 3.5 });
    if (G.toasts.length > 3) G.toasts.shift();
  };
  G.canCraft = (key) => {
    const recipe = Object.values(RECIPES).find((r) => r.key === key);
    return recipe ? canAfford(G.player, recipe) : false;
  };
  G.tryCraft = (key) => {
    const recipe = Object.entries(RECIPES).find(([, r]) => r.key === key)?.[1];
    if (!recipe) return;
    const p = G.player;
    if (!canAfford(p, recipe)) {
      const missing = Object.entries(recipe.cost)
        .filter(([res, n]) => (p[res] || 0) < n)
        .map(([res, n]) => `${n - (p[res] || 0)} more ${res}`)
        .join(', ');
      G.toast(`Need ${missing}.`, '#f2c14e');
      return;
    }
    pay(p, recipe);
    if (key === '3') {
      p.torchT = 60;
      G.toast('Torch lit — 60s of carried light.', '#f6d365');
    } else {
      let x = clamp(p.x + p.dir * 46, 40, G.world.w - 40);
      let y = clamp(p.y + 14, 40, G.world.h - 40);
      const pond = G.world.pond;
      const dPond = dist(x, y, pond.x, pond.y);
      if (dPond < pond.r + 30) {
        const a = Math.atan2(y - pond.y, x - pond.x);
        x = pond.x + Math.cos(a) * (pond.r + 34);
        y = pond.y + Math.sin(a) * (pond.r + 34);
      }
      const type = key === '1' ? 'campfire' : key === '2' ? 'spikes' : 'shelter';
      G.structures.push(makeStructure(type, x, y));
      G.score.built += 1;
      G.toast(`${recipe.name} built.`, '#f6d365');
    }
    G.sfx.craft();
  };

  function reset() {
    G.world = createWorld(G.seed);
    G.player = createPlayer(G.world.w / 2, G.world.h / 2);
    G.wolves = [];
    G.structures = [];
    G.particles = [];
    G.floaters = [];
    G.toasts = [];
    G.time = DAY_LENGTH * 0.18;
    G.day = 1;
    G.score = { kills: 0, built: 0, gathered: 0, total: 0 };
    G.spawnTimer = 6;
    G.moveTarget = null;
    G.mode = 'playing';
    G.toast('Gather wood and stone. Build a campfire before dark.', '#f6d365');
  }
  G.reset = reset;

  function update(dt) {
    const prevTod = (G.time / DAY_LENGTH) % 1;
    G.time += dt;
    const tod = G.updateDaylight();
    if (tod < prevTod) {
      // Dawn: a new day begins, the wolves retreat.
      G.day += 1;
      for (const w of G.wolves) w.state = 'flee';
      G.toast(`Day ${G.day} — the wolves retreat.`, '#f6d365');
      G.sfx.dawn();
    }

    movePlayer(G, dt);
    // Click-to-walk.
    if (G.moveTarget && !G.input.held('w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright')) {
      const p = G.player;
      const d = dist(p.x, p.y, G.moveTarget.x, G.moveTarget.y);
      if (d < 14) {
        G.moveTarget = null;
      } else {
        const nx = (G.moveTarget.x - p.x) / d;
        const ny = (G.moveTarget.y - p.y) / d;
        p.x = clamp(p.x + nx * 175 * dt, 30, G.world.w - 30);
        p.y = clamp(p.y + ny * 175 * dt, 30, G.world.h - 30);
        p.dir = nx < 0 ? -1 : 1;
        p.moving = true;
      }
    }

    if (G.input.wasPressed(' ')) doAction(G);
    if (G.input.wasPressed('f')) eatBerry(G);
    if (G.input.wasPressed('p')) {
      G.mode = 'paused';
      G.input.endTick();
      return;
    }
    for (const key of ['1', '2', '3', '4']) {
      if (G.input.wasPressed(key)) G.tryCraft(key);
    }
    const click = G.input.takeClick();
    if (click) {
      G.sfx.unlock();
      const wx = click.x + G.camera.x;
      const wy = click.y + G.camera.y;
      if (dist(wx, wy, G.player.x, G.player.y) < 170) doAction(G, wx, wy);
      else G.moveTarget = { x: clamp(wx, 30, G.world.w - 30), y: clamp(wy, 30, G.world.h - 30) };
    }

    updateNeeds(G, dt);
    if (G.mode !== 'playing') return;
    updateWolves(G, dt);
    updateSpikes(G, dt);

    // Fleeing wolves run off and leave.
    for (let i = G.wolves.length - 1; i >= 0; i--) {
      const w = G.wolves[i];
      if (w.state !== 'flee') continue;
      const d = dist(w.x, w.y, G.player.x, G.player.y) || 1;
      w.x += ((w.x - G.player.x) / d) * w.speed * 1.3 * dt;
      w.y += ((w.y - G.player.y) / d) * w.speed * 1.3 * dt;
      if (d > 850) G.wolves.splice(i, 1);
    }

    // Night spawns.
    if (G.daylight < 0.35) {
      G.spawnTimer -= dt;
      const cap = Math.min(2 + G.day, 6);
      if (G.spawnTimer <= 0 && G.wolves.filter((w) => w.state === 'hunt').length < cap) {
        G.wolves.push(spawnWolf(G.world, G.rng, G.day));
        G.spawnTimer = 9;
      }
    } else {
      G.spawnTimer = Math.min(G.spawnTimer, 4);
    }

    // Berry bushes regrow.
    for (const b of G.world.bushes) {
      if (b.berries < 3 && b.regen > 0) {
        b.regen -= dt;
        if (b.regen <= 0) b.berries = 3;
      }
    }

    // Particles, floaters, toasts.
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const pt = G.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      if (pt.life <= 0) G.particles.splice(i, 1);
    }
    for (let i = G.floaters.length - 1; i >= 0; i--) {
      const f = G.floaters[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) G.floaters.splice(i, 1);
    }
    for (let i = G.toasts.length - 1; i >= 0; i--) {
      G.toasts[i].life -= dt;
      if (G.toasts[i].life <= 0) G.toasts.splice(i, 1);
    }

    G.score.total = (G.day - 1) * 100 + G.score.kills * 25 + G.score.built * 15 + G.score.gathered * 2;

    // Camera follows the keeper.
    const tx = clamp(G.player.x - G.view.w / 2, 0, Math.max(0, G.world.w - G.view.w));
    const ty = clamp(G.player.y - G.view.h / 2, 0, Math.max(0, G.world.h - G.view.h));
    G.camera.x += (tx - G.camera.x) * Math.min(1, 8 * dt);
    G.camera.y += (ty - G.camera.y) * Math.min(1, 8 * dt);
    G.input.endTick();
  }

  function frame(t, last) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    if (G.mode === 'playing') update(dt);
    else G.time += dt; // keep flames and trees swaying on menu screens
    G.updateDaylight();
    if (G.mode === 'title') {
      const tx = clamp(G.player.x - G.view.w / 2, 0, Math.max(0, G.world.w - G.view.w));
      const ty = clamp(G.player.y - G.view.h / 2, 0, Math.max(0, G.world.h - G.view.h));
      G.camera.x = tx;
      G.camera.y = ty;
    }
    drawGame(G);
    if (G.mode === 'title') {
      const click = G.input.takeClick();
      if (click || G.input.wasPressed('enter') || G.input.wasPressed(' ')) {
        G.sfx.unlock();
        G.mode = 'playing';
        G.toast('Gather wood and stone. Build a campfire before dark.', '#f6d365');
      }
      G.input.endTick();
    } else if (G.mode === 'over') {
      if (G.input.wasPressed('r')) reset();
      G.input.endTick();
    } else if (G.mode === 'paused') {
      if (G.input.wasPressed('p') || G.input.wasPressed('escape')) G.mode = 'playing';
      G.input.endTick();
    }
    requestAnimationFrame((nt) => frame(nt, t));
  }

  function resize() {
    G.view.w = window.innerWidth;
    G.view.h = window.innerHeight;
    G.canvas.width = G.view.w;
    G.canvas.height = G.view.h;
    G.lightCanvas.width = G.view.w;
    G.lightCanvas.height = G.view.h;
  }
  window.addEventListener('resize', resize);
  resize();
  G.camera.x = clamp(G.player.x - G.view.w / 2, 0, Math.max(0, G.world.w - G.view.w));
  G.camera.y = clamp(G.player.y - G.view.h / 2, 0, Math.max(0, G.world.h - G.view.h));
  G.updateDaylight();

  if (G.shot) {
    // Deterministic screenshot mode: build the scene, settle a few ticks,
    // render once, and stop. The screenshot tool captures the last frame.
    applyShot(G, G.shot);
    G.mode = 'playing';
    for (let i = 0; i < 12; i++) {
      G.time += 1 / 30;
      G.updateDaylight();
    }
    drawGame(G);
    window.__shotReady = true;
    return G;
  }

  requestAnimationFrame((t) => frame(t, t));
  return G;
}
