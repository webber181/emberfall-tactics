// Combat math: damage forecast (armor, cover, flank, height, counter), strike resolution, healing, XP.
import { tileAt } from './maps.js';
import { dist, rangeAt, unitAt } from './pathfind.js';
import { grantXp } from './units.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BASE_HIT = 85;
export const SHIELD_DEF = 3, SMOKE_EVADE = 35;

/** Is there an ally of `a` on the far side of target tile (tx,ty) as seen from (ax,ay)? */
export function isFlank(state, a, ax, ay, tx, ty) {
  const dx = tx - ax, dy = ty - ay;
  const [sx, sy] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  const o = unitAt(state, tx + sx, ty + sy);
  return !!o && o !== a && o.team === a.team;
}

export const canReach = (state, a, ax, ay, tx, ty) => {
  const [r0, r1] = rangeAt(state, a, ax, ay);
  const d = dist(ax, ay, tx, ty);
  return d >= r0 && d <= r1;
};

/** Raw strike numbers for a hitting t, a standing at (ax,ay), t at (tx,ty). */
export function strikeNumbers(state, a, ax, ay, t, tx, ty, mult = 1) {
  const tt = tileAt(state.map, tx, ty), at = tileAt(state.map, ax, ay);
  const lines = [];
  const shield = t.status.shield ? SHIELD_DEF : 0;
  const armor = a.magic ? 0 : t.def + shield;
  const flank = isFlank(state, a, ax, ay, tx, ty);
  let atk = Math.round(a.atk * mult);
  if (a.magic) lines.push(`Magic ${atk} ATK ignores armor`);
  else lines.push(`ATK ${atk} - DEF ${t.def}${shield ? ` - Shield ${shield}` : ''}`);
  let dmg = atk - armor - tt.def;
  let hit = BASE_HIT, crit = a.crit;
  if (tt.def || tt.evade > 0) lines.push(`${tt.name} cover: +${tt.def} DEF, -${tt.evade}% hit`);
  if (tt.evade < 0) lines.push(`${tt.name}: exposed, +${-tt.evade}% hit`);
  hit -= tt.evade;
  if (at.hit && !tt.hit) { hit += at.hit; lines.push(`High ground: +${at.hit}% hit`); }
  if (flank) {
    dmg += 2; hit += 20; crit += 10;
    lines.push('FLANK! +2 dmg, +20% hit, +10% crit');
    if (a.flankBonus) { dmg += a.flankBonus; crit += 15; lines.push(`Backstab: +${a.flankBonus} dmg, +15% crit`); }
  }
  if (t.status.smoke) { hit -= SMOKE_EVADE; lines.push(`Smoke screen: -${SMOKE_EVADE}% hit`); }
  if (t.evade) { hit -= t.evade; lines.push(`Nimble ${t.cls}: -${t.evade}% hit`); }
  return { dmg: Math.max(1, dmg), hit: clamp(hit, 5, 100), crit: clamp(crit, 0, 100), flank, lines };
}

/** Full forecast of a attacking t from (ax,ay), including the counterattack if t can survive and reach back. */
export function forecast(state, a, t, ax = a.x, ay = a.y) {
  const f = strikeNumbers(state, a, ax, ay, t, t.x, t.y);
  f.counter = null;
  const survives = f.dmg < t.hp;
  if (!survives) f.lines.push('Lethal if it hits: no counter');
  else if (t.status.stun) f.lines.push(`${t.name} is stunned: no counter`);
  else if (canReach(state, t, t.x, t.y, ax, ay)) {
    const c = strikeNumbers(state, t, t.x, t.y, a, ax, ay);
    c.dmg += t.counterBonus;
    f.counter = c;
    f.lines.push(`Counter: ${c.dmg} dmg at ${c.hit}%${t.counterBonus ? ` (braced +${t.counterBonus})` : ''}`);
  } else f.lines.push('Out of their reach: no counter');
  return f;
}

/** Why a shot missed, for the floating text. */
function missReason(state, t) {
  const tt = tileAt(state.map, t.x, t.y);
  const opts = [[tt.evade, `${tt.name.toLowerCase()} cover`], [t.status.smoke ? SMOKE_EVADE : 0, 'smoke screen'], [t.evade, 'nimble dodge']];
  opts.sort((p, q) => q[0] - p[0]);
  return opts[0][0] > 0 ? opts[0][1] : 'glancing blow';
}

/** Lower HP; records a death event when it hits 0. */
export function applyDamage(state, u, dmg, events, src) {
  u.hp = Math.max(0, u.hp - dmg);
  if (u.hp === 0 && u.alive) {
    u.alive = false;
    if (src) src.kills++;
    events.push({ t: 'death', u: u.id, text: `${u.name} falls!` });
  }
}

export function giveXp(state, u, amt, events) {
  if (u.team !== 'p' || !u.alive) return;
  events.push({ t: 'xp', u: u.id, amt });
  if (grantXp(u, amt, state.rng)) events.push({ t: 'level', u: u.id, text: `${u.name} reached Level ${u.level}!` });
}

/** Roll one strike with precomputed numbers n; pushes hit/miss/death/xp events. Returns true on hit. */
export function strike(state, a, t, n, events, counter = false) {
  if (!state.rng.roll(n.hit)) {
    const why = missReason(state, t);
    events.push({ t: 'miss', a: a.id, d: t.id, reason: why, counter, text: `${a.name} misses ${t.name} (${why})` });
    giveXp(state, a, 3, events);
    return false;
  }
  const crit = state.rng.roll(n.crit);
  const dmg = crit ? Math.ceil(n.dmg * 1.5) : n.dmg;
  events.push({ t: 'hit', a: a.id, d: t.id, dmg, crit, flank: n.flank, counter,
    text: `${a.name} ${counter ? 'counters' : 'hits'} ${t.name} for ${dmg}${crit ? ' CRIT!' : ''}${n.flank ? ' (FLANK)' : ''}` });
  applyDamage(state, t, dmg, events, a);
  giveXp(state, a, t.alive ? 10 : 35, events);
  return true;
}

/** Attack t with a from a's current tile, then t counters if able. Returns the event list. */
export function resolveAttack(state, a, t) {
  const events = [];
  const f = forecast(state, a, t);
  strike(state, a, t, f, events);
  if (t.alive && a.alive && f.counter) strike(state, t, a, f.counter, events, true);
  return events;
}

export const canHeal = (state, a, t) => a.heal > 0 && t.team === a.team && t.alive && t !== a && t.hp < t.maxHp && dist(a.x, a.y, t.x, t.y) <= 2;

export function healAmount(a, t) { return Math.min(t.maxHp - t.hp, a.heal + Math.floor((a.level - 1) / 2)); }

export function resolveHeal(state, a, t) {
  const amt = healAmount(a, t);
  t.hp += amt;
  const events = [{ t: 'heal', a: a.id, d: t.id, amt, text: `${a.name} heals ${t.name} +${amt}` }];
  giveXp(state, a, 12, events);
  return events;
}
