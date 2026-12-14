// Unit data: the five mercenary classes, the six ash-raider kinds, unit creation, XP and level boons.
export const CLASSES = {
  knight: { name: 'Knight', role: 'Vanguard', hp: 30, atk: 10, def: 6, spd: 4, mov: 4, rmin: 1, rmax: 1, crit: 5, abil: 'shieldwall' },
  archer: { name: 'Archer', role: 'Marksman', hp: 20, atk: 9, def: 2, spd: 6, mov: 5, rmin: 2, rmax: 3, crit: 10, abil: 'volley' },
  mage: { name: 'Mage', role: 'Ember Caster', hp: 18, atk: 7, def: 1, spd: 5, mov: 4, rmin: 1, rmax: 2, crit: 5, magic: true, abil: 'nova' },
  cleric: { name: 'Cleric', role: 'Healer', hp: 21, atk: 5, def: 3, spd: 5, mov: 4, rmin: 1, rmax: 1, crit: 0, heal: 8, abil: 'mendall' },
  rogue: { name: 'Rogue', role: 'Skirmisher', hp: 19, atk: 8, def: 2, spd: 8, mov: 6, rmin: 1, rmax: 1, crit: 25, evade: 10, flankBonus: 3, abil: 'smoke' },
  raider: { name: 'Raider', role: 'Ash-Raider', hp: 19, atk: 9, def: 2, spd: 6, mov: 5, rmin: 1, rmax: 1, crit: 5 },
  spearman: { name: 'Spearman', role: 'Braced Guard', hp: 22, atk: 8, def: 4, spd: 4, mov: 4, rmin: 1, rmax: 1, crit: 5, counterBonus: 3 },
  ashArcher: { name: 'Ash Archer', role: 'Venom Bow', hp: 16, atk: 8, def: 1, spd: 5, mov: 4, rmin: 2, rmax: 3, crit: 10, abil: 'venom' },
  pyro: { name: 'Pyromancer', role: 'Fire Caster', hp: 16, atk: 6, def: 1, spd: 5, mov: 4, rmin: 1, rmax: 2, crit: 5, magic: true, abil: 'firebomb' },
  brute: { name: 'Brute', role: 'Heavy', hp: 34, atk: 11, def: 3, spd: 2, mov: 3, rmin: 1, rmax: 1, crit: 5, abil: 'slam' },
  warlord: { name: 'Cinder Warlord', role: 'BOSS', hp: 58, atk: 12, def: 5, spd: 5, mov: 3, rmin: 1, rmax: 1, crit: 10, abil: 'sweep', boss: true },
};

export const HEROES = [
  { cls: 'knight', name: 'Bram' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage', name: 'Isolde' },
  { cls: 'cleric', name: 'Tamsin' },
  { cls: 'rogue', name: 'Vex' },
];

export const BOONS = {
  hp: { label: '+5 Max HP', apply: (r) => { r.bonus.hp += 5; } },
  atk: { label: '+2 Attack', apply: (r) => { r.bonus.atk += 2; } },
  def: { label: '+2 Defense', apply: (r) => { r.bonus.def += 2; } },
  spd: { label: '+2 Speed', apply: (r) => { r.bonus.spd += 2; } },
  mov: { label: '+1 Move', apply: (r) => { r.bonus.mov += 1; } },
  crit: { label: '+10% Crit', apply: (r) => { r.bonus.crit += 10; } },
};

export const XP_PER_LEVEL = 100;

/** A fresh campaign roster record per hero (kept between missions). */
export function createRoster() {
  return HEROES.map((h) => ({ ...h, level: 1, xp: 0, bonus: { hp: 0, atk: 0, def: 0, spd: 0, mov: 0, crit: 0 }, pending: [] }));
}

let nextId = 1;
/** Build a battle unit of `cls` for `team` ('p' or 'e') at x,y; `rec` is a roster record, `lvl` an enemy level. */
export function makeUnit(cls, team, x, y, rec = null, lvl = 1) {
  const c = CLASSES[cls];
  const b = rec ? rec.bonus : { hp: (lvl - 1) * 3, atk: lvl - 1, def: Math.floor((lvl - 1) / 2), spd: 0, mov: 0, crit: 0 };
  const lv = rec ? rec.level : lvl;
  const auto = rec ? lv - 1 : 0; // every hero level also grants +2 HP / +1 ATK
  const hp = c.hp + b.hp + auto * 2;
  return {
    id: nextId++, cls, team, x, y, name: rec ? rec.name : c.name, rec,
    level: lv, xp: rec ? rec.xp : 0,
    maxHp: hp, hp, atk: c.atk + b.atk + auto, def: c.def + b.def, spd: c.spd + b.spd, mov: c.mov + b.mov,
    rmin: c.rmin, rmax: c.rmax, crit: c.crit + b.crit, evade: c.evade || 0,
    magic: !!c.magic, heal: c.heal || 0, abil: c.abil || null, boss: !!c.boss,
    counterBonus: c.counterBonus || 0, flankBonus: c.flankBonus || 0,
    cd: 0, status: {}, acted: false, moved: false, alive: true, kills: 0,
  };
}

/** Grant XP; returns true when the unit levels up (stats rise now, boon choice later). */
export function grantXp(u, amt, rng) {
  if (u.team !== 'p' || !u.alive) return false;
  u.xp += amt;
  if (u.xp < XP_PER_LEVEL) return false;
  u.xp -= XP_PER_LEVEL;
  u.level += 1;
  u.maxHp += 2; u.hp += 2; u.atk += 1;
  if (u.rec) {
    const keys = Object.keys(BOONS);
    const a = keys[rng.int(keys.length)];
    let b = keys[rng.int(keys.length)];
    if (b === a) b = keys[(keys.indexOf(a) + 1 + rng.int(keys.length - 1)) % keys.length];
    u.rec.pending.push([a, b]);
  }
  return true;
}
