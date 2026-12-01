// Embervale — crafting. Four structures, each with a cost and a job in camp.
// Campfires are the heart of the game: light, warmth, and a wolf-proof ring.
export const RECIPES = {
  campfire: {
    key: '1',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    desc: 'Light + warmth. Wolves will not cross its glow.',
  },
  spikes: {
    key: '2',
    name: 'Wooden Spikes',
    cost: { wood: 4 },
    desc: 'Wolves that touch them take damage.',
  },
  torch: {
    key: '3',
    name: 'Torch',
    cost: { wood: 2, berry: 1 },
    desc: 'Carried light for 60s. Keeps you warm at night.',
  },
  shelter: {
    key: '4',
    name: 'Shelter',
    cost: { wood: 8, stone: 4 },
    desc: 'Rest nearby to slowly heal.',
  },
};

export function canAfford(player, recipe) {
  for (const [res, n] of Object.entries(recipe.cost)) {
    if ((player[res] || 0) < n) return false;
  }
  return true;
}

export function pay(player, recipe) {
  for (const [res, n] of Object.entries(recipe.cost)) {
    player[res] -= n;
  }
}

export function makeStructure(type, x, y) {
  const base = { type, x, y, hp: type === 'spikes' ? 40 : 100 };
  if (type === 'campfire') return { ...base, lit: true, flicker: 0 };
  if (type === 'torch') return { ...base, lit: true, ttl: 60 };
  return base;
}

// Wolves impaled on spikes: damage over time while overlapping.
export function updateSpikes(G, dt) {
  for (const s of G.structures) {
    if (s.type !== 'spikes') continue;
    for (const w of G.wolves) {
      const dx = w.x - s.x;
      const dy = w.y - s.y;
      if (dx * dx + dy * dy < 46 * 46) {
        w.hp -= 26 * dt;
      }
    }
  }
}
