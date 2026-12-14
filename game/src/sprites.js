// Inline SVG art drawn in code: unit figures (distinct silhouette per class), class icons, terrain tiles.
const O = 'stroke="#140c08" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
const P = { m: '#3b78d8', d: '#1d3a6e', l: '#9cc4ff', skin: '#f0c8a0', steel: '#cfd8e2', gold: '#f2c14e' };
const E = { m: '#c0342a', d: '#3a2420', ash: '#8a7e76', eye: '#ffb030' };
const legs = (c) => `<path d="M25 44h6v14h-6zM33 44h6v14h-6z" fill="${c}"/>`;

const FIG = {
  knight: () => `${legs(P.d)}
<path d="M47 3h4v31h-4z" fill="#eef3f8"/><path d="M42 33h14v4H42z" fill="${P.gold}"/><path d="M47.5 37h3v8h-3z" fill="#6a4020"/>
<path d="M21 25h22l3 21H18z" fill="${P.m}"/><path d="M21 25h22v6H21z" fill="${P.steel}"/>
<circle cx="32" cy="16" r="9" fill="${P.steel}"/><path d="M25 14h14v4H25z" fill="#20262e"/><path d="M32 7q5-7 12-3q-6 0-8 5z" fill="${P.gold}"/>
<path d="M6 24h19v14q0 12-9.5 17Q6 50 6 38z" fill="${P.m}"/><path d="M15.5 28v22M9.5 35h12" stroke="${P.gold}" stroke-width="3.5" fill="none"/>`,
  archer: () => `${legs(P.d)}
<path d="M17 20l6-4 7 24-6 3z" fill="#7a4a24"/><path d="M18 18l-2-5M21 16l0-5M24 15l2-5" stroke="#e8e0c8" stroke-width="2"/>
<path d="M25 26h14l2 20H23z" fill="${P.m}"/><path d="M22 30q0-24 10-24q10 0 10 24l-4-7H26z" fill="#3f8a3a"/><circle cx="32" cy="20" r="5" fill="${P.skin}"/>
<path d="M45 4q20 28 0 54" fill="none" stroke="#8a5a2a" stroke-width="4.5"/><path d="M45 4V58" stroke="#f4f0e0" stroke-width="1"/>
<path d="M28 31h24" stroke="#e8d8b0" stroke-width="2.5"/><path d="M52 27.5l6 3.5-6 3.5z" fill="#d8dde2"/>`,
  mage: () => `<circle cx="12" cy="10" r="11" fill="#ffb04a" opacity=".35" stroke="none"/>
<path d="M12 12v46" stroke="#7a5030" stroke-width="4"/><circle cx="12" cy="10" r="6" fill="#ff9a2a"/>
<path d="M24 25l-8 33h32l-8-33z" fill="#5a3aa8"/><path d="M17 56h30" stroke="${P.m}" stroke-width="5"/><path d="M32 27v29" stroke="${P.gold}" stroke-width="2"/>
<circle cx="15" cy="32" r="3.5" fill="${P.skin}"/><circle cx="32" cy="22" r="5.5" fill="${P.skin}"/>
<ellipse cx="32" cy="19" rx="16" ry="4" fill="#3a2a78"/><path d="M23 18L31 3 46 0 37 7 41 18z" fill="#3a2a78"/><path d="M24 16h17" stroke="${P.gold}" stroke-width="2.5"/>`,
  cleric: () => `${legs('#bfb8a8')}
<path d="M48 20l-4 30" stroke="#6a4a2a" stroke-width="3.5"/><circle cx="48" cy="17" r="5.5" fill="#bfc6cc"/><path d="M48 9v-3M55 17h3M41 17h-3M48 25v2" stroke="#bfc6cc" stroke-width="2.5"/>
<path d="M23 25l-6 33h30l-6-33z" fill="#efe6d4"/><path d="M30 25h4v33h-4z" fill="${P.m}"/>
<path d="M22 27q0-19 10-19q10 0 10 19z" fill="#efe6d4"/><circle cx="32" cy="20" r="5" fill="${P.skin}"/>
<path d="M32 33v10M28 37h8" stroke="${P.gold}" stroke-width="3"/>
<ellipse cx="32" cy="6" rx="11" ry="3.5" fill="none" stroke="#ffe27a" stroke-width="3.5"/>`,
  rogue: () => `<path d="M26 26q-14 2-22 14q10-1 20-5z" fill="#a82444"/>
<path d="M21 31h22l5 15-6 12h-6l2-10h-8l2 10h-6l-6-12z" fill="#2c3550"/><path d="M21 39h22" stroke="${P.m}" stroke-width="3.5"/>
<path d="M21 32q-2-20 11-24q13 4 11 24z" fill="#2c3550"/><path d="M24 21h16v5H24z" fill="${P.m}"/><path d="M27.5 23.5h3M33.5 23.5h3" stroke="#fff" stroke-width="2"/>
<path d="M12 48l20-17M52 48L32 31" stroke="#eef3f8" stroke-width="3.5"/><circle cx="12" cy="48" r="3" fill="#6a4020"/><circle cx="52" cy="48" r="3" fill="#6a4020"/>`,
  raider: () => `${legs(E.d)}
<path d="M50 8l-6 46" stroke="#6a4020" stroke-width="4"/><path d="M48 4q14 2 13 15q-6-5-14-3z" fill="#d0d0d0"/>
<path d="M21 26h22l3 20H18z" fill="#5a3b2e"/><path d="M22 33l20 9" stroke="${E.m}" stroke-width="4.5"/>
<path d="M17 28q15-9 30 0q-2 6-15 6q-13 0-15-6z" fill="#a89a88"/>
<circle cx="32" cy="18" r="7.5" fill="${E.ash}"/><path d="M23 17q0-11 9-11q9 0 9 11z" fill="#54504c"/>
<path d="M24 12q-9-1-10-10q5 6 11 4zM40 12q9-1 10-10q-5 6-11 4z" fill="#ece0c4"/><path d="M28 19h3M33 19h3" stroke="${E.eye}" stroke-width="2.2"/>`,
  spearman: () => `${legs(E.d)}
<path d="M50 4v56" stroke="#6a4020" stroke-width="3.5"/><path d="M50-5l5 11h-10z" fill="#e0e0e0"/><path d="M45 10h10" stroke="${E.m}" stroke-width="3"/>
<path d="M22 25h20l3 21H19z" fill="#6a4a3a"/><circle cx="32" cy="19" r="7" fill="${E.ash}"/><path d="M22 19L32 5l10 14z" fill="#6a6460"/><path d="M28 20h3M33 20h3" stroke="${E.eye}" stroke-width="2.2"/>
<circle cx="19" cy="38" r="12" fill="${E.m}"/><circle cx="19" cy="38" r="8" fill="none" stroke="#e8c070" stroke-width="2"/><circle cx="19" cy="38" r="3" fill="#ddd"/>`,
  ashArcher: () => `<path d="M20 24q12-7 24 0l4 34-5-4-4 5-4-5-4 5-4-5-4 5-4-5-4 4z" fill="#4a4442"/>
<path d="M22 27q0-21 10-21q10 0 10 21z" fill="#3a3432"/><circle cx="32" cy="20" r="6" fill="#ddd4c4"/><path d="M29 19.5h2M33 19.5h2" stroke="#d01a10" stroke-width="2.5"/><path d="M30 24h4" stroke="#140c08" stroke-width="1.5"/>
<path d="M8 36h36" stroke="#5a3a20" stroke-width="5"/><path d="M38 24q8 12 0 24" stroke="#9a9490" stroke-width="3.5" fill="none"/><path d="M38 24L44 36 38 48" stroke="#eee" stroke-width="1" fill="none"/><path d="M44 36h12" stroke="#ddd" stroke-width="2"/><path d="M56 33l5 3-5 3z" fill="${E.m}"/>`,
  pyro: () => `<circle cx="50" cy="15" r="12" fill="#ff8a1a" opacity=".35" stroke="none"/>
<path d="M22 25l-7 33h34l-7-33z" fill="#7a1a14"/><path d="M15 58l4-6 4 6 4-6 4 6 4-6 4 6 4-6 4 6 3-6v6z" fill="#ff7a1a"/>
<path d="M43 30l7-10" stroke="#7a1a14" stroke-width="5"/>
<path d="M21 28q0-14 6-20l5 4 3-10q8 8 8 26z" fill="#4a1410"/><circle cx="32" cy="22" r="4.5" fill="#2a0c08"/><path d="M29.5 21.5h2M33 21.5h2" stroke="#ffd04a" stroke-width="2.2"/>
<path d="M50 6q8 6 5 13q-1 5-5 5q-6 0-6-6q0-3 3-5q0 4 2 4q3-5 1-11z" fill="#ffb02a"/><circle cx="50" cy="18" r="3" fill="#fff4a0" stroke="none"/>`,
  brute: () => `<path d="M17 46h10v13H17zM35 46h10v13H35z" fill="${E.d}"/>
<path d="M48 58l8-44" stroke="#5a3a20" stroke-width="6"/><ellipse cx="56" cy="12" rx="7.5" ry="10" fill="#7a5a3a"/><path d="M50 6l-4-2M62 8l3-3M63 16l4 1M50 16l-4 2" stroke="#ccc" stroke-width="2.5"/>
<ellipse cx="31" cy="37" rx="21" ry="15" fill="#6a4a3a"/><path d="M12 36q19 10 38 0" stroke="${E.m}" stroke-width="5" fill="none"/>
<circle cx="10" cy="40" r="6" fill="${E.ash}"/><circle cx="50" cy="34" r="6" fill="${E.ash}"/>
<circle cx="31" cy="19" r="7" fill="${E.ash}"/><path d="M25 16h12v3H25z" fill="#3a3432"/><path d="M28 20h2.5M32 20h2.5" stroke="${E.eye}" stroke-width="2.2"/>`,
  warlord: () => `<path d="M17 24L9 60h46l-8-36z" fill="#5a0e0a"/>
<path d="M44 58l13-52 5 2-11 51z" fill="#2e2a2c"/><path d="M57 6l5 2-11 51" stroke="#ff7a1a" stroke-width="1.8" fill="none"/><path d="M38 46h18" stroke="${P.gold}" stroke-width="4"/>
${legs('#2a2224')}<path d="M20 24h24l4 23H16z" fill="#2a2224"/><path d="M26 30l4 6-3 5M38 29l-3 7 4 6" stroke="#ff8a2a" stroke-width="2" fill="none"/>
<ellipse cx="17" cy="26" rx="8" ry="6" fill="#3e3638"/><ellipse cx="47" cy="26" rx="8" ry="6" fill="#3e3638"/><path d="M11 22l-3-6M53 22l3-6" stroke="#ff7a1a" stroke-width="2.5"/>
<circle cx="32" cy="17" r="8" fill="#1e1a1c"/><path d="M28 17h3M33 17h3" stroke="#ffd04a" stroke-width="2.6"/>
<path d="M22 12l2-11 4 6 4-9 4 9 4-6 2 11z" fill="#ff7a1a"/><path d="M26 11l2-4 4 5 4-5 2 4z" fill="#ffd04a" stroke="none"/>`,
};

/** Unit figure SVG (viewBox 64x64). */
export function figureSvg(cls, extra = '') {
  return `<svg class="fig ${extra}" viewBox="-2 -6 68 68"><g ${O}>${FIG[cls]()}</g></svg>`;
}

const ICON = {
  knight: 'M7 1h2v9H7zM4 10h8v2H4zM7 12h2v3H7z', archer: 'M4 1q10 7 0 14M4 1v14M2 8h12', mage: 'M5 4v11M5 1a2.5 2.5 0 1 0 .1 0M9 6l5 9H8z',
  cleric: 'M6.5 2h3v4h4v3h-4v5h-3V9h-4V6h4z', rogue: 'M2 14L10 4l2 1L4 15zM14 14L6 4 4 5l8 10z',
  raider: 'M9 1v14M9 2q6 1 5 6q-3-2-5-1z', spearman: 'M8 0l2 4H6zM7.2 4h1.6v12H7.2z', ashArcher: 'M1 8h12M10 3q3 5 0 10',
  pyro: 'M8 1q5 5 3 10q-1 4-3 4q-4 0-4-4q0-3 2-4q0 3 2 3q2-4 0-9z', brute: 'M4 15l6-11M10 1a3 4 0 1 0 .1 0', warlord: 'M2 12l1-8 3 4 2-6 2 6 3-4 1 8z',
};
export function iconSvg(cls, color = '#fff') {
  return `<svg viewBox="0 0 16 16" width="13" height="13" style="vertical-align:-2px"><path d="${ICON[cls]}" fill="${color}" stroke="${color}" stroke-width="1"/></svg>`;
}

const hash = (x, y, i) => { let h = (x * 374761393 + y * 668265263 + i * 2147483647) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };

const TER = {
  grass: (x, y) => {
    let s = '';
    for (let i = 0; i < 4; i++) { const a = 8 + hash(x, y, i) * 58, b = 16 + hash(x, y, i + 9) * 52; s += `<path d="M${a} ${b}l2-6M${a + 3} ${b}l1-7M${a + 6} ${b}l-1-5" stroke="#98b858" stroke-width="2" fill="none"/>`; }
    if (hash(x, y, 20) > 0.7) s += `<circle cx="${20 + hash(x, y, 21) * 40}" cy="${50 + hash(x, y, 22) * 16}" r="2.5" fill="#f2d86a"/>`;
    return s;
  },
  road: (x, y) => `<path d="M0 26h76M0 50h76" stroke="#7a5a38" stroke-width="3" stroke-dasharray="10 6" opacity=".6"/>` +
    [0, 1, 2].map((i) => `<circle cx="${8 + hash(x, y, i) * 60}" cy="${8 + hash(x, y, i + 5) * 60}" r="2.5" fill="#d8bc8a"/>`).join(''),
  forest: (x, y) => {
    const tree = (cx, cy, s) => `<ellipse cx="${cx}" cy="${cy + 2}" rx="${12 * s}" ry="${4 * s}" fill="#0004"/><path d="M${cx - 2} ${cy}h4v-8h-4z" fill="#5a3a20"/>` +
      `<path d="M${cx} ${cy - 40 * s}l${13 * s} ${20 * s}h-${5 * s}l${8 * s} ${14 * s}h-${32 * s}l${8 * s}-${14 * s}h-${5 * s}z" fill="#2f6a2a" stroke="#14300f" stroke-width="1.5"/>` +
      `<path d="M${cx} ${cy - 40 * s}l${6 * s} ${10 * s}h-${12 * s}z" fill="#58a048"/>`;
    return tree(22 + hash(x, y, 1) * 6, 44, 0.9) + tree(52 - hash(x, y, 2) * 6, 64, 1.05) + (hash(x, y, 3) > 0.5 ? tree(58, 34, 0.7) : '');
  },
  hill: () => `<path d="M2 70Q38 4 74 70z" fill="#b8a46a" stroke="#5a4e2a" stroke-width="2"/><path d="M20 40Q38 14 56 40Q38 30 20 40z" fill="#dccb8e"/><path d="M14 64l6-8 6 8" stroke="#7a6a3a" stroke-width="2" fill="none"/>`,
  water: (x, y) => `<g class="wv">${[14, 34, 54].map((v, i) => `<path d="M${-10 + (hash(x, y, i) * 12 | 0)} ${v}q6-6 12 0${'t12 0'.repeat(8)}" stroke="#8cc4f0" stroke-width="2.5" fill="none" opacity=".75"/>`).join('')}</g>`,
  wall: () => {
    let s = '<rect width="76" height="10" fill="#7a6a62"/>';
    for (let r = 0; r < 5; r++) for (let c = -1; c < 4; c++) s += `<rect x="${c * 24 + (r % 2) * 12 + 1}" y="${10 + r * 13 + 1}" width="22" height="11" rx="1.5" fill="${r % 2 ? '#6a5a52' : '#5e4e48'}" stroke="#2a201c" stroke-width="1.5"/>`;
    return s + '<path d="M0 10h76" stroke="#a8988e" stroke-width="2"/>';
  },
  fort: () => `<path d="M0 25h76M0 50h76M25 0v25M50 25v25M25 50v26" stroke="#4e4840" stroke-width="2"/><path d="M14 66V12" stroke="#3a2a1a" stroke-width="3"/>` +
    `<path d="M15 12h26l-6 8 6 8H15z" fill="#e8a83a" stroke="#5a3a10" stroke-width="1.5"/><circle cx="25" cy="20" r="3.5" fill="#a8301a"/>`,
  bridge: (x, y) => TER.water(x, y) + `<rect x="0" y="12" width="76" height="52" fill="#9a6a3a"/>` +
    [0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 11 + 4} 12v52" stroke="#5a3a1a" stroke-width="2"/>`).join('') +
    '<path d="M0 12h76M0 64h76" stroke="#3a2410" stroke-width="5"/>',
};

/** Decoration SVG for terrain id at x,y (deterministic variation). */
export function terrainSvg(id, x, y) {
  return `<svg viewBox="0 0 76 76">${TER[id](x, y)}</svg>`;
}
