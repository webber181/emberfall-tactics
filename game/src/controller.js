// Turn controller: the player's select -> move -> act -> confirm flow, enemy turn playback, and event animation.
import { MISSIONS } from './maps.js';
import { BOONS, CLASSES, createRoster } from './units.js';
import { reachable, pathTo, threatTiles, ring, key, kx, ky, unitAt, dist, rangeAt } from './pathfind.js';
import { forecast, canReach, canHeal, healAmount } from './combat.js';
import { ABILITIES, abilityTargets, abilityArea, previewAbility } from './abilities.js';
import { decide } from './ai.js';
import { createBattle, current, byId, beginTurn, advance, moveUnit, performAction, endTurn, checkOutcome, finishBattle, log } from './state.js';
import * as hud from './hud.js';
import { sfx } from './audio.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keys = (tiles) => new Set(tiles.map(([x, y]) => key(x, y)));
const foes = (s, u) => s.units.filter((o) => o.alive && o.team !== u.team);

export function createController(view, campaign) {
  let s = null;
  const ui = { mode: 'idle', active: null, cursor: { x: 0, y: 0 }, inspect: null, hint: '', fc: null, pre: null, back: null, target: null };
  const on = { key: (a, v) => key_(a, v) };
  hud.drawLegend();

  function clearOverlays() {
    Object.assign(ui, { mv: null, atk: null, heal: null, cast: null, aoe: null, targets: null, path: null, pathCost: 0, fc: null, reach: null, target: null });
  }

  function redraw() {
    if (!s) return;
    view.draw(s, ui);
    hud.drawTurnOrder(s); hud.drawObjective(s); hud.drawLog(s);
    const ins = ui.inspect && byId(s, ui.inspect);
    hud.drawCard(ins && ins.alive ? ins : current(s), s);
    hud.drawForecast(ui, s, on);
    if (ui.mode === 'confirm' && ui.target) {
      const anchor = { x: ui.target.x, y: ui.target.y };
      hud.drawActions(anchor, [{ a: 'confirm', label: 'Confirm (Enter)', cls: 'go' }, { a: 'cancel', label: 'Cancel (Esc)' }], on, true);
    } else hud.drawActions(ui.mode === 'action' ? cur() : null, ui.mode === 'action' ? menuItems(cur()) : null, on);
    const b = document.getElementById('bUndo');
    if (b) b.disabled = !(cur() && cur().moved && cur().team === 'p' && ['action', 'attack', 'heal', 'ability', 'confirm'].includes(ui.mode));
  }
  const cur = () => (s ? current(s) : null);

  // ---------- player modes ----------
  function moveMode(u) {
    clearOverlays();
    ui.mode = 'move'; ui.active = u.id; ui.inspect = null;
    ui.reach = reachable(s, u);
    ui.mv = new Set(ui.reach.stops);
    ui.atk = threatTiles(s, u, ui.reach);
    ui.targets = new Set(foes(s, u).filter((f) => ui.atk.has(key(f.x, f.y)) || canReach(s, u, u.x, u.y, f.x, f.y)).map((f) => key(f.x, f.y)));
    ui.hint = `<b>${u.name} the ${CLASSES[u.cls].name}</b>: click a <b style="color:#7ab8ff">blue tile</b> to move, a <b style="color:#ff8a7a">red foe</b> to move + attack, or the unit itself to act in place.`;
  }

  function attackables(u) { return foes(s, u).filter((f) => canReach(s, u, u.x, u.y, f.x, f.y)); }
  function healables(u) { return u.heal ? s.units.filter((a) => canHeal(s, u, a)) : []; }

  function menuItems(u) {
    const ab = u.abil && ABILITIES[u.abil];
    const items = [{ a: 'attack', label: 'Attack', disabled: !attackables(u).length }];
    if (u.heal) items.push({ a: 'heal', label: 'Heal ally', disabled: !healables(u).length });
    if (ab) items.push({ a: 'ability', label: `${ab.name}${u.cd ? ` (${u.cd})` : ''}`, disabled: !abilityTargets(s, u).length });
    items.push({ a: 'wait', label: 'Wait (Space)' });
    if (u.moved) items.push({ a: 'undo', label: 'Undo Move (Esc)' });
    return items;
  }

  function actionMode(u) {
    clearOverlays();
    ui.mode = 'action';
    ui.atk = keys(ring(u.x, u.y, ...rangeOf(u)));
    ui.targets = keys(attackables(u).map((f) => [f.x, f.y]));
    ui.hint = 'Choose an action: Attack, Ability, Wait' + (u.moved ? ', or Undo the move.' : '.');
  }
  const rangeOf = (u) => rangeAt(s, u, u.x, u.y);

  function attackMode(u) {
    clearOverlays();
    ui.mode = 'attack';
    ui.atk = keys(ring(u.x, u.y, ...rangeOf(u)));
    ui.targets = keys(attackables(u).map((f) => [f.x, f.y]));
    ui.hint = 'Click a foe in <b style="color:#ff8a7a">red range</b> to see the forecast. Esc to go back.';
    const f = attackables(u)[0];
    if (f) previewAttack(u, f);
  }
  function healMode(u) {
    clearOverlays();
    ui.mode = 'heal';
    ui.heal = keys(ring(u.x, u.y, 1, 2));
    ui.targets = keys(healables(u).map((a) => [a.x, a.y]));
    ui.hint = 'Click a wounded ally in <b style="color:#8cff9c">green range</b>.';
  }
  function abilityMode(u) {
    clearOverlays();
    const ab = ABILITIES[u.abil];
    ui.mode = 'ability';
    if (ab.target === 'self') return confirmAbility(u, u.x, u.y);
    const tg = abilityTargets(s, u);
    ui.cast = keys(ab.target === 'tile' ? tg : ring(u.x, u.y, ...rangeOf(u)));
    if (ab.target === 'enemy') ui.atk = new Set(ui.cast);
    ui.targets = ab.target === 'enemy' ? keys(tg) : null;
    ui.hint = `<b>${ab.name}</b>: ${ab.text} Pick a target.`;
  }

  function previewAttack(u, t, from = [u.x, u.y]) {
    const f = forecast(s, u, t, from[0], from[1]);
    ui.fc = { kind: 'attack', a: u, t, f };
  }
  function previewAbility_(u, x, y) {
    const pv = previewAbility(s, u, x, y);
    ui.aoe = keys(abilityArea(s, u, x, y));
    ui.fc = { kind: 'ability', a: u, pv };
  }
  function confirmAbility(u, x, y) {
    previewAbility_(u, x, y);
    ui.back = 'ability-pick'; ui.target = { x, y, type: 'ability' };
    ui.mode = 'confirm';
  }

  // ---------- input ----------
  function hoverTile(x, y) {
    if (!s) return;
    ui.cursor = { x, y };
    const u = cur(), o = unitAt(s, x, y);
    ui.inspect = o ? o.id : null;
    if (!u || u.team !== 'p') { redraw(); return; }
    const k = key(x, y);
    if (ui.mode === 'move') {
      ui.fc = null; ui.path = null;
      if (ui.mv.has(k)) { ui.path = pathTo(ui.reach, x, y); ui.pathCost = ui.reach.cost.get(k); }
      else if (o && o.team !== u.team) {
        const spot = attackSpot(u, o);
        if (spot) { ui.path = pathTo(ui.reach, spot[0], spot[1]); ui.pathCost = ui.reach.cost.get(key(...spot)); previewAttack(u, o, spot); }
      }
    } else if (ui.mode === 'attack' && o && ui.targets.has(k)) previewAttack(u, o);
    else if (ui.mode === 'heal' && o && ui.targets.has(k)) ui.fc = { kind: 'heal', a: u, t: o, amt: healAmount(u, o) };
    else if (ui.mode === 'ability' && ui.cast && ui.cast.has(k)) {
      if (ABILITIES[u.abil].target === 'tile' || (ui.targets && ui.targets.has(k))) previewAbility_(u, x, y);
    }
    redraw();
  }

  /** Best reachable tile to strike o from (cheapest; current tile first). */
  function attackSpot(u, o) {
    let best = null;
    for (const k of ui.reach.stops) {
      const x = kx(k), y = ky(k);
      if (!canReach(s, u, x, y, o.x, o.y)) continue;
      const c = ui.reach.cost.get(k) - (s.map[y][x] === 'f' || s.map[y][x] === 'F' ? 0.5 : 0);
      if (!best || c < best[0]) best = [c, x, y];
    }
    return best && [best[1], best[2]];
  }

  async function clickTile(x, y) {
    if (!s) return;
    const u = cur();
    if (!u || u.team !== 'p' || ui.mode === 'busy' || ui.mode === 'enemy') { hoverTile(x, y); return; }
    const k = key(x, y), o = unitAt(s, x, y);
    sfx('select');
    if (ui.mode === 'move') {
      if (o === u) { ui.pre = [u.x, u.y]; actionMode(u); return redraw(); }
      if (ui.mv.has(k)) { await doMove(u, pathTo(ui.reach, x, y)); actionMode(u); return redraw(); }
      if (o && o.team !== u.team) {
        const spot = attackSpot(u, o);
        if (spot) { await doMove(u, pathTo(ui.reach, spot[0], spot[1])); clearOverlays(); ui.atk = keys(ring(u.x, u.y, ...rangeOf(u))); return goConfirm(u, o, 'attack'); }
      }
      return hoverTile(x, y);
    }
    if (ui.mode === 'attack' && o && ui.targets.has(k)) return goConfirm(u, o, 'attack');
    if (ui.mode === 'heal' && o && ui.targets.has(k)) return goConfirm(u, o, 'heal');
    if (ui.mode === 'ability' && ui.cast && ui.cast.has(k)) {
      const ab = ABILITIES[u.abil];
      if (ab.target === 'tile' || (ui.targets && ui.targets.has(k))) { confirmAbility(u, x, y); return redraw(); }
    }
    if (ui.mode === 'confirm' && ui.target && ui.target.x === x && ui.target.y === y) return execute();
    if (ui.mode === 'action' && o === u) return redraw();
    hoverTile(x, y);
  }

  function goConfirm(u, o, type) {
    ui.back = type; ui.target = { x: o.x, y: o.y, type };
    ui.targets = new Set([key(o.x, o.y)]);
    if (type === 'attack') previewAttack(u, o); else ui.fc = { kind: 'heal', a: u, t: o, amt: healAmount(u, o) };
    ui.mode = 'confirm';
    redraw();
  }

  async function doMove(u, path) {
    ui.pre = [u.x, u.y];
    ui.mode = 'busy'; ui.path = path; ui.mv = null; ui.atk = null; ui.targets = null; ui.fc = null;
    for (let i = 1; i < path.length; i++) {
      moveUnit(s, u, path[i][0], path[i][1]);
      view.draw(s, ui); view.hop(u); sfx('step');
      await wait(135);
    }
    ui.path = null;
    if (path.length > 1) u.moved = true;
  }

  async function execute() {
    const u = cur(), t = ui.target;
    if (!t) return;
    const act = { type: t.type, x: t.x, y: t.y };
    clearOverlays(); ui.mode = 'busy'; redraw();
    const ev = performAction(s, u, act);
    await play(ev, u);
    await finishTurn(u);
  }

  function cancel() {
    const u = cur();
    if (!u || u.team !== 'p') return;
    if (ui.mode === 'confirm') {
      if (ui.back === 'attack') attackMode(u); else if (ui.back === 'heal') healMode(u); else if (ui.back === 'ability-pick') { if (ABILITIES[u.abil].target === 'self') actionMode(u); else abilityMode(u); }
    } else if (['attack', 'heal', 'ability'].includes(ui.mode)) actionMode(u);
    else if (ui.mode === 'action') undo(u);
    redraw();
  }
  function undo(u) {
    if (!u.moved || !ui.pre) { moveMode(u); return redraw(); }
    u.x = ui.pre[0]; u.y = ui.pre[1]; u.moved = false;
    log(s, `${u.name} returns to the start tile`);
    moveMode(u); redraw();
  }

  // ---------- turn flow ----------
  async function startTurn() {
    if (!s || s.over) return;
    const u = cur();
    ui.active = u.id; ui.inspect = null; clearOverlays();
    const { ev, skip } = beginTurn(s, u);
    for (const e of ev) if (e.text) log(s, e.text);
    if (ev.length) { ui.mode = 'busy'; redraw(); await play(ev, null); }
    if (skip) return finishTurn(u);
    ui.cursor = { x: u.x, y: u.y };
    if (u.team === 'p') { sfx('turn'); moveMode(u); hud.showBanner(null); redraw(); flashBanner(`YOUR TURN — ${u.name} the ${CLASSES[u.cls].name}`, 'p'); }
    else await enemyTurn(u);
  }

  let bannerTimer = 0;
  function flashBanner(text, cls, ms = 900) {
    hud.showBanner(text, cls);
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => hud.showBanner(null), ms);
  }

  async function enemyTurn(u) {
    ui.mode = 'enemy';
    ui.hint = `<b style="color:#ff8a7a">${u.boss ? 'Cinder Warlord' : u.name}</b> is acting...`;
    sfx('enemy');
    hud.showBanner(`ENEMY TURN — ${u.boss ? 'Cinder Warlord' : u.name}`, 'e');
    const d = decide(s, u);
    const reach = reachable(s, u);
    ui.mv = new Set(reach.stops); ui.path = d.path; ui.pathCost = reach.cost.get(key(...d.to));
    redraw();
    await wait(650);
    hud.showBanner(null);
    ui.mv = null;
    await doMove(u, d.path);
    ui.mode = 'enemy';
    const t = unitAt(s, d.act.x, d.act.y);
    if (d.act.type === 'attack' && t) { previewAttack(u, t); ui.targets = new Set([key(t.x, t.y)]); redraw(); await wait(700); }
    if (d.act.type === 'ability') { previewAbility_(u, d.act.x, d.act.y); redraw(); await wait(700); }
    clearOverlays(); redraw();
    const ev = performAction(s, u, d.act);
    await play(ev, u);
    await finishTurn(u);
  }

  async function finishTurn(u) {
    clearOverlays();
    if (endTurn(s, u)) return finish();
    const ev = advance(s);
    if (ev.some((e) => e.t === 'wave')) { redraw(); sfx('enemy'); flashBanner(s.banner, 'w', 1500); await wait(1200); }
    else if (ev.some((e) => e.t === 'round')) { s.banner = null; redraw(); flashBanner(`ROUND ${s.round}`, 'w', 700); await wait(500); }
    if ((s.over = checkOutcome(s))) return finish();
    startTurn();
  }

  function finish() {
    clearOverlays(); ui.mode = 'idle'; redraw();
    hud.showBanner(null);
    if (s.over === 'win') {
      const res = finishBattle(campaign, s);
      ui.res = res;
      sfx('victory');
      setTimeout(() => showVictory(s, campaign, res, on), 700);
    } else { sfx('defeat'); setTimeout(() => showDefeat(s, on), 700); }
  }

  // ---------- event animation ----------
  async function play(events, actor) {
    for (const e of events) {
      const a = e.a && byId(s, e.a), d = e.d && byId(s, e.d) || (e.u && byId(s, e.u));
      if (e.t === 'ability') {
        const ab = e.abil;
        sfx(ab === 'shieldwall' ? 'shield' : ab === 'mendall' ? 'heal' : ab === 'smoke' ? 'miss' : ab === 'volley' || ab === 'venom' ? 'bow' : ab === 'slam' || ab === 'sweep' ? 'slash' : 'fire');
        flashBanner(`${a.boss ? 'CINDER WARLORD' : a.name.toUpperCase()}: ${ABILITIES[ab].name.toUpperCase()}!`, a.team === 'p' ? 'p' : 'e', 900);
        if (['nova', 'firebomb', 'sweep'].includes(ab)) for (const [x, y] of abilityArea(s, a, e.x, e.y)) view.burst(x, y);
        if (ab === 'volley') for (const [x, y] of abilityArea(s, a, e.x, e.y)) view.arrow(a.x, a.y, x, y);
        if (ab === 'shieldwall' || ab === 'smoke') view.pop(a.x, a.y, ABILITIES[ab].name, 'small');
        await wait(420);
      } else if (e.t === 'hit' || e.t === 'miss') {
        if (a && !e.aoe) {
          const far = dist(a.x, a.y, d.x, d.y) > 1;
          if (a.magic) { view.burst(d.x, d.y); sfx('fire'); }
          else if (far) { view.arrow(a.x, a.y, d.x, d.y); sfx('bow'); }
          else { view.lunge(a, d.x, d.y); sfx('slash'); }
          await wait(far ? 230 : 140);
          if (e.t === 'hit' && !a.magic) view.slash(d.x, d.y, a.team === 'p' ? '#cfe4ff' : '#ffb0a0');
        }
        if (e.t === 'hit') {
          view.flash(d); sfx('hit');
          view.pop(d.x, d.y, `${e.crit ? 'CRIT ' : ''}-${e.dmg}${e.flank ? ' FLANK!' : ''}`, e.crit ? 'crit' : '');
          if (e.dot) view.pop(d.x, d.y - 0.3, e.dot.toUpperCase(), 'small');
          if (e.crit || e.dmg >= 10) view.shake();
        } else { sfx('miss'); view.pop(d.x, d.y, `MISS — ${e.reason}`, 'miss'); }
        redraw();
        await wait(e.counter ? 520 : 460);
      } else if (e.t === 'death') { sfx('death'); redraw(); await wait(560); }
      else if (e.t === 'heal') { sfx('heal'); view.sparkle(d.x, d.y); view.pop(d.x, d.y, `+${e.amt}`, 'heal'); redraw(); await wait(380); }
      else if (e.t === 'level') { sfx('level'); view.pop(d.x, d.y - 0.4, 'LEVEL UP!', 'crit'); view.sparkle(d.x, d.y); redraw(); await wait(600); }
      else if (e.t === 'status') { view.pop(d.x, d.y - 0.3, e.s.toUpperCase(), 'small'); redraw(); await wait(160); }
      else if (e.t === 'stunned') { view.pop(d.x, d.y, 'STUNNED', 'small'); await wait(500); }
    }
    redraw();
  }

  // ---------- missions & screens ----------
  function startMission(mi) {
    campaign.mission = mi;
    s = createBattle(campaign, mi);
    hud.drawLegend();
    clearOverlays(); ui.mode = 'idle'; ui.active = cur().id;
    redraw();
    hud.showBriefing(s, on);
    ui.screen = 'brief';
  }

  function applyBoons() {
    for (const r of campaign.roster) {
      while (r.pending.length) { const [a] = r.pending.shift(); BOONS[r.chosen || a].apply(r); r.chosen = null; }
    }
  }

  function key_(a, v) {
    const u = cur();
    if (ui.screen) {
      if (a === 'start' || (a === 'enter' && ui.screen === 'title')) { campaign.roster = createRoster(); campaign.results = []; return go(0); }
      if (a === 'mission') return go(Number(v));
      if (a === 'begin' || (a === 'enter' && ui.screen === 'brief')) { hud.hideScreen(); ui.screen = null; return startTurn(); }
      if (a === 'boon') { const [i, b] = v.split(':'); campaign.roster[i].chosen = b; return showVictory(s, campaign, ui.res, on); }
      if (a === 'next' || (a === 'enter' && ui.screen === 'victory' && s.mi < MISSIONS.length - 1)) { applyBoons(); return go(s.mi + 1); }
      if (a === 'retry' || (a === 'enter' && ui.screen === 'defeat')) return go(s.mi);
      if (a === 'title') return title();
      if (a === 'resume' || (a === 'esc' && ui.screen === 'pause')) { hud.hideScreen(); ui.screen = null; ui.mode = ui.pausedMode; return redraw(); }
      return;
    }
    if (a === 'menu') { ui.screen = 'pause'; ui.pausedMode = ui.mode; return hud.showPause(on); }
    if (!s || !u) return;
    const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    if (dirs[a]) { const c = ui.cursor; sfx('cursor'); return hoverTile(Math.max(0, Math.min(9, c.x + dirs[a][0])), Math.max(0, Math.min(7, c.y + dirs[a][1]))); }
    if (a === 'tab') {
      const list = s.units.filter((o) => o.alive);
      const i = list.findIndex((o) => o.id === ui.inspect);
      const n = list[(i + 1) % list.length];
      return hoverTile(n.x, n.y);
    }
    if (u.team !== 'p' || ui.mode === 'busy' || ui.mode === 'enemy') return;
    if (a === 'enter') return ui.mode === 'confirm' ? execute() : clickTile(ui.cursor.x, ui.cursor.y);
    if (a === 'confirm') return execute();
    if (a === 'esc' || a === 'cancel') return cancel();
    if (a === 'wait' || a === 'space' || a === 'end') { clearOverlays(); ui.mode = 'busy'; log(s, `${u.name} waits`); return finishTurn(u); }
    if (a === 'undo') return undo(u);
    if (ui.mode !== 'action' && ui.mode !== 'move') return;
    if (ui.mode === 'move') ui.pre = [u.x, u.y];
    if (a === 'attack' && attackables(u).length) attackMode(u);
    else if (a === 'heal' && healables(u).length) healMode(u);
    else if (a === 'ability' && abilityTargets(s, u).length) abilityMode(u);
    redraw();
  }

  function go(mi) { hud.hideScreen(); ui.screen = null; startMission(mi); ui.screen = 'brief'; }
  function title() {
    s = createBattle(campaign, 0); ui.mode = 'idle'; clearOverlays(); hud.drawLegend(); redraw();
    ui.screen = 'title'; hud.showTitle(campaign.seed, on);
  }

  // Victory/defeat screens also record which screen is up (for Enter).
  const showVictory = (...a) => { ui.screen = 'victory'; hud.showVictory(...a); };
  const showDefeat = (...a) => { ui.screen = 'defeat'; hud.showDefeat(...a); };

  return {
    ui, on, key: key_, clickTile, hoverTile, title, redraw, flashBanner,
    get state() { return s; }, set state(v) { s = v; },
    moveMode, actionMode, attackMode, abilityMode, previewAttack, previewAbility: previewAbility_, confirmAbility, goConfirm, clearOverlays, showVictory,
  };
}
