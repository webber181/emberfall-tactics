// HUD: turn-order strip, objective, unit card, forecast panel, combat log, legend, action menu and full screens.
import { CLASSES, BOONS, XP_PER_LEVEL } from './units.js';
import { MISSIONS, tileAt, terrainText } from './maps.js';
import { ABILITIES, STATUS } from './abilities.js';
import { upcoming, objectiveText, enemiesLeft } from './state.js';
import { figureSvg, iconSvg } from './sprites.js';
import { T } from './render.js';

const $ = (id) => document.getElementById(id);
const pct = (u) => `${Math.max(0, (100 * u.hp) / u.maxHp)}%`;

export function drawTurnOrder(state) {
  $('roundNum').textContent = state.round;
  let html = '';
  let sep = false;
  for (const q of upcoming(state, 12)) {
    if (q.next && !sep) { sep = true; html += `<div class="qsep">ROUND ${state.round + 1}</div>`; }
    const u = q.u;
    html += `<div class="q ${u.team}${q.now ? ' now' : ''}${q.acted ? ' acted' : ''}${q.next ? ' nextr' : ''}">${figureSvg(u.cls)}` +
      `<div class="qn">${u.boss ? 'Warlord' : u.name}</div><div class="qh"><i style="width:${pct(u)}"></i><b>${u.hp}/${u.maxHp}</b></div></div>`;
  }
  $('queue').innerHTML = html;
}

export function drawObjective(state) {
  const left = enemiesLeft(state);
  const boss = state.units.find((u) => u.boss);
  const sub = state.mission.goal === 'boss' && boss ? `Warlord HP ${boss.hp}/${boss.maxHp} · ${left - (boss.alive ? 1 : 0)} guards left · Mission ${state.mi + 1}` : `Enemies left: ${left} / ${state.totalEnemies} · Mission ${state.mi + 1}: ${state.mission.name}`;
  $('objective').innerHTML = `<div class="o1">${objectiveText(state)}</div><div class="o2">${sub}</div>`;
  const bb = $('bossbar');
  if (boss && boss.alive) {
    bb.style.display = 'block';
    bb.querySelector('i').style.width = pct(boss);
    bb.querySelector('b').textContent = `CINDER WARLORD  ${boss.hp} / ${boss.maxHp}`;
  } else bb.style.display = 'none';
  const wb = $('wavebanner');
  wb.style.display = state.banner ? 'block' : 'none';
  wb.textContent = state.banner || '';
}

export function drawCard(u, state) {
  if (!u) { $('card').innerHTML = '<div class="hint">Hover or Tab to a unit to inspect it.</div>'; return; }
  const c = CLASSES[u.cls], ab = u.abil && ABILITIES[u.abil];
  const t = tileAt(state.map, u.x, u.y);
  const st = Object.keys(u.status).map((s) => `<span class="chip" style="background:${STATUS[s].color};font-size:12px;line-height:16px">${STATUS[s].text}</span>`).join(' ');
  $('card').innerHTML = `<div class="por ${u.team}">${figureSvg(u.cls)}</div><div style="flex:1;min-width:0">` +
    `<h2>${u.boss ? 'Cinder Warlord' : u.name}</h2><div class="cl">${iconSvg(u.cls, '#ffcf8a')} ${c.name} · ${c.role} · Lv ${u.level}${u.team === 'p' ? ` · XP ${u.xp}/${XP_PER_LEVEL}` : ''}</div>` +
    `<div class="bigbar ${u.team}"><i style="width:${pct(u)}"></i><b>HP ${u.hp} / ${u.maxHp}</b></div>` +
    `<div class="stats"><span>ATK <b>${u.atk}</b></span><span>DEF <b>${u.def}</b></span><span>MOV <b>${u.mov}</b></span><span>RNG <b>${u.rmin === u.rmax ? u.rmax : `${u.rmin}-${u.rmax}`}</b></span>` +
    `<span>SPD <b>${u.spd}</b></span><span>CRIT <b>${u.crit}%</b></span><span style="grid-column:span 2">${t.name}${t.def ? ` +${t.def} DEF` : ''}</span></div>` +
    `<div class="abil">${ab ? `<b>${ab.name}</b> ${u.cd ? `(ready in ${u.cd})` : '(READY)'}: ${ab.text}` : u.counterBonus ? '<b>Braced</b>: +3 counter damage.' : '<b>No ability</b>'}` +
    `${u.heal ? ` <b>Heal</b> ally at range 1-2 for ${u.heal}.` : ''}${u.magic ? ' Magic ignores armor.' : ''}</div>${st ? `<div style="margin-top:3px">${st}</div>` : ''}</div>`;
}

const hl = (l) => (/FLANK|Backstab/.test(l) ? `<div class="fl">${l}</div>` : /cover|High ground|Smoke|Nimble|exposed/i.test(l) ? `<div class="cv">${l}</div>` : `<div>${l}</div>`);
const nm = (u) => (u.boss ? 'Warlord' : u.name);
const full = (u) => (u.boss || u.name === CLASSES[u.cls].name ? nm(u) : `${CLASSES[u.cls].name} ${u.name}`);

/** Forecast panel: attack numbers, ability preview, heal preview, or hovered-tile info. */
export function drawForecast(ui, state, on) {
  const el = $('forecast');
  const fc = ui.fc;
  const btns = '';
  if (fc && fc.kind === 'attack') {
    const { a, t, f } = fc;
    const after = Math.max(0, t.hp - f.dmg);
    el.innerHTML = `<div class="fc-who"><span class="tag">FORECAST</span>${full(a)} → ${full(t)}</div>` +
      `<div class="fc-nums"><div><small>DAMAGE</small><b>${f.dmg}</b></div><div><small>HIT</small><b>${f.hit}%</b></div><div><small>CRIT</small><b>${f.crit}%</b></div>` +
      `<div><small>COUNTER</small><b>${f.counter ? `${f.counter.dmg}` : '—'}</b></div></div>` +
      `<div class="fc-lines">${f.lines.slice(0, 5).map(hl).join('')}<div>${nm(t)} HP ${t.hp} → <b style="color:${after ? '#fff' : '#ff6a5a'}">${after ? after : 'DEFEATED'}</b></div></div>${btns}`;
  } else if (fc && fc.kind === 'ability') {
    const ab = ABILITIES[fc.a.abil];
    el.innerHTML = `<h3>ABILITY PREVIEW</h3><div class="fc-who" style="color:#ffb070">${ab.name}</div><div class="hint" style="font-size:15px">${ab.text}</div>` +
      `<div class="fc-lines" style="font-size:17px;margin-top:4px">${fc.pv.lines.length ? fc.pv.lines.slice(0, 5).map((l) => `<div class="fl">${l}</div>`).join('') : '<div>No units in the area.</div>'}</div>${btns}`;
  } else if (fc && fc.kind === 'heal') {
    el.innerHTML = `<h3>HEAL</h3><div class="fc-who" style="color:#8cff9c">${nm(fc.a)} → ${nm(fc.t)}: +${fc.amt} HP</div><div class="fc-lines"><div>${nm(fc.t)} HP ${fc.t.hp} → ${fc.t.hp + fc.amt}</div><div>+12 XP for the healer</div></div>${btns}`;
  } else {
    const c = ui.cursor;
    const tt = c ? tileAt(state.map, c.x, c.y) : null;
    el.innerHTML = `<h3>${ui.mode === 'enemy' ? 'ENEMY TURN' : 'TACTICS'}</h3><div class="hint">${ui.hint || ''}</div>` +
      (tt ? `<div class="hint" style="margin-top:6px;color:#9fd8ff"><b>Tile:</b> ${terrainText(tt)}</div>` : '');
  }
  el.querySelectorAll('button').forEach((b) => { b.onclick = () => on.key(b.dataset.a); });
}

export function drawLog(state) {
  $('log').innerHTML = state.log.slice(-5).map((l) => `<div>${l}</div>`).join('');
}

export function drawLegend() {
  $('legend').innerHTML = '<span><i style="background:#3f8cff;border:2px solid #b8dcff"></i>BLUE = MOVE</span><span><i style="background:#ff3a2a;border:2px solid #ffb0a0"></i>RED = ATTACK RANGE</span>' +
    '<span><i style="background:#ff9a1e"></i>AREA</span><span><i style="background:#50e078"></i>HEAL</span>';
}

/** Floating action menu beside the acting unit. items: [{a, label, disabled}] */
export function drawActions(u, items, on, above = false) {
  const el = $('actions');
  if (!u || !items) { el.style.display = 'none'; return; }
  el.innerHTML = items.map((it) => `<button data-a="${it.a}" class="${it.cls || ''}" ${it.disabled ? 'disabled' : ''}>${it.label}</button>`).join('');
  el.style.display = 'flex';
  const h = items.length * 46 + 20;
  if (above) { // confirm box: centred over/under the target so the forecast tile stays visible
    el.style.left = `${Math.max(4, Math.min(760 - 200, u.x * T + T / 2 - 98))}px`;
    el.style.top = `${u.y >= 2 ? u.y * T - h - 4 : (u.y + 1) * T + 4}px`;
  } else {
    el.style.left = `${u.x >= 6 ? u.x * T - 204 : (u.x + 1) * T + 8}px`;
    el.style.top = `${Math.min(u.y * T, 608 - h)}px`;
  }
  el.querySelectorAll('button').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); on.key(b.dataset.a); }; });
}

export function showBanner(text, cls = 'e') {
  const b = $('banner');
  if (!text) { b.style.display = 'none'; return; }
  b.className = cls; b.style.display = 'block';
  b.firstChild.textContent = text;
}

function screen(html, on, dim = true) {
  const s = $('screen');
  if (!html) { s.style.display = 'none'; s.innerHTML = ''; return; }
  s.style.display = 'flex';
  s.style.background = dim ? '' : 'radial-gradient(#1a102a55,#0a0610a8)';
  s.innerHTML = html;
  s.querySelectorAll('button[data-a]').forEach((b) => { b.onclick = () => on.key(b.dataset.a, b.dataset.v); });
}
export const hideScreen = () => screen(null);

export function showTitle(seed, on) {
  const heroes = ['knight', 'archer', 'mage', 'cleric', 'rogue'].map((c) => `<div>${figureSvg(c)}<br>${CLASSES[c].name}</div>`).join('');
  screen(`<div class="box"><h1 class="serif">EMBERFALL TACTICS</h1><h2 style="color:#ffb070">Hold the burning valley against the ash-raiders</h2>` +
    `<div class="heroes">${heroes}</div>` +
    `<div class="howto"><div><b>Move:</b> click a <b style="color:#7ab8ff">blue tile</b> for the active unit, then pick an action.</div>` +
    `<div><b>Attack:</b> click a foe in <b style="color:#ff8a7a">red range</b>, read the forecast, Confirm.</div>` +
    `<div><b>Terrain:</b> forest and forts give cover, hills give high ground, rivers block.</div>` +
    `<div><b>Flank:</b> an ally on the foe's far side = +2 dmg, +20% hit.</div>` +
    `<div><b>Initiative:</b> every unit acts in speed order (strip at top).</div>` +
    `<div><b>Keys:</b> Arrows/WASD, Enter confirm, Esc cancel/undo, Tab inspect, Space wait, M mute.</div></div>` +
    `<div class="row"><button data-a="start" style="font-size:24px;border-color:#ffd65a">Start Campaign</button>` +
    MISSIONS.map((m, i) => `<button data-a="mission" data-v="${i}">Mission ${i + 1}: ${m.name}</button>`).join('') + `</div>` +
    `<p style="color:#b89a80;margin-top:12px">Seed ${seed} · add ?seed=N to the address to replay a run</p></div>`, on);
}

export function showBriefing(state, on) {
  screen(`<div class="box" style="max-width:720px"><h2 style="color:#ffb070;margin:0">MISSION ${state.mi + 1}</h2><h1 class="serif" style="font-size:54px">${state.mission.name}</h1>` +
    `<p style="font-size:24px;color:#ffd36a;font-weight:900">${objectiveText(state)}</p><p>${state.mission.brief}</p>` +
    `<div class="row"><button data-a="begin" style="font-size:24px">Begin Battle (Enter)</button></div></div>`, on, false);
}

export function showVictory(state, campaign, res, on) {
  const last = state.mi >= MISSIONS.length - 1;
  const lv = campaign.roster.filter((r) => r.pending.length).map((r) => {
    const i = campaign.roster.indexOf(r);
    const [a, b] = r.pending[0];
    return `<div class="lvlc">${figureSvg(r.cls)}<div style="flex:1"><b>${r.name} → Lv ${r.level}</b><div style="font-size:13px;color:#d8c0a8">+2 HP, +1 ATK. Choose a boon:</div>` +
      `<button data-a="boon" data-v="${i}:${a}" class="${r.chosen === a ? 'on' : ''}">${BOONS[a].label}</button><button data-a="boon" data-v="${i}:${b}" class="${r.chosen === b ? 'on' : ''}">${BOONS[b].label}</button></div></div>`;
  }).join('');
  screen(`<div class="box"><h1 class="serif">${last ? 'CAMPAIGN COMPLETE' : 'VICTORY!'}</h1><h2>Mission ${state.mi + 1}: ${state.mission.name} — the raiders are broken</h2>` +
    `<div class="statrow"><div><small>ROUNDS</small><b>${res.rounds}</b></div><div><small>UNITS LOST</small><b>${res.lost}</b></div><div><small>ENEMIES DEFEATED</small><b>${res.kills}</b></div><div><small>SCORE</small><b style="color:#ffd36a">${res.score}</b></div></div>` +
    (lv ? `<h2 style="color:#ffd65a;margin:8px 0 0">LEVEL UP!</h2><div class="lvl">${lv}</div>` : '<p>No level-ups this time. Every hit and kill earns XP.</p>') +
    `<p style="font-weight:800">Campaign score: ${campaign.score}</p>` +
    `<div class="row">${last ? '<button data-a="title">Play Again</button>' : '<button data-a="next" style="font-size:24px;border-color:#ffd65a">Next Mission (Enter)</button>'}</div></div>`, on, false);
}

export function showDefeat(state, on) {
  screen(`<div class="box"><h1 class="serif" style="color:#ff7a6a">DEFEAT</h1><h2>The valley burns. ${state.mission.name} is lost on round ${state.round}.</h2>` +
    `<p>Tip: keep the Cleric behind the Knight, fight from forest and forts, and strike with flanks.</p>` +
    `<div class="row"><button data-a="retry" style="font-size:24px">Retry Mission (Enter)</button><button data-a="title">Title</button></div></div>`, on, false);
}

export function showPause(on) {
  screen(`<div class="box" style="max-width:640px"><h1 class="serif" style="font-size:52px">PAUSED</h1>` +
    `<p>Units act in speed order. Blue = where the active unit can move; red = what it can strike. Hover a red foe for the forecast.</p>` +
    `<div class="row"><button data-a="resume" style="font-size:22px">Resume (Esc)</button><button data-a="retry">Restart Mission</button><button data-a="title">Quit to Title</button></div></div>`, on, false);
}
