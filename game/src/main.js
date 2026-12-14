// Boot: read ?seed / ?shot, scale the 1280x800 stage to the window, wire mouse + keyboard, drift embers.
import { createCampaign } from './state.js';
import { createBoardView } from './render.js';
import { createController } from './controller.js';
import { stageShot } from './shots.js';
import { unlockAudio, toggleMute } from './audio.js';
import { createRng } from './rng.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const sp = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(sp) ? sp >>> 0 : (Date.now() % 100000);

const stage = document.getElementById('stage');
function fit() {
  const k = Math.min(innerWidth / 1280, innerHeight / 800);
  stage.style.transform = `translate(${(innerWidth - 1280 * k) / 2}px,${(innerHeight - 800 * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit);
fit();

const view = createBoardView();
const campaign = createCampaign(seed);
const ctl = createController(view, campaign);
window.__game = ctl; // handle for debugging and automated play-tests

// ---- embers: drifting sparks over the dusk (visual only; uses its own seeded stream) ----
const cv = document.getElementById('embers'), g = cv.getContext('2d');
const er = createRng(seed ^ 0x5eed);
const embers = Array.from({ length: 46 }, () => ({ x: er.next() * 1280, y: er.next() * 800, r: 1 + er.next() * 2.4, v: 0.3 + er.next() * 0.8, p: er.next() * 6.28 }));
function drawEmbers(t) {
  if (!g) return;
  g.clearRect(0, 0, 1280, 800);
  for (const e of embers) {
    const a = 0.35 + 0.35 * Math.sin(t / 400 + e.p);
    g.fillStyle = `rgba(255,${140 + (e.r * 30) | 0},60,${a})`;
    g.shadowColor = '#ff7a20'; g.shadowBlur = 8;
    g.beginPath(); g.arc(e.x, e.y, e.r, 0, 6.283); g.fill();
  }
}
function tick(t) {
  for (const e of embers) {
    e.y -= e.v; e.x += Math.sin(t / 900 + e.p) * 0.4;
    if (e.y < -10) { e.y = 810; e.x = Math.random() * 1280; }
  }
  drawEmbers(t);
  requestAnimationFrame(tick);
}

// ---- input ----
const board = document.getElementById('board');
const tileOf = (ev) => { const t = ev.target.closest('.tile'); return t ? [Number(t.dataset.x), Number(t.dataset.y)] : null; };
board.addEventListener('mousemove', (ev) => {
  const p = tileOf(ev);
  if (p && (!ctl.ui.cursor || p[0] !== ctl.ui.cursor.x || p[1] !== ctl.ui.cursor.y)) ctl.hoverTile(p[0], p[1]);
});
board.addEventListener('click', (ev) => { unlockAudio(); const p = tileOf(ev); if (p) ctl.clickTile(p[0], p[1]); });
board.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ctl.key('esc'); });
addEventListener('pointerdown', unlockAudio);

const KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'enter', NumpadEnter: 'enter', Escape: 'esc', Tab: 'tab', Space: 'space',
};
addEventListener('keydown', (ev) => {
  unlockAudio();
  if (ev.code === 'KeyM') { muteBtn(); return; }
  const k = KEYS[ev.code];
  if (!k) return;
  ev.preventDefault();
  ctl.key(k);
});
const bMute = document.getElementById('bMute');
function muteBtn() { bMute.textContent = toggleMute() ? 'Unmute' : 'Mute'; }
bMute.onclick = () => { unlockAudio(); muteBtn(); };
document.getElementById('bEnd').onclick = () => ctl.key('wait');
document.getElementById('bUndo').onclick = () => ctl.key('undo');
document.getElementById('bMenu').onclick = () => ctl.key('menu');

// ---- start ----
if (shot) {
  document.body.classList.add('shot');
  stageShot(shot, ctl, campaign);
  drawEmbers(1200);
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
} else {
  ctl.title();
  requestAnimationFrame(tick);
}
