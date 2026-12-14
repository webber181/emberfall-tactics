// Board rendering: terrain tiles, range overlays, path preview, unit figures with nameplates, and combat effects.
import { W, H, tileAt } from './maps.js';
import { key } from './pathfind.js';
import { figureSvg, iconSvg, terrainSvg } from './sprites.js';
import { STATUS } from './abilities.js';

export const T = 76;
const $ = (id) => document.getElementById(id);
const LABEL = { forest: 'FOREST', hill: 'HILL', water: 'RIVER', wall: 'WALL', fort: 'FORT', bridge: 'BRIDGE' };

export function createBoardView() {
  const board = $('board'), unitsEl = $('units'), fx = $('fx'), pathSvg = $('pathsvg'), wrap = $('boardwrap');
  const tiles = [], ovs = [];
  const unitEls = new Map();
  let builtFor = null, builtState = null;

  function build(map, state) {
    if (builtFor === map && builtState === state) return;
    builtState = state;
    unitsEl.innerHTML = ''; unitEls.clear();
    if (builtFor === map) return;
    builtFor = map;
    board.innerHTML = ''; tiles.length = 0; ovs.length = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = tileAt(map, x, y);
      const d = document.createElement('div');
      d.className = `tile t-${t.id}`;
      d.dataset.x = x; d.dataset.y = y;
      d.innerHTML = terrainSvg(t.id, x, y) + (LABEL[t.id] ? `<span class="tl">${LABEL[t.id]}</span>` : '') + '<div class="ov"></div>';
      board.appendChild(d);
      tiles.push(d); ovs.push(d.lastChild);
    }
  }

  /** Overlays from ui sets: mv (blue), atk (red), heal, cast, aoe, tgt markers, cursor. */
  function drawOverlays(ui) {
    for (let k = 0; k < W * H; k++) {
      let c = 'ov';
      if (ui.aoe && ui.aoe.has(k)) c += ' aoe';
      else if (ui.heal && ui.heal.has(k)) c += ' heal';
      else if (ui.atk && ui.atk.has(k)) c += ' atk';
      else if (ui.cast && ui.cast.has(k)) c += ' cast';
      else if (ui.mv && ui.mv.has(k)) c += ' mv';
      if (ui.targets && ui.targets.has(k)) c += ' tgt';
      if (ovs[k].className !== c) ovs[k].className = c;
      const cur = ui.cursor && key(ui.cursor.x, ui.cursor.y) === k;
      const has = tiles[k].querySelector('.cur');
      if (cur && !has) tiles[k].insertAdjacentHTML('beforeend', '<div class="cur"></div>');
      if (!cur && has) has.remove();
    }
    drawPath(ui.path, ui.pathCost);
  }

  /** Dotted path from the unit to the hovered tile with a move-cost bubble. */
  function drawPath(path, cost) {
    if (!path || path.length < 2) { pathSvg.innerHTML = ''; return; }
    const pts = path.map(([x, y]) => `${x * T + T / 2},${y * T + T / 2}`).join(' ');
    const [ex, ey] = path[path.length - 1];
    const cx = ex * T + T / 2, cy = ey * T + T / 2;
    pathSvg.innerHTML = `<polyline points="${pts}" fill="none" stroke="#0a0a20" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>` +
      `<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="2 10" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="${cx}" cy="${cy}" r="9" fill="#fff" stroke="#1a3a80" stroke-width="3"/>` +
      `<rect x="${cx - 30}" y="${cy + 12}" width="60" height="22" rx="6" fill="#0d1a3a" stroke="#9cc8ff" stroke-width="2"/>` +
      `<text x="${cx}" y="${cy + 28}" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">${cost} MP</text>`;
  }

  function unitHtml(u) {
    const chips = Object.keys(u.status).map((s) => `<span class="chip" style="background:${STATUS[s].color}">${STATUS[s].label}</span>`).join('');
    return `<div class="ring"></div><div class="fig">${figureSvg(u.cls)}</div>` +
      `<div class="plate">${iconSvg(u.cls, u.team === 'p' ? '#9cc8ff' : '#ffa090')} ${u.boss ? 'CINDER WARLORD' : u.name}<em>${u.level}</em></div>` +
      `<div class="hpb"><i style="width:${(100 * u.hp) / u.maxHp}%"></i><b>${u.hp}</b></div><div class="chips">${chips}</div>`;
  }

  /** Create / update / retire unit elements; dying units fade out. */
  function drawUnits(state, ui) {
    const seen = new Set();
    for (const u of state.units) {
      let el = unitEls.get(u.id);
      if (!u.alive) {
        if (el && !el.classList.contains('dead')) { el.classList.add('dead'); setTimeout(() => el.remove(), 650); }
        continue;
      }
      seen.add(u.id);
      if (!el) {
        el = document.createElement('div');
        unitEls.set(u.id, el);
        unitsEl.appendChild(el);
      }
      const pos = `translate(${u.x * T}px,${u.y * T}px)`;
      el.style.transform = pos;
      el.style.setProperty('--pos', pos);
      el.style.zIndex = 10 + u.y;
      const cls = `unit ${u.team} ${u.cls}${u.boss ? ' boss' : ''}${u.acted ? ' acted' : ''}${ui.active === u.id ? ' cur-turn' : ''}`;
      const sig = `${u.hp}|${u.level}|${Object.keys(u.status).join()}`;
      if (el.dataset.sig !== sig) { el.innerHTML = unitHtml(u); el.dataset.sig = sig; }
      const keep = ['flash', 'hop', 'lunge'].filter((c) => el.classList.contains(c));
      el.className = [cls, ...keep].join(' ');
    }
  }

  const unitEl = (u) => unitEls.get(u.id);
  const retrigger = (el, c, ms) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms); };

  function add(html, x, y, ms) {
    const d = document.createElement('div');
    d.innerHTML = html;
    const n = d.firstChild;
    n.style.left = `${x}px`; n.style.top = `${y}px`;
    fx.appendChild(n);
    setTimeout(() => n.remove(), ms);
    return n;
  }

  return {
    build,
    draw(state, ui) { build(state.map, state); drawOverlays(ui); drawUnits(state, ui); },
    hop: (u) => retrigger(unitEl(u), 'hop', 140),
    flash: (u) => retrigger(unitEl(u), 'flash', 360),
    lunge(u, tx, ty) {
      const el = unitEl(u); if (!el) return;
      el.style.setProperty('--lx', `${Math.sign(tx - u.x) * 22}px`);
      el.style.setProperty('--ly', `${Math.sign(ty - u.y) * 22}px`);
      retrigger(el, 'lunge', 330);
    },
    shake: () => retrigger(wrap, 'shake', 320),
    pop(x, y, text, cls = '') { add(`<div class="pop ${cls}">${text}</div>`, x * T + T / 2, y * T + 6, 1000); },
    slash(x, y, color = '#fff') {
      add(`<svg class="slash" viewBox="0 0 76 76"><path d="M12 60Q20 14 66 10" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="0" opacity=".95"/><path d="M18 56Q26 22 60 16" fill="none" stroke="#ffd36a" stroke-width="3" stroke-linecap="round"/></svg>`, x * T, y * T, 360);
    },
    burst(x, y) { add('<div class="burst"></div>', x * T, y * T, 520); },
    sparkle(x, y) { for (let i = 0; i < 6; i++) { const n = add('<div class="spark"></div>', x * T + 14 + i * 9, y * T + 30 + (i % 3) * 10, 800); n.style.animationDelay = `${i * 60}ms`; } },
    arrow(ax, ay, bx, by) {
      const n = add('<div class="arrow"></div>', ax * T + T / 2, ay * T + T / 2, 260);
      const ang = Math.atan2(by - ay, bx - ax);
      n.style.transform = `rotate(${ang}rad)`;
      requestAnimationFrame(() => { n.style.transform = `translate(${(bx - ax) * T}px,${(by - ay) * T}px) rotate(${ang}rad)`; });
    },
  };
}
