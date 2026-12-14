// Grid search: move ranges (terrain-cost Dijkstra), paths, attack ranges and area shapes.
import { W, H, inBounds, tileAt } from './maps.js';

export const key = (x, y) => y * W + x;
export const kx = (k) => k % W;
export const ky = (k) => Math.floor(k / W);
export const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) || null;

/** Move cost of a tile for unit u (Rogues slip through forest at cost 1). */
export function moveCost(state, u, x, y) {
  const t = tileAt(state.map, x, y);
  if (t.id === 'forest' && u.cls === 'rogue') return 1;
  return t.cost;
}

/**
 * Every tile u can reach this turn: { cost: Map<key,mp>, prev: Map<key,key>, stops: Set<key> }.
 * Allies can be passed through but not stopped on; enemies block.
 */
export function reachable(state, u, mov = u.mov) {
  const cost = new Map([[key(u.x, u.y), 0]]);
  const prev = new Map();
  const open = [[0, u.x, u.y]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = open.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const o = unitAt(state, nx, ny);
      if (o && o.team !== u.team) continue;
      const nc = c + moveCost(state, u, nx, ny);
      if (nc > mov) continue;
      const k = key(nx, ny);
      if (cost.has(k) && cost.get(k) <= nc) continue;
      cost.set(k, nc);
      prev.set(k, key(x, y));
      open.push([nc, nx, ny]);
    }
  }
  const stops = new Set();
  for (const k of cost.keys()) {
    const o = unitAt(state, kx(k), ky(k));
    if (!o || o === u) stops.add(k);
  }
  return { cost, prev, stops };
}

/** Tiles from u's start to x,y (inclusive of both ends) as [[x,y],...]. */
export function pathTo(reach, x, y) {
  const out = [];
  let k = key(x, y);
  if (!reach.cost.has(k)) return out;
  while (k !== undefined) {
    out.unshift([kx(k), ky(k)]);
    k = reach.prev.get(k);
  }
  return out;
}

/** Weapon reach of u if standing at x,y (hills extend ranged weapons). */
export function rangeAt(state, u, x, y) {
  const t = tileAt(state.map, x, y);
  const rmax = u.rmax + (u.rmax >= 2 && t.range ? t.range : 0);
  return [u.rmin, rmax];
}

/** Tiles within [rmin,rmax] manhattan distance of x,y. */
export function ring(x, y, rmin, rmax) {
  const out = [];
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const d = dist(x, y, xx, yy);
    if (d >= rmin && d <= rmax) out.push([xx, yy]);
  }
  return out;
}

/** Red danger zone: every tile u could strike after moving anywhere it can reach. */
export function threatTiles(state, u, reach) {
  const set = new Set();
  for (const k of reach.stops) {
    const [a, b] = rangeAt(state, u, kx(k), ky(k));
    for (const [x, y] of ring(kx(k), ky(k), a, b)) set.add(key(x, y));
  }
  for (const k of reach.stops) set.delete(k);
  return set;
}

/** Plus-shaped area (centre + 4 neighbours) or the 8 tiles around a centre. */
export function area(shape, x, y) {
  const pts = shape === 'around'
    ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
    : [[0, 0], ...DIRS];
  return pts.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => inBounds(a, b));
}
