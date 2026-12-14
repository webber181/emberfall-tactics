// Class abilities: targeting, area preview and resolution for heroes and raiders alike.
import { dist, ring, area, unitAt, rangeAt } from './pathfind.js';
import { tileAt, inBounds } from './maps.js';
import { applyDamage, giveXp, strike, strikeNumbers } from './combat.js';

// target: self (no pick), enemy (pick a foe in weapon range), tile (pick a centre within cast range).
export const ABILITIES = {
  shieldwall: { name: 'Shield Wall', target: 'self', cd: 3, text: '+3 DEF to self and adjacent allies for 2 turns.' },
  volley: { name: 'Volley', target: 'enemy', cd: 3, text: 'Arrow rain: hits the target and every enemy beside it (75% power, never misses).' },
  nova: { name: 'Ember Nova', target: 'tile', cast: 2, shape: 'plus', mult: 1, burn: true, cd: 3, text: 'Fire burst within 2 tiles: + shaped blast, ignores armor, burns.' },
  mendall: { name: 'Mend All', target: 'self', cd: 3, text: 'Heals all allies within 3 tiles for 5 and cures poison/burn.' },
  smoke: { name: 'Smoke', target: 'self', cd: 3, text: '+35% evade to self and adjacent allies for 2 turns.' },
  venom: { name: 'Venom Shot', target: 'enemy', cd: 3, text: 'Shot that poisons (2 dmg/turn, 3 turns).' },
  firebomb: { name: 'Firebomb', target: 'tile', cast: 2, shape: 'plus', mult: 0.8, burn: true, cd: 3, text: 'Hurls fire within 2 tiles: + shaped blast, burns.' },
  slam: { name: 'Stun Slam', target: 'enemy', cd: 3, text: 'Crushing blow that stuns (target skips its next turn).' },
  sweep: { name: 'Cinder Sweep', target: 'self', shape: 'around', mult: 0.9, burn: true, cd: 2, text: 'Sweeping blade hits ALL 8 tiles around and burns.' },
};

export const STATUS = {
  poison: { label: 'PSN', color: '#7bd64a', text: 'Poison: -2 HP per turn' },
  burn: { label: 'BRN', color: '#ff7a2a', text: 'Burn: -3 HP per turn' },
  stun: { label: 'STN', color: '#f2d84a', text: 'Stunned: skips next turn' },
  shield: { label: 'SHD', color: '#6fb6ff', text: 'Shield Wall: +3 DEF' },
  smoke: { label: 'SMK', color: '#b9b4c8', text: 'Smoke: +35% evade' },
};

const foesOf = (state, u) => state.units.filter((o) => o.alive && o.team !== u.team);
const alliesNear = (state, u, r) => state.units.filter((o) => o.alive && o.team === u.team && dist(o.x, o.y, u.x, u.y) <= r);

/** Tiles u may aim its ability at from where it stands. */
export function abilityTargets(state, u) {
  const ab = ABILITIES[u.abil];
  if (!ab || u.cd > 0) return [];
  if (ab.target === 'self') return [[u.x, u.y]];
  if (ab.target === 'tile') return ring(u.x, u.y, 1, ab.cast);
  const [r0, r1] = rangeAt(state, u, u.x, u.y);
  return foesOf(state, u).filter((o) => { const d = dist(u.x, u.y, o.x, o.y); return d >= r0 && d <= r1; }).map((o) => [o.x, o.y]);
}

/** Tiles the ability touches when aimed at x,y. */
export function abilityArea(state, u, x, y) {
  const ab = ABILITIES[u.abil];
  if (u.abil === 'shieldwall' || u.abil === 'smoke') return area('plus', u.x, u.y);
  if (u.abil === 'mendall') return ring(u.x, u.y, 0, 3);
  if (u.abil === 'volley') return area('plus', x, y);
  if (ab.shape === 'around') return area('around', u.x, u.y);
  if (ab.shape) return area(ab.shape, x, y);
  return [[x, y]];
}

/** Damage an area spell deals to o (never misses). */
function blastDmg(state, u, o, mult, magic) {
  const tt = tileAt(state.map, o.x, o.y);
  const armor = magic ? 0 : o.def + (o.status.shield ? 3 : 0);
  return Math.max(1, Math.round(u.atk * mult) - armor - tt.def);
}

/** What happens if u aims at x,y: [{unit, dmg?, heal?, status?}] plus summary lines. */
export function previewAbility(state, u, x, y) {
  const ab = ABILITIES[u.abil];
  const tiles = abilityArea(state, u, x, y).filter(([a, b]) => inBounds(a, b));
  const hits = [];
  const who = tiles.map(([a, b]) => unitAt(state, a, b)).filter(Boolean);
  if (u.abil === 'shieldwall' || u.abil === 'smoke') {
    for (const o of who) if (o.team === u.team) hits.push({ unit: o, status: u.abil === 'smoke' ? 'smoke' : 'shield' });
  } else if (u.abil === 'mendall') {
    for (const o of who) if (o.team === u.team) hits.push({ unit: o, heal: Math.min(5, o.maxHp - o.hp) });
  } else if (u.abil === 'volley') {
    for (const o of who) if (o.team !== u.team) hits.push({ unit: o, dmg: blastDmg(state, u, o, 0.75, false) });
  } else if (ab.target === 'enemy') {
    const o = unitAt(state, x, y);
    if (o) { const n = strikeNumbers(state, u, u.x, u.y, o, o.x, o.y); hits.push({ unit: o, dmg: n.dmg, hit: n.hit, status: u.abil === 'venom' ? 'poison' : 'stun' }); }
  } else {
    for (const o of who) if (o.team !== u.team) hits.push({ unit: o, dmg: blastDmg(state, u, o, ab.mult, u.magic), status: ab.burn ? 'burn' : null });
  }
  const lines = hits.map((h) => `${h.unit.name}: ${h.dmg ? `${h.dmg} dmg${h.hit ? ` (${h.hit}%)` : ''}` : ''}${h.heal !== undefined ? `+${h.heal} HP` : ''}${h.status ? ` +${STATUS[h.status].label}` : ''}`);
  return { hits, tiles, lines };
}

export function addStatus(u, s, turns, events) {
  u.status[s] = Math.max(u.status[s] || 0, turns);
  events.push({ t: 'status', u: u.id, s });
}

/** Use u's ability aimed at x,y. Returns events. */
export function resolveAbility(state, u, x, y) {
  const ab = ABILITIES[u.abil];
  const events = [{ t: 'ability', a: u.id, x, y, abil: u.abil, text: `${u.name} uses ${ab.name}!` }];
  const pv = previewAbility(state, u, x, y);
  u.cd = ab.cd;
  if (ab.target === 'enemy' && u.abil !== 'volley') {
    const o = pv.hits[0] && pv.hits[0].unit;
    if (o) {
      const n = strikeNumbers(state, u, u.x, u.y, o, o.x, o.y);
      if (strike(state, u, o, n, events) && o.alive) addStatus(o, u.abil === 'venom' ? 'poison' : 'stun', u.abil === 'venom' ? 3 : 1, events);
    }
    return events;
  }
  for (const h of pv.hits) {
    const o = h.unit;
    if (h.dmg) {
      events.push({ t: 'hit', a: u.id, d: o.id, dmg: h.dmg, crit: false, aoe: true, text: `${ab.name} hits ${o.name} for ${h.dmg}` });
      applyDamage(state, o, h.dmg, events, u);
      giveXp(state, u, o.alive ? 8 : 30, events);
    }
    if (h.heal !== undefined) {
      o.hp += h.heal; delete o.status.poison; delete o.status.burn;
      events.push({ t: 'heal', a: u.id, d: o.id, amt: h.heal, text: `${o.name} +${h.heal} HP` });
    }
    if (h.status && o.alive) addStatus(o, h.status, h.status === 'burn' ? 2 : 2, events);
  }
  giveXp(state, u, 10, events);
  return events;
}

/** Ally list used by the AI to judge support abilities. */
export { alliesNear };
