// Battle and campaign state: setup, speed-based initiative, round flow, waves, status ticks, outcome, scoring.
import { createRng } from './rng.js';
import { MISSIONS, tileAt, inBounds, TERRAIN } from './maps.js';
import { createRoster, makeUnit } from './units.js';
import { unitAt, dist } from './pathfind.js';
import { applyDamage, resolveAttack, resolveHeal } from './combat.js';
import { resolveAbility } from './abilities.js';

export function createCampaign(seed) {
  return { seed, roster: createRoster(), mission: 0, score: 0, results: [] };
}

/** A fresh battle for mission index mi using the campaign roster. */
export function createBattle(campaign, mi) {
  const m = MISSIONS[mi];
  const s = {
    mi, mission: m, map: m.rows, units: [], rng: createRng(campaign.seed * 31 + mi * 1013 + 7),
    round: 0, order: [], turn: 0, log: [], wavesDone: 0, over: null, banner: null,
    totalEnemies: m.enemies.length + m.waves.reduce((n, w) => n + w.units.length, 0),
  };
  campaign.roster.forEach((r, i) => { const [x, y] = m.heroes[i]; s.units.push(makeUnit(r.cls, 'p', x, y, r)); });
  for (const [c, x, y] of m.enemies) s.units.push(makeUnit(c, 'e', x, y, null, Math.max(1, mi)));
  startRound(s);
  log(s, `Mission ${mi + 1}: ${m.name}. ${objectiveText(s)}`);
  return s;
}

export const log = (s, text) => { s.log.push(text); if (s.log.length > 40) s.log.shift(); };
export const byId = (s, id) => s.units.find((u) => u.id === id);
export const current = (s) => byId(s, s.order[s.turn]);
export const alive = (s, team) => s.units.filter((u) => u.alive && u.team === team);
export const enemiesLeft = (s) => alive(s, 'e').length + pendingWaves(s).reduce((n, w) => n + w.units.length, 0);
export const pendingWaves = (s) => s.mission.waves.filter((w) => w.round > s.round);

export function objectiveText(s) {
  if (s.mission.goal === 'boss') return 'OBJECTIVE: Defeat the Cinder Warlord';
  return `OBJECTIVE: Defeat all ${s.totalEnemies} enemies`;
}

/** Initiative: fastest first; heroes win ties. */
export function initiative(units) {
  return units.filter((u) => u.alive).sort((a, b) => b.spd - a.spd || (a.team === 'p' ? -1 : 1) - (b.team === 'p' ? -1 : 1) || a.id - b.id);
}

/** Free passable tile nearest to x,y (for arriving reinforcements). */
function freeTileNear(s, x, y) {
  let best = null;
  for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 10; xx++) {
    if (tileAt(s.map, xx, yy).cost === Infinity || unitAt(s, xx, yy)) continue;
    const d = dist(x, y, xx, yy);
    if (!best || d < best[0]) best = [d, xx, yy];
  }
  return best && [best[1], best[2]];
}

export function startRound(s) {
  const ev = [];
  s.round++;
  for (const w of s.mission.waves) if (w.round === s.round) {
    const names = [];
    for (const [c, x, y] of w.units) {
      const p = inBounds(x, y) && !unitAt(s, x, y) ? [x, y] : freeTileNear(s, x, y);
      if (!p) continue;
      const u = makeUnit(c, 'e', p[0], p[1], null, Math.max(1, s.mi));
      s.units.push(u); names.push(u.name);
    }
    s.wavesDone++;
    s.banner = `REINFORCEMENTS! ${names.length} raiders arrive`;
    ev.push({ t: 'wave', text: `Reinforcements: ${names.join(', ')}` });
    log(s, `Round ${s.round}: enemy reinforcements arrive!`);
  }
  for (const u of s.units) u.acted = false;
  s.order = initiative(s.units).map((u) => u.id);
  s.turn = 0;
  ev.push({ t: 'round', round: s.round });
  return ev;
}

/** Step to the next living unit in the queue (starting a new round when it runs out). */
export function advance(s) {
  const ev = [];
  s.turn++;
  for (let guard = 0; guard < 200; guard++) {
    if (s.turn >= s.order.length) ev.push(...startRound(s));
    const u = current(s);
    if (u && u.alive) break;
    s.turn++;
  }
  return ev;
}

/** Start-of-turn upkeep for u: fort healing, poison/burn, cooldowns, stun. */
export function beginTurn(s, u) {
  const ev = [];
  u.moved = false;
  if (u.cd > 0) u.cd--;
  const t = tileAt(s.map, u.x, u.y);
  if (t.heal && u.hp < u.maxHp) {
    const amt = Math.min(t.heal, u.maxHp - u.hp); u.hp += amt;
    ev.push({ t: 'heal', d: u.id, amt, text: `${u.name} rests in the fort +${amt}` });
  }
  for (const [st, dmg] of [['poison', 2], ['burn', 3]]) if (u.status[st] && u.alive) {
    ev.push({ t: 'hit', d: u.id, dmg, dot: st, text: `${u.name} takes ${dmg} ${st} damage` });
    applyDamage(s, u, dmg, ev, null);
  }
  let skip = !u.alive;
  if (u.status.stun && u.alive) { skip = true; ev.push({ t: 'stunned', u: u.id, text: `${u.name} is stunned and loses the turn` }); }
  for (const k of Object.keys(u.status)) { u.status[k]--; if (u.status[k] <= 0) delete u.status[k]; }
  return { ev, skip };
}

export function moveUnit(s, u, x, y) { u.x = x; u.y = y; u.moved = true; }

/** Carry out an action {type: attack|heal|ability|wait, x, y}; returns the event list (each with log text). */
export function performAction(s, u, act) {
  let ev = [];
  const t = unitAt(s, act.x, act.y);
  if (act.type === 'attack' && t) ev = resolveAttack(s, u, t);
  else if (act.type === 'heal' && t) ev = resolveHeal(s, u, t);
  else if (act.type === 'ability') ev = resolveAbility(s, u, act.x, act.y);
  for (const e of ev) if (e.text) log(s, e.text);
  return ev;
}

export function endTurn(s, u) {
  u.acted = true;
  s.over = checkOutcome(s);
  return s.over;
}

export function checkOutcome(s) {
  if (!alive(s, 'p').length) return 'lose';
  if (s.mission.goal === 'boss') return s.units.some((u) => u.boss && !u.alive) ? 'win' : null;
  return enemiesLeft(s) === 0 ? 'win' : null;
}

/** Turn-order strip entries: the last few who acted (greyed), the current unit, then who acts next (into next round). */
export function upcoming(s, n = 12, maxActed = 2) {
  const out = [];
  s.order.forEach((id, i) => { const u = byId(s, id); if (u.alive) out.push({ u, acted: i < s.turn, now: i === s.turn }); });
  while (out.filter((q) => q.acted).length > maxActed) out.splice(out.findIndex((q) => q.acted), 1);
  const next = initiative(s.units);
  for (let i = 0; out.length < n && i < next.length; i++) out.push({ u: next[i % next.length], next: true, first: i === 0 });
  return out.slice(0, n);
}

/** Close a won battle: score it and carry hero level/XP back to the roster. */
export function finishBattle(campaign, s) {
  const heroes = s.units.filter((u) => u.team === 'p');
  const lost = heroes.filter((u) => !u.alive).length;
  const kills = s.units.filter((u) => u.team === 'e' && !u.alive).length;
  const score = Math.max(100, 500 + kills * 100 + (heroes.length - lost) * 120 - s.round * 20);
  for (const u of heroes) { u.rec.level = u.level; u.rec.xp = u.xp; }
  const res = { mission: s.mi, rounds: s.round, lost, kills, score };
  campaign.results[s.mi] = res;
  campaign.score = campaign.results.reduce((a, r) => a + (r ? r.score : 0), 0);
  return res;
}

export { TERRAIN };
