// Embervale — deterministic screenshot scenes for ?shot=name. Each scene
// builds a fixed, seeded moment of the game so the four dossier shots show
// the day cycle, gathering, night danger, and a built camp.
import { makeStructure } from './craft.js';
import { spawnWolf } from './enemies.js';
import { clamp } from './rng.js';
import { DAY_LENGTH } from './main.js';

function centerCamera(G) {
  const p = G.player;
  G.camera.x = clamp(p.x - G.view.w / 2, 0, Math.max(0, G.world.w - G.view.w));
  G.camera.y = clamp(p.y - G.view.h / 2, 0, Math.max(0, G.world.h - G.view.h));
}

function setTime(G, day, timeOfDay) {
  G.day = day;
  G.time = DAY_LENGTH * (day - 1) + DAY_LENGTH * timeOfDay;
  G.updateDaylight();
}

function placeTreeNear(G, dx, dy, hp) {
  const tree = G.world.trees.find((t) => t.hp > 0);
  if (!tree) return null;
  tree.x = G.player.x + dx;
  tree.y = G.player.y + dy;
  tree.hp = hp;
  return tree;
}

function addWolfAt(G, dx, dy) {
  const w = spawnWolf(G.world, G.rng, G.day);
  w.x = G.player.x + dx;
  w.y = G.player.y + dy;
  w.state = 'hunt';
  G.wolves.push(w);
  return w;
}

export function applyShot(G, name) {
  const p = G.player;
  const px = G.world.w / 2;
  const py = G.world.h / 2;
  p.x = px;
  p.y = py;
  G.structures = [];
  G.wolves = [];
  G.toasts = [];
  G.floaters = [];
  G.particles = [];
  G.moveTarget = null;

  if (name === 'gather') {
    setTime(G, 1, 0.3); // bright midday
    p.wood = 8;
    p.stone = 4;
    p.berry = 3;
    p.swing = 0.2;
    const tree = placeTreeNear(G, 62, -18, 2);
    if (tree) {
      p.swingTarget = { x: tree.x, y: tree.y };
      G.addFloater(tree.x, tree.y - 40, '+3 Wood', '#e8c07a');
    }
    // A stump from the last felled tree.
    const stump = G.world.trees.find((t) => t !== tree && t.hp > 0);
    if (stump) {
      stump.x = px - 90;
      stump.y = py + 60;
      stump.hp = 0;
    }
    G.score.gathered = 14;
    G.score.total = 28;
    G.toast('Chop trees, mine stone, pick berries.', '#f6d365');
  } else if (name === 'night') {
    setTime(G, 2, 0.78); // deep night
    p.hp = 82;
    p.hunger = 45;
    p.warm = 88;
    p.torchT = 45;
    p.wood = 6;
    p.stone = 2;
    p.berry = 4;
    G.structures.push(makeStructure('campfire', px + 70, py + 24));
    addWolfAt(G, -250, -120);
    addWolfAt(G, 260, -90);
    addWolfAt(G, -120, 250);
    G.score.kills = 2;
    G.score.built = 1;
    G.score.gathered = 22;
    G.score.total = 100 + 50 + 15 + 44;
    G.toast('Night falls — stay in the light.', '#9fc4ff');
  } else if (name === 'base') {
    setTime(G, 3, 0.52); // dusk at a built camp
    p.hp = 88;
    p.hunger = 72;
    p.warm = 90;
    p.wood = 12;
    p.stone = 8;
    p.berry = 5;
    p.pelts = 2;
    G.structures.push(makeStructure('campfire', px + 64, py + 20));
    G.structures.push(makeStructure('shelter', px - 90, py - 40));
    G.structures.push(makeStructure('spikes', px + 130, py - 70));
    G.structures.push(makeStructure('spikes', px - 150, py + 80));
    G.score.kills = 3;
    G.score.built = 4;
    G.score.gathered = 41;
    G.score.total = 200 + 75 + 60 + 82;
    G.toast('Day 3 — the camp holds.', '#f6d365');
  } else {
    // 'start' (default): morning of day one, first campfire lit.
    setTime(G, 1, 0.18);
    p.wood = 2;
    p.stone = 1;
    G.structures.push(makeStructure('campfire', px + 70, py + 24));
    placeTreeNear(G, -80, -50, 3);
    G.score.total = 0;
    G.toast('Gather wood and stone. Build a campfire before dark.', '#f6d365');
  }
  centerCamera(G);
}
