// WebAudio-synthesized sound effects. The context is created on the first user gesture only.
let ctx = null, master = null, muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.3, freq = 1200, q = 1, delay = 0, type = 'bandpass') {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
}

const SFX = {
  select: () => tone(880, 0.06, 'square', 0.08),
  cursor: () => tone(660, 0.03, 'square', 0.04),
  step: () => { noise(0.05, 0.12, 500, 2); tone(140, 0.05, 'triangle', 0.08); },
  slash: () => { noise(0.18, 0.35, 2600, 0.8); tone(420, 0.12, 'sawtooth', 0.06, -250); },
  bow: () => { tone(220, 0.12, 'triangle', 0.18, 300); noise(0.12, 0.12, 4000, 3, 0.03); },
  fire: () => { noise(0.5, 0.35, 700, 0.6, 0, 'lowpass'); tone(110, 0.4, 'sawtooth', 0.08, 120); },
  hit: () => { noise(0.08, 0.3, 900, 1); tone(90, 0.12, 'sine', 0.25, -40); },
  miss: () => tone(1200, 0.12, 'sine', 0.06, -700),
  heal: () => [880, 1108, 1320, 1760].forEach((f, i) => tone(f, 0.25, 'sine', 0.08, 0, i * 0.07)),
  death: () => { tone(120, 0.45, 'sine', 0.35, -80); noise(0.3, 0.2, 300, 1); },
  shield: () => { tone(330, 0.3, 'triangle', 0.12, 160); tone(495, 0.3, 'triangle', 0.08, 240, 0.05); },
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.08, 0, i * 0.09)),
  turn: () => { tone(392, 0.1, 'triangle', 0.1); tone(587, 0.14, 'triangle', 0.1, 0, 0.09); },
  enemy: () => { tone(196, 0.16, 'sawtooth', 0.07); tone(147, 0.2, 'sawtooth', 0.07, 0, 0.12); },
  victory: () => [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'square', 0.09, 0, i * 0.13)),
  defeat: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.45, 'triangle', 0.12, 0, i * 0.22)),
};

export function sfx(name) { if (ctx && !muted && SFX[name]) SFX[name](); }
