// Embervale — wolves. They spawn at the forest edge after dusk, hunt the
// keeper, and refuse to step into campfire light. Killed wolves drop pelts.
import { clamp, dist } from './rng.js';

export function spawnWolf(world, rng, day) {
  const edge = rng.int(0, 3);
  const m = 70;
  let x;
  let y;
  if (edge === 0) {
    x = rng.range(m, world.w - m);
    y = m;
  } else if (edge === 1) {
    x = rng.range(m, world.w - m);
    y = world.h - m;
  } else if (edge === 2) {
    x = m;
    y = rng.range(m, world.h - m);
  } else {
    x = world.w - m;
    y = rng.range(m, world.h - m);
  }
  return {
    x,
    y,
    hp: 50,
    state: 'hunt',
    speed: 118 + Math.min(42, day * 6),
    attackCd: 0,
    howlCd: rng.range(2, 6),
    phase: rng.range(0, Math.PI * 2),
  };
}

// Is (x, y) inside the light of any lit campfire? Wolves will not enter.
export function inCampfireLight(structures, x, y) {
  for (const s of structures) {
    if (s.type === 'campfire' && dist(x, y, s.x, s.y) < 205) return true;
  }
  return false;
}

export function updateWolves(G, dt) {
  const { player, wolves, structures, rng } = G;
  for (const w of wolves) {
    w.attackCd -= dt;
    w.howlCd -= dt;
    if (w.howlCd <= 0) {
      w.howlCd = rng.range(6, 12);
      G.sfx.wolf();
    }
    const d = dist(w.x, w.y, player.x, player.y);
    const inLight = inCampfireLight(structures, w.x, w.y);
    const playerLit = inCampfireLight(structures, player.x, player.y);
    if (w.state === 'hunt') {
      if (d < 30 && w.attackCd <= 0) {
        // Bite.
        w.attackCd = 1.1;
        G.hurtPlayer(9, w.x, w.y);
      } else if (playerLit && d < 260) {
        // Circle the firelight instead of charging in.
        const ang = Math.atan2(w.y - player.y, w.x - player.x) + dt * 0.55;
        const tx = player.x + Math.cos(ang) * 235;
        const ty = player.y + Math.sin(ang) * 235;
        w.x += clamp(tx - w.x, -w.speed * dt, w.speed * dt);
        w.y += clamp(ty - w.y, -w.speed * dt, w.speed * dt);
      } else if (!inLight || d < 90) {
        const nx = (player.x - w.x) / (d || 1);
        const ny = (player.y - w.y) / (d || 1);
        w.x += nx * w.speed * dt;
        w.y += ny * w.speed * dt;
      }
      // A wolf that wandered into light backs out.
      if (inLight && d > 120) {
        const nx = (w.x - player.x) / (d || 1);
        const ny = (w.y - player.y) / (d || 1);
        w.x += nx * w.speed * 0.7 * dt;
        w.y += ny * w.speed * 0.7 * dt;
      }
    }
    w.x = clamp(w.x, 30, G.world.w - 30);
    w.y = clamp(w.y, 30, G.world.h - 30);
  }
  // Remove the dead, drop a pelt where each fell.
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].hp <= 0) {
      const w = wolves[i];
      wolves.splice(i, 1);
      player.pelts += 1;
      G.score.kills += 1;
      G.addFloater(w.x, w.y - 20, '+1 Pelt', '#e8b4b8');
      G.burst(w.x, w.y, '#9aa5b1', 10);
    }
  }
}
