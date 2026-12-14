// Terrain rules and the three hand-made mission maps (10 cols x 8 rows).
export const W = 10, H = 8;

// cost: move points (Infinity = impassable). def/evade help the unit standing there.
// hit: attacker standing here gains hit%; range: ranged attackers standing here gain reach.
export const TERRAIN = {
  '.': { id: 'grass', name: 'Grass', cost: 1, def: 0, evade: 0 },
  '=': { id: 'road', name: 'Road', cost: 1, def: 0, evade: 0 },
  f: { id: 'forest', name: 'Forest', cost: 2, def: 2, evade: 15 },
  h: { id: 'hill', name: 'Hill', cost: 2, def: 1, evade: 5, hit: 10, range: 1 },
  '~': { id: 'water', name: 'River', cost: Infinity, def: 0, evade: 0 },
  '#': { id: 'wall', name: 'Wall', cost: Infinity, def: 0, evade: 0 },
  F: { id: 'fort', name: 'Fort', cost: 1, def: 3, evade: 10, heal: 3 },
  b: { id: 'bridge', name: 'Bridge', cost: 1, def: 0, evade: -10 },
};

export function terrainText(t) {
  if (t.cost === Infinity) return `${t.name}: impassable`;
  const p = [`move ${t.cost}`];
  if (t.def) p.push(`+${t.def} DEF`);
  if (t.evade) p.push(`${t.evade > 0 ? '+' : ''}${t.evade}% evade`);
  if (t.hit) p.push(`+${t.hit}% hit, +${t.range} bow range`);
  if (t.heal) p.push(`heals ${t.heal}/turn`);
  return `${t.name}: ${p.join(', ')}`;
}

export const MISSIONS = [
  {
    name: 'Valley Road', goal: 'rout',
    brief: 'Ash-raiders block the valley road. Break them before the fire spreads.',
    rows: [
      'ff...h..=f',
      'f..f....=.',
      '..h..ff.=.',
      '...======.',
      '..h=..f..h',
      'F..=.h....',
      '...=..f.ff',
      'ff.=...h..',
    ],
    heroes: [[2, 3], [1, 4], [1, 2], [0, 3], [2, 6]],
    enemies: [['raider', 7, 1], ['raider', 8, 4], ['raider', 7, 6], ['raider', 9, 5], ['spearman', 7, 3], ['ashArcher', 9, 1]],
    waves: [],
  },
  {
    name: 'River Crossing', goal: 'rout',
    brief: 'Seize the bridges. Scouts warn of raider reinforcements on round 4.',
    rows: [
      'f..h~~.f.F',
      '....~~....',
      '====bb====',
      '.f..~~.h..',
      '...f~~f...',
      '.h..~~....',
      '....bb..f.',
      'ff..~~.hff',
    ],
    heroes: [[1, 2], [0, 3], [1, 4], [0, 5], [2, 6]],
    enemies: [['spearman', 6, 2], ['raider', 7, 1], ['raider', 6, 6], ['ashArcher', 7, 3], ['pyro', 8, 5]],
    waves: [{ round: 4, units: [['raider', 9, 1], ['raider', 9, 6], ['brute', 9, 4]] }],
  },
  {
    name: 'Ember Keep', goal: 'boss',
    brief: 'Storm the keep and defeat the Cinder Warlord. His guards will not yield.',
    rows: [
      '.f..h#F..#',
      '.....#....',
      '..f..#.F..',
      '=========.',
      '..h..#..#.',
      '.....#....',
      'f.f.......',
      'ff..h#..F#',
    ],
    heroes: [[1, 2], [0, 3], [1, 4], [0, 5], [2, 6]],
    enemies: [['warlord', 7, 2], ['spearman', 6, 3], ['pyro', 8, 1], ['ashArcher', 9, 5], ['brute', 7, 5], ['raider', 8, 6]],
    waves: [{ round: 3, units: [['raider', 9, 6], ['raider', 8, 7]] }],
  },
];

export const tileAt = (map, x, y) => TERRAIN[map[y][x]];
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
