// Enemy (and autoplay) decisions: score every reachable tile x every action by expected damage,
// kills, target priority, counter risk and next-turn danger; otherwise advance along terrain paths.
import { W, H, tileAt, inBounds } from './maps.js';
import { reachable, pathTo, key, kx, ky, dist } from './pathfind.js';
import { forecast, canReach, canHeal, healAmount } from './combat.js';
import { ABILITIES, abilityTargets, previewAbility } from './abilities.js';

/** Terrain-cost distance from every tile to the nearest foe (units ignored). */
function distanceField(s, u, foes) {
  const d = new Array(W * H).fill(Infinity);
  const open = [];
  for (const f of foes) { d[key(f.x, f.y)] = 0; open.push(key(f.x, f.y)); }
  while (open.length) {
    open.sort((a, b) => d[a] - d[b]);
    const k = open.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = kx(k) + dx, y = ky(k) + dy;
      if (!inBounds(x, y)) continue;
      const c = tileAt(s.map, x, y).cost;
      if (c === Infinity) continue;
      const nd = d[k] + c;
      if (nd < d[key(x, y)]) { d[key(x, y)] = nd; open.push(key(x, y)); }
    }
  }
  return d;
}

/** Rough expected damage u would take standing at x,y next turn. */
function dangerAt(s, u, foes, x, y) {
  const t = tileAt(s.map, x, y);
  let sum = 0;
  for (const f of foes) {
    if (f.status.stun) continue;
    if (dist(f.x, f.y, x, y) <= f.mov + f.rmax + 1) sum += Math.max(1, f.atk - (f.magic ? 0 : u.def + (u.status.shield ? 3 : 0)) - t.def) * 0.75;
  }
  return sum;
}

/** Choose u's move and action: { path, to:[x,y], act:{type, x, y} }. */
export function decide(s, u) {
  const foes = s.units.filter((o) => o.alive && o.team !== u.team);
  const reach = reachable(s, u);
  const field = distanceField(s, u, foes);
  const ox = u.x, oy = u.y;
  const guard = u.boss && field[key(ox, oy)] > 7;
  let best = { score: -Infinity, to: [ox, oy], act: { type: 'wait' } };
  const consider = (score, x, y, act) => {
    score += s.rng.next() * 0.3;
    if (score > best.score) best = { score, to: [x, y], act };
  };
  for (const k of reach.stops) {
    const x = kx(k), y = ky(k), t = tileAt(s.map, x, y);
    if (guard && (x !== ox || y !== oy)) continue;
    u.x = x; u.y = y;
    const danger = dangerAt(s, u, foes, x, y);
    const caution = u.hp < u.maxHp * 0.4 ? 0.6 : 0.3;
    let base = t.def * 1.5 + t.evade * 0.08 + (t.heal ? 2 : 0) - danger * caution;
    if (danger >= u.hp) base -= 12;
    for (const f of foes) {
      if (!canReach(s, u, x, y, f.x, f.y)) continue;
      const fc = forecast(s, u, f, x, y);
      const exp = (fc.hit / 100) * fc.dmg * (1 + fc.crit / 200);
      const kill = fc.dmg >= f.hp ? 28 * fc.hit / 100 : 0;
      const pri = (f.heal ? 6 : 0) + (1 - f.hp / f.maxHp) * 6 + (f.boss ? 4 : 0);
      const ctr = fc.counter ? (fc.counter.hit / 100) * fc.counter.dmg : 0;
      consider(10 + exp * 2 + kill + pri - ctr * 1.2 - (ctr >= u.hp ? 20 : 0) + base, x, y, { type: 'attack', x: f.x, y: f.y });
    }
    if (u.heal) for (const a of s.units) if (canHeal(s, u, a)) {
      const amt = healAmount(u, a);
      consider(8 + amt * (a.hp < a.maxHp * 0.5 ? 3 : 1.2) + base, x, y, { type: 'heal', x: a.x, y: a.y });
    }
    if (u.abil && u.cd === 0) for (const [tx, ty] of abilityTargets(s, u)) {
      const pv = previewAbility(s, u, tx, ty);
      let v = 0;
      for (const h of pv.hits) {
        if (h.dmg) v += h.dmg * 1.6 * (h.hit ? h.hit / 100 : 1) + (h.dmg >= h.unit.hp ? 22 : 0) + (h.status ? 3 : 0);
        if (h.heal) v += h.heal * 1.5;
        if (h.status && !h.dmg) v += foes.some((f) => dist(f.x, f.y, x, y) <= 5) ? 5 : 0;
      }
      if (pv.hits.length >= 2 || ABILITIES[u.abil].target === 'enemy') consider(6 + v + base, x, y, { type: 'ability', x: tx, y: ty });
    }
    const fd = field[k];
    consider((fd === Infinity ? -50 : -fd * 2.5) + base, x, y, { type: 'wait' });
  }
  u.x = ox; u.y = oy;
  return { ...best, path: pathTo(reach, best.to[0], best.to[1]) };
}
