// Embervale — all drawing. Procedural canvas art: no image assets, no
// network. Ground and sky shift with the day cycle; at night a lighting
// layer darkens the world except around fires and the keeper's lantern.
import { clamp, lerp, dist } from './rng.js';

function mix(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function css(c, a) {
  return a === undefined ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

const DAY = {
  groundA: [96, 143, 78],
  groundB: [70, 116, 62],
  grass: [52, 96, 50],
};
const NIGHT = {
  groundA: [26, 42, 50],
  groundB: [20, 34, 44],
  grass: [30, 52, 48],
};

export function drawGame(G) {
  const { ctx, view } = G;
  const dl = G.daylight;
  const gA = mix(NIGHT.groundA, DAY.groundA, dl);
  const gB = mix(NIGHT.groundB, DAY.groundB, dl);
  const cam = G.camera;

  // Ground.
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, css(gA));
  grad.addColorStop(1, css(gB));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Pond.
  const pond = G.world.pond;
  ctx.fillStyle = css(mix([18, 38, 66], [46, 106, 148], dl));
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.r, pond.r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = css(mix([40, 70, 96], [110, 180, 210], dl), 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = css(mix([60, 90, 120], [160, 210, 235], dl), 0.35);
  ctx.beginPath();
  ctx.ellipse(pond.x - 20, pond.y - 8, pond.r * 0.5, pond.r * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Grass tufts and flowers.
  const grassC = mix(NIGHT.grass, DAY.grass, dl);
  ctx.strokeStyle = css(grassC, 0.9);
  ctx.lineWidth = 1.6;
  for (const t of G.world.tufts) {
    if (!onScreen(G, t.x, t.y, 40)) continue;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y);
    ctx.lineTo(t.x - 5, t.y - 7);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - 9);
    ctx.moveTo(t.x + 4, t.y);
    ctx.lineTo(t.x + 5, t.y - 7);
    ctx.stroke();
  }
  for (const f of G.world.flowers) {
    if (!onScreen(G, f.x, f.y, 20)) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Entities sorted by y for depth.
  const ents = [];
  for (const t of G.world.trees) ents.push({ y: t.y, k: 'tree', it: t });
  for (const r of G.world.rocks) ents.push({ y: r.y, k: 'rock', it: r });
  for (const b of G.world.bushes) ents.push({ y: b.y, k: 'bush', it: b });
  for (const s of G.structures) ents.push({ y: s.y, k: 'struct', it: s });
  ents.push({ y: G.player.y, k: 'player', it: G.player });
  for (const w of G.wolves) ents.push({ y: w.y, k: 'wolf', it: w });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) {
    if (!onScreen(G, e.it.x, e.it.y, 120)) continue;
    if (e.k === 'tree') drawTree(ctx, e.it, dl, G.time);
    else if (e.k === 'rock') drawRock(ctx, e.it, dl);
    else if (e.k === 'bush') drawBush(ctx, e.it, dl);
    else if (e.k === 'struct') drawStructure(ctx, e.it, dl, G.time);
    else if (e.k === 'player') drawPlayer(ctx, e.it, dl, G.time);
    else drawWolf(ctx, e.it, dl, G.time);
  }

  // Particles and floating text.
  for (const p of G.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.globalAlpha = clamp(f.life / 1.2, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawLighting(G);
  drawNightEyes(G);
  drawHUD(G);
  if (G.mode === 'title') drawTitle(G);
  else if (G.mode === 'over') drawGameOver(G);
  else if (G.mode === 'paused') drawPaused(G);
}

function onScreen(G, x, y, pad) {
  const c = G.camera;
  return x > c.x - pad && x < c.x + G.view.w + pad && y > c.y - pad && y < c.y + G.view.h + pad;
}

function shadow(ctx, x, y, rx) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, rx, rx * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, t, dl, time) {
  shadow(ctx, t.x, t.y, 20 * t.size);
  const lean = t.hp < 3 ? (3 - t.hp) * 0.06 : 0;
  const sway = Math.sin(time * 0.9 + t.sway) * 0.02;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(lean + sway);
  const s = t.size;
  if (t.hp <= 0) {
    ctx.fillStyle = css(mix([60, 44, 30], [122, 90, 58], dl));
    ctx.fillRect(-9 * s, -8, 18 * s, 8);
    ctx.fillStyle = css(mix([90, 66, 44], [170, 128, 84], dl));
    ctx.beginPath();
    ctx.ellipse(0, -8, 9 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = css(mix([52, 38, 26], [96, 66, 40], dl));
  ctx.fillRect(-3.5 * s, -16 * s, 7 * s, 18 * s);
  if (t.kind === 'pine') {
    const greens = [[34, 84, 48], [40, 98, 56], [48, 112, 64]];
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * s;
      const y0 = (-14 - i * 20) * s;
      ctx.fillStyle = css(mix([16, 34, 26], greens[i], dl));
      ctx.beginPath();
      ctx.moveTo(-w / 2, y0);
      ctx.lineTo(0, y0 - 26 * s);
      ctx.lineTo(w / 2, y0);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const greens = [[58, 112, 52], [66, 128, 60], [76, 142, 68]];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = css(mix([26, 44, 30], greens[i], dl));
      ctx.beginPath();
      ctx.arc([-16, 14, 0][i] * s, (-34 - i * 8) * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRock(ctx, r, dl) {
  shadow(ctx, r.x, r.y, 18 * r.size);
  if (r.hp <= 0) {
    ctx.fillStyle = css(mix([60, 66, 74], [130, 138, 148], dl));
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(r.x - 12 + i * 12, r.y - 4 + (i % 2) * 4, 7 * r.size, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = css(mix([58, 64, 72], [128, 136, 148], dl));
  ctx.beginPath();
  ctx.moveTo(r.x - 18 * r.size, r.y);
  ctx.lineTo(r.x - 10 * r.size, r.y - 18 * r.size);
  ctx.lineTo(r.x + 8 * r.size, r.y - 20 * r.size);
  ctx.lineTo(r.x + 18 * r.size, r.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(mix([80, 88, 98], [168, 176, 188], dl), 0.7);
  ctx.beginPath();
  ctx.moveTo(r.x - 10 * r.size, r.y - 18 * r.size);
  ctx.lineTo(r.x + 8 * r.size, r.y - 20 * r.size);
  ctx.lineTo(r.x + 2 * r.size, r.y - 8 * r.size);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, b, dl) {
  shadow(ctx, b.x, b.y, 16);
  ctx.fillStyle = css(mix([22, 46, 30], [44, 96, 58], dl));
  for (const [ox, oy, r] of [[-10, -4, 11], [8, -6, 12], [0, -12, 12], [12, 2, 9]]) {
    ctx.beginPath();
    ctx.arc(b.x + ox, b.y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (b.berries > 0) {
    ctx.fillStyle = '#e86a92';
    for (let i = 0; i < b.berries; i++) {
      ctx.beginPath();
      ctx.arc(b.x - 8 + i * 8, b.y - 8 - (i % 2) * 5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStructure(ctx, s, dl, time) {
  shadow(ctx, s.x, s.y, 22);
  if (s.type === 'campfire') {
    ctx.fillStyle = css(mix([58, 64, 72], [128, 136, 148], dl));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = css(mix([52, 38, 26], [96, 66, 40], dl));
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y - 2);
    ctx.lineTo(s.x + 12, s.y + 2);
    ctx.moveTo(s.x - 12, s.y + 2);
    ctx.lineTo(s.x + 12, s.y - 2);
    ctx.stroke();
    const fl = 1 + Math.sin(time * 11 + s.flicker) * 0.18;
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 10, 7 * fl, 12 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 8, 3.5 * fl, 7 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.type === 'spikes') {
    ctx.fillStyle = css(mix([60, 44, 30], [122, 90, 58], dl));
    for (const [ox, oy] of [[-12, 2], [0, -4], [12, 2]]) {
      ctx.beginPath();
      ctx.moveTo(s.x + ox - 5, s.y + 6);
      ctx.lineTo(s.x + ox, s.y + oy - 16);
      ctx.lineTo(s.x + ox + 5, s.y + 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.type === 'shelter') {
    ctx.fillStyle = css(mix([52, 38, 26], [96, 66, 40], dl));
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y + 6);
    ctx.lineTo(s.x, s.y - 30);
    ctx.lineTo(s.x + 26, s.y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = css(mix([26, 20, 16], [58, 44, 32], dl));
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y + 6);
    ctx.lineTo(s.x, s.y - 12);
    ctx.lineTo(s.x + 10, s.y + 6);
    ctx.closePath();
    ctx.fill();
  } else if (s.type === 'torch') {
    ctx.strokeStyle = css(mix([52, 38, 26], [96, 66, 40], dl));
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 4);
    ctx.lineTo(s.x, s.y - 16);
    ctx.stroke();
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 20, 4.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, dl, time) {
  shadow(ctx, p.x, p.y, 14);
  const bob = p.moving ? Math.sin(time * 12) * 2 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  if (p.hurtT > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // Cloak.
  ctx.fillStyle = '#8e2f3c';
  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.lineTo(0, -16);
  ctx.lineTo(11, 6);
  ctx.closePath();
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#6d2230';
  ctx.beginPath();
  ctx.arc(0, -16, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d8b3';
  ctx.beginPath();
  ctx.arc(p.dir * 2, -15, 5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern glow in hand.
  const lx = p.dir * 14;
  const lg = ctx.createRadialGradient(lx, -6, 1, lx, -6, 14);
  lg.addColorStop(0, 'rgba(246, 211, 101, 0.9)');
  lg.addColorStop(1, 'rgba(246, 211, 101, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, -6, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6d365';
  ctx.beginPath();
  ctx.arc(lx, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Swing arc.
  if (p.swing > 0 && p.swingTarget) {
    const a = Math.atan2(p.swingTarget.y - p.y, p.swingTarget.x - p.x);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x - p.x, p.y - p.y, 26, a - 0.9, a + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWolf(ctx, w, dl, time) {
  shadow(ctx, w.x, w.y, 16);
  const run = Math.sin(time * 14 + w.phase) * 2;
  ctx.save();
  ctx.translate(w.x, w.y + run * 0.3);
  const dir = 1;
  ctx.fillStyle = css(mix([52, 56, 64], [122, 128, 138], dl));
  ctx.beginPath();
  ctx.ellipse(0, -6, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16 * dir, -12, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -18);
  ctx.lineTo(14, -26);
  ctx.lineTo(18, -18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, -4);
  ctx.quadraticCurveTo(-26, -10 + run, -24, -2);
  ctx.strokeStyle = css(mix([52, 56, 64], [122, 128, 138], dl));
  ctx.lineWidth = 4;
  ctx.stroke();
  // Eyes glow at night.
  ctx.fillStyle = dl < 0.4 ? '#ff5a5a' : '#2b2b2b';
  ctx.beginPath();
  ctx.arc(18 * dir, -13, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// After the lighting layer: wolf eyes glow in the dark, so the night threat
// reads even when the bodies are swallowed by darkness.
function drawNightEyes(G) {
  if (G.daylight >= 0.6) return;
  const { ctx, view } = G;
  const cam = G.camera;
  for (const w of G.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y - 12;
    if (sx < -20 || sx > view.w + 20 || sy < -20 || sy > view.h + 20) continue;
    const glow = ctx.createRadialGradient(sx, sy, 1, sx, sy, 12);
    glow.addColorStop(0, 'rgba(255, 90, 90, 0.55)');
    glow.addColorStop(1, 'rgba(255, 90, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.arc(sx - 3.5, sy, 2.2, 0, Math.PI * 2);
    ctx.arc(sx + 3.5, sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLighting(G) {
  const { ctx, view } = G;
  const darkness = clamp((1 - G.daylight) * 0.85, 0, 0.85);
  if (darkness <= 0.02) return;
  const lc = G.lightCanvas;
  const lctx = lc.getContext('2d');
  lctx.clearRect(0, 0, view.w, view.h);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(5, 9, 26, ${darkness})`;
  lctx.fillRect(0, 0, view.w, view.h);
  lctx.globalCompositeOperation = 'destination-out';
  const cam = G.camera;
  const hole = (wx, wy, r) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = lctx.createRadialGradient(sx, sy, 8, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, r, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const s of G.structures) {
    if (s.type === 'campfire') hole(s.x, s.y, 235);
    if (s.type === 'torch') hole(s.x, s.y, 150);
  }
  hole(G.player.x, G.player.y, G.player.torchT > 0 ? 175 : 95);
  ctx.drawImage(lc, 0, 0);
}

// ---------- HUD & screens ----------

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.5, Math.max(0, (w - 3) * clamp(frac, 0, 1)), h - 3, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function drawHUD(G) {
  const { ctx, view } = G;
  const p = G.player;
  if (G.mode === 'title') return;
  // Top-left vitals.
  bar(ctx, 14, 14, 190, 18, p.hp / 100, '#c94f5e', `HP ${Math.ceil(p.hp)}`);
  bar(ctx, 14, 38, 190, 18, p.hunger / 100, '#e08a3c', `Food ${Math.ceil(p.hunger)}`);
  bar(ctx, 14, 62, 190, 18, p.warm / 100, '#5aa0e0', `Warm ${Math.ceil(p.warm)}`);
  // Top-center day dial.
  const cx = view.w / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(cx - 110, 12, 220, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${G.day}`, cx, 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#d8dee9';
  const tod = G.timeOfDay ?? 0.25;
  const part = tod < 0.08 ? 'Dawn' : tod < 0.35 ? 'Morning' : tod < 0.48 ? 'Midday' : tod < 0.58 ? 'Dusk' : tod < 0.92 ? 'Night' : 'Late night';
  ctx.fillText(part, cx, 46);
  // Day-cycle arc.
  ctx.fillStyle = G.daylight > 0.35 ? '#f6d365' : '#cdd7ff';
  ctx.beginPath();
  ctx.arc(cx + 96, 32, 6, 0, Math.PI * 2);
  ctx.fill();
  // Top-right score.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(view.w - 214, 12, 200, 62, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Wolves defeated  ${G.score.kills}`, view.w - 24, 30);
  ctx.fillText(`Built  ${G.score.built}    Gathered  ${G.score.gathered}`, view.w - 24, 48);
  ctx.fillText(`Score  ${G.score.total}`, view.w - 24, 66);
  // Bottom-left inventory.
  const inv = [
    ['Wood', p.wood, '#c89b62'],
    ['Stone', p.stone, '#aab4c0'],
    ['Berry', p.berry, '#e86a92'],
    ['Pelt', p.pelts, '#d8cfc0'],
  ];
  let ix = 14;
  ctx.textAlign = 'left';
  for (const [name, n, color] of inv) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(ix, view.h - 40, 74, 28, 7);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ix + 13, view.h - 26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${name} ${n}`, ix + 22, view.h - 22);
    ix += 82;
  }
  // Bottom-right crafting.
  const recipes = [
    ['1', 'Campfire', '5W 3S'],
    ['2', 'Spikes', '4W'],
    ['3', 'Torch', '2W 1B'],
    ['4', 'Shelter', '8W 4S'],
  ];
  let ry = view.h - 40 - recipes.length * 24;
  ctx.textAlign = 'right';
  for (const [key, name, cost] of recipes) {
    const afford = G.canCraft(key);
    ctx.fillStyle = afford ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.roundRect(view.w - 190, ry, 176, 20, 6);
    ctx.fill();
    ctx.fillStyle = afford ? '#f6d365' : '#9aa5b1';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`[${key}] ${name}`, view.w - 96, ry + 14);
    ctx.fillStyle = afford ? '#fff' : '#7d8794';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(cost, view.w - 22, ry + 14);
    ry += 24;
  }
  // Toasts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  let ty = 96;
  for (const t of G.toasts) {
    ctx.globalAlpha = clamp(t.life / 1.5, 0, 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, view.w / 2, ty);
    ty += 22;
  }
  ctx.globalAlpha = 1;
  // Hint line.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD move · Click / Space gather & fight · F eat berry · 1–4 craft · P pause', view.w / 2, view.h - 8);
}

function panel(ctx, view, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  const pw = 520;
  const ph = 120 + lines.length * 24;
  ctx.beginPath();
  ctx.roundRect(view.w / 2 - pw / 2, view.h / 2 - ph / 2, pw, ph, 14);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent || '#f6d365';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(title, view.w / 2, view.h / 2 - ph / 2 + 62);
  ctx.fillStyle = '#e8ecf1';
  ctx.font = '15px system-ui, sans-serif';
  lines.forEach((ln, i) => {
    ctx.fillText(ln, view.w / 2, view.h / 2 - ph / 2 + 100 + i * 24);
  });
}

function drawTitle(G) {
  const { ctx, view } = G;
  panel(ctx, view, 'EMBERVALE', [
    'Keep the last ember alive.',
    'Gather wood and stone by day. Build a campfire before dark.',
    'Wolves hunt at night — fire keeps them at bay.',
    '',
    'WASD move · Click / Space gather & fight · F eat · 1–4 craft',
    '',
    'Click to begin',
  ]);
}

function drawGameOver(G) {
  const { ctx, view } = G;
  panel(
    ctx,
    view,
    'THE EMBER FADES',
    [
      `You survived ${G.day - 1} night${G.day - 1 === 1 ? '' : 's'} in Embervale.`,
      `Wolves defeated: ${G.score.kills} · Built: ${G.score.built} · Gathered: ${G.score.gathered}`,
      `Final score: ${G.score.total}`,
      '',
      'Press R to try again',
    ],
    '#ff9aa2',
  );
}

function drawPaused(G) {
  const { ctx, view } = G;
  ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('Paused', view.w / 2, view.h / 2);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press P to resume', view.w / 2, view.h / 2 + 28);
}
