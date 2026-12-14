// Screenshot scenes behind ?shot=battle|forecast|boss|victory: real battle state staged mid-fight, then
// driven through the same controller calls a player's clicks make. No randomness or timing involved.
import { createBattle, initiative, startRound, finishBattle } from './state.js';

/** Place the named units (cls, team, x, y, hp); any unit not listed is treated as already fallen. */
function stage(s, list) {
  const used = new Set();
  for (const [cls, team, x, y, hp] of list) {
    const u = s.units.find((o) => o.cls === cls && o.team === team && !used.has(o));
    if (!u) continue;
    used.add(u);
    Object.assign(u, { x, y, hp: Math.min(hp ?? u.maxHp, u.maxHp) });
  }
  for (const u of s.units) if (!used.has(u)) { u.alive = false; u.hp = 0; }
}

/** Make `u` the acting unit of round r; everyone faster has already acted. */
function setTurn(s, u, r) {
  s.round = r;
  s.order = initiative(s.units).map((o) => o.id);
  s.turn = s.order.indexOf(u.id);
  s.units.forEach((o) => { o.acted = s.order.indexOf(o.id) < s.turn; });
}

const find = (s, cls, team = 'p') => s.units.find((u) => u.alive && u.cls === cls && u.team === team);
function levels(campaign, lv) { campaign.roster.forEach((r, i) => { r.level = lv[i]; r.xp = 20 + i * 15; }); }

export function stageShot(name, ctl, campaign) {
  if (name === 'forecast') {
    levels(campaign, [2, 2, 2, 1, 2]);
    const s = createBattle(campaign, 0);
    stage(s, [['knight', 'p', 4, 3, 24], ['archer', 'p', 4, 2, 17], ['mage', 'p', 3, 4, 12], ['cleric', 'p', 2, 3, 21], ['rogue', 'p', 7, 2, 15],
      ['raider', 'e', 6, 2, 19], ['raider', 'e', 5, 3, 11], ['raider', 'e', 8, 5, 19], ['spearman', 'e', 7, 3, 22], ['ashArcher', 'e', 9, 1, 13]]);
    const a = find(s, 'archer');
    setTurn(s, a, 2);
    s.log = ['Round 2 begins', 'Vex slips through the forest to the road', 'Bram hits Raider for 8', 'Raider counters Bram for 3', 'Ash Archer misses Vex (nimble dodge)'];
    ctl.state = s;
    ctl.moveMode(a); a.moved = true; ctl.ui.pre = [2, 2];
    const t = s.units.find((u) => u.alive && u.cls === 'raider' && u.x === 6 && u.y === 2);
    ctl.attackMode(a); ctl.goConfirm(a, t, 'attack');
    ctl.ui.cursor = { x: 6, y: 2 }; ctl.ui.inspect = a.id;
  } else if (name === 'boss') {
    levels(campaign, [4, 3, 4, 3, 3]);
    const s = createBattle(campaign, 2);
    s.round = 2; startRound(s);
    stage(s, [['knight', 'p', 4, 3, 13], ['archer', 'p', 4, 1, 22], ['mage', 'p', 5, 3, 16], ['cleric', 'p', 3, 2, 18], ['rogue', 'p', 6, 4, 9],
      ['warlord', 'e', 7, 2, 41], ['spearman', 'e', 6, 3, 14], ['raider', 'e', 8, 3, 15], ['pyro', 'e', 8, 1, 12], ['brute', 'e', 7, 5, 30], ['ashArcher', 'e', 9, 5, 10], ['raider', 'e', 9, 6], ['raider', 'e', 8, 7]]);
    find(s, 'rogue').status = { smoke: 1 };
    find(s, 'knight').status = { burn: 1, shield: 1 };
    find(s, 'spearman', 'e').status = { poison: 2 };
    const m = find(s, 'mage');
    setTurn(s, m, 3);
    s.log = ['Round 3: enemy reinforcements arrive!', 'Cinder Warlord uses Cinder Sweep!', 'Cinder Sweep hits Bram for 7', 'Tamsin heals Bram +8', 'Vex hits Spearman for 9 CRIT! (FLANK)'];
    ctl.state = s;
    ctl.moveMode(m); ctl.ui.pre = [m.x, m.y];
    ctl.abilityMode(m); ctl.previewAbility(m, 7, 3);
    ctl.ui.cursor = { x: 7, y: 3 }; ctl.ui.inspect = m.id;
  } else if (name === 'victory') {
    levels(campaign, [1, 1, 1, 1, 1]);
    const s = createBattle(campaign, 0);
    stage(s, [['knight', 'p', 6, 3, 19], ['archer', 'p', 5, 1, 14], ['mage', 'p', 4, 4, 18], ['cleric', 'p', 3, 3, 21], ['rogue', 'p', 8, 4, 6]]);
    s.round = 7; s.over = 'win';
    s.log = ['Round 7 begins', 'Wren hits Ash Archer for 8', 'Vex hits Raider for 12 CRIT! (FLANK)', 'Raider falls!', 'The valley road is clear'];
    const r = campaign.roster;
    const lv = [[0, 'atk', 'hp'], [1, 'crit', 'mov'], [4, 'spd', 'def']];
    for (const [i, a, b] of lv) { s.units[i].level = 2; r[i].pending.push([a, b]); }
    r[0].chosen = 'atk';
    ctl.state = s;
    const res = finishBattle(campaign, s);
    ctl.clearOverlays(); ctl.ui.mode = 'idle'; ctl.ui.active = null;
    ctl.ui.res = res;
    ctl.redraw();
    ctl.showVictory(s, campaign, res, ctl.on);
    return;
  } else {
    levels(campaign, [3, 2, 3, 2, 3]);
    const s = createBattle(campaign, 1);
    stage(s, [['knight', 'p', 2, 1, 27], ['archer', 'p', 3, 0, 15], ['mage', 'p', 2, 3, 18], ['cleric', 'p', 1, 2, 22], ['rogue', 'p', 3, 6, 14],
      ['spearman', 'e', 5, 2, 17], ['raider', 'e', 6, 1, 12], ['ashArcher', 'e', 7, 3, 16], ['pyro', 'e', 6, 5, 16]]);
    find(s, 'mage').status = { burn: 1 };
    find(s, 'raider', 'e').status = { poison: 2 };
    const k = find(s, 'knight');
    setTurn(s, k, 3);
    s.log = ['Round 3 begins', 'Wren hits Raider for 7 (high ground)', 'Raider misses Vex (forest cover)', 'Pyromancer uses Firebomb! Isolde burns', 'Tamsin heals Isolde +8'];
    ctl.state = s;
    ctl.moveMode(k);
    ctl.hoverTile(5, 2);
    ctl.ui.inspect = k.id;
  }
  ctl.redraw();
}
