// The flat looks a whole video can have. The scenes stay the same; every shape is painted again by the rules of the look.
import React, { useLayoutEffect, useRef } from 'react';

const { max, min, round, floor, sin } = Math;
/** paper: the background is light, so words on it are dark. stick: people are stick figures. fps: moves in small steps like stop motion. */
export const FLAT_SKINS = {
  stick: { stick: true, toon: true, ink: '#1c1820', back: '#fbf6ea', paper: true, wobble: 0 },
  board: { lines: true, stick: true, ink: '#262a36', back: '#fdfdfc', paper: true, wobble: 4, draws: true },
  line: { lines: true, stick: true, ink: '#f7f4ec', back: '#121116', wobble: 0, draws: true },
  vox: { back: '#e9dfc9', paper: true, fps: 8 },
  kurzgesagt: { back: '#17144a' },
  papercut: { back: '#efe3cb', paper: true, fps: 12 },
  chalk: { lines: true, stick: true, ink: '#f4f1e6', back: '#22382f', wobble: 0, draws: true },
  crayon: { stick: true, ink: '#3a3742', back: '#fffdf6', paper: true, fps: 8 },
  redpaper: { back: '#f8ecd2', paper: true, fps: 12 },
  shadow: { back: '#e9a548', fps: 15 },
  pixel: { back: '#26304f', fps: 10 },
  clay: { back: '#f0cfa6', fps: 12 },
};
export const Skin2 = React.createContext(null);
/** How a style wants its drawings made: { alone: without the room around them, seconds: how long drawing takes, hand: a hand draws, slide: cut-outs slide in } */
export const Pencil = React.createContext(null);

// ---------------- colours ----------------
const rgb = (c) => { let h = c.slice(1); if (h.length < 6) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const hex = (a) => `#${a.map((v) => round(max(0, min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const hsl = (c) => { const [r, g, b] = rgb(c).map((v) => v / 255), hi = max(r, g, b), lo = min(r, g, b), d = hi - lo, l = (hi + lo) / 2; return { l, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, d, h: !d ? 0 : 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) }; };
const family = ({ h, d }) => (d < 0.09 ? 'grey' : h < 18 || h >= 345 ? 'red' : h < 40 ? 'orange' : h < 66 ? 'yellow' : h < 170 ? 'green' : h < 252 ? 'blue' : 'purple');
const ramp = (list, v) => { const k = max(0, min(0.9999, v)) * (list.length - 1), i = floor(k); return mix(list[i], list[i + 1], k - i); };
const NIGHT = { red: ['#4a1140', '#b32458', '#ff5964', '#ffb59a'], orange: ['#541a4a', '#c8453f', '#ff8f45', '#ffd09a'], yellow: ['#5e2450', '#e0673a', '#ffb937', '#ffe48a'], green: ['#0b3350', '#0d7886', '#1cc4a4', '#b0f5cc'], blue: ['#141650', '#2a3da6', '#2f8fea', '#a6e8ff'], purple: ['#260f52', '#662aa2', '#bf4fd6', '#ffbdf0'], grey: ['#14123c', '#403c80', '#9a96d2', '#fff8ff'] }, DUSK = { ...NIGHT, red: ['#2c1048', '#7a2466', '#c23a78', '#f0788a'], orange: ['#241048', '#55226e', '#8f3480', '#d4577e'], yellow: ['#241048', '#55226e', '#8f3480', '#e07a72'] };
const PRESS = { red: '#cf4534', orange: '#c98a4e', yellow: '#efbb2a', green: '#6d8a63', blue: '#45718c', purple: '#7d6a86', grey: '#8a857a' };
const BLOCKS = ['#f3c33a', '#ece2cb', '#5a9a93', '#e8765a', '#ece2cb', '#5b86a8']; // the paper behind a Vox picture
const MARKER = { red: '#d5392f', orange: '#c9641c', yellow: '#c9641c', green: '#1f8a4c', blue: '#1f5fc4', purple: '#7a3fb0', grey: '#262a36' };

const CHALKS = { red: '#ff9d93', orange: '#ffc08a', yellow: '#ffe27a', green: '#aee8a4', blue: '#a4d5ff', purple: '#dcbcff', grey: '#f4f1e6' };
const WAX = { red: '#e23a34', orange: '#ee8433', yellow: '#f8c926', green: '#45a349', blue: '#3278cf', purple: '#8d51b8', grey: '#5a5762' };
const CLAYS = { red: '#e2574c', orange: '#e8965a', yellow: '#f5c23e', green: '#6db563', blue: '#4f93d2', purple: '#9b72c4', grey: '#8d8a92' };

/** The new colour of a shape. far: part of the background. */
const recolour = (id, c, far) => {
  const q = hsl(c), f = family(q);
  if (id === 'kurzgesagt') return far ? ramp(DUSK[f], 0.06 + q.l * 0.42) : ramp(NIGHT[f], 0.12 + q.l * 0.88);
  if (id === 'vox') { const flat = mix(PRESS[f], q.l > 0.5 ? '#f4ecd8' : '#26231f', Math.abs(q.l - 0.5) * 1.35); return mix(flat, '#ece2cb', far ? 0.62 : 0.06); }
  if (id === 'papercut') return mix(c, '#f6ead2', 0.12);
  if (id === 'crayon') return f === 'grey' ? (q.l > 0.8 ? '#fffdf6' : mix(WAX.grey, q.l > 0.5 ? '#b9b6c0' : '#2c2a33', Math.abs(q.l - 0.5) * 1.6)) : mix(WAX[f], q.l > 0.55 ? '#ffffff' : '#241c30', Math.abs(q.l - 0.55) * 0.9);
  if (id === 'redpaper') return f === 'yellow' && q.l > 0.4 ? '#efbd4e' : q.l > 0.8 || (f === 'orange' && q.l > 0.27) ? '#fff0d2' : f === 'grey' && q.l > 0.5 ? '#f3cfa6' : q.l > 0.36 ? '#d62d26' : '#97151a';
  if (id === 'shadow') return q.l > 0.86 ? '#ffd27e' : f === 'yellow' && q.l > 0.45 ? '#d98a2a' : ramp(['#0c0503', '#241007', '#4d240e', '#8a4a1a'], q.l * 0.95);
  if (id === 'pixel') return mix(c, q.l > 0.5 ? '#ffffff' : '#101426', 0.06);
  if (id === 'clay') return f === 'grey' ? mix(c, '#efe6da', 0.12) : mix(mix(CLAYS[f], q.l > 0.5 ? '#ffffff' : '#2a1a20', Math.abs(q.l - 0.5) * 1.05), c, 0.35);
  if (id === 'stick') return far ? mix(c, '#fff3d6', 0.14) : c;
  return c;
};
const SHAPES = 'path,rect,circle,ellipse,line,polygon,text,stop';
const own = (el, name, top) => { for (let n = el; n && n !== top; n = n.parentElement) { const v = n.getAttribute(name); if (v !== null) return v; } return null; };
const seen = (el, top) => { let o = 1; for (let n = el; n && n !== top; n = n.parentElement) { const v = n.getAttribute('opacity'); if (v !== null) o *= Number(v); } return o; };

/** Paints every shape of a drawing by the rules of a look. t: seconds since this picture began. */
function repaint(svg, id, t0, seed, pen, hand) {
  const t = pen?.seconds ? (t0 * 1.15) / pen.seconds : t0, tips = [];
  const s = FLAT_SKINS[id], all = [...svg.querySelectorAll(SHAPES)], first = all.findIndex((el) => el.closest('[data-who],[data-cut]')), lines = Boolean(s.lines), n = all.length;
  const block = BLOCKS[((seed % 6) + 6) % 6];
  if (pen?.slide) [...svg.querySelectorAll('[data-who],[data-cut]')].filter((el) => !el.parentElement.closest('[data-who],[data-cut]')).forEach((el, k) => { const p = max(0, min(1, (t0 - 0.12 - k * 0.13) / 0.38)), q = 1 - (1 - p) ** 3, side = (k + seed) % 2 ? 1 : -1; el.style.translate = `${(side * (1 - q) * 900).toFixed(1)}px ${((1 - q) * 120).toFixed(1)}px`; });
  all.forEach((el, i) => {
    if (el.closest('[data-keep]')) return;
    if (el.tagName === 'stop') { const c = el.getAttribute('stop-color'); if (c?.startsWith('#')) el.style.stopColor = lines ? s.back : id === 'vox' ? mix(block, '#fffaf0', hsl(c).l * 0.3) : recolour(id, c, true); return; }
    const fill = own(el, 'fill', svg) ?? '#000', stroke = own(el, 'stroke', svg), size = Number(own(el, 'stroke-width', svg) ?? 1), wide = el.tagName !== 'text' && (Number(el.getAttribute('width')) >= 1000 || el.getBBox().width > 720), sticker = el.closest('[data-cut]'), far = !sticker && !el.closest('[data-who]') && (wide || (first > 0 && i < first && el.getBBox().width > 420)), see = seen(el, svg);
    const solid = fill !== 'none', st = el.style;
    if (pen?.alone && (wide || el.closest('[data-far]')) && !sticker && !el.closest('[data-who]')) { st.display = 'none'; return; }
    if (id === 'vox' && sticker && /^#fff/i.test(fill)) { st.fill = '#fffdf7'; if (stroke?.startsWith('#')) st.stroke = '#fffdf7'; return; }
    if (!lines) {
      if (solid && fill.startsWith('#')) st.fill = id === 'vox' && !pen?.alone && far && Number(el.getAttribute('width')) >= 1000 ? mix(block, '#33281a', el.getAttribute('y') ? 0.14 : 0) : recolour(id, fill, far);
      if (stroke?.startsWith('#')) st.stroke = recolour(id, stroke, far);
      if (id === 'clay') st.filter = see < 0.3 ? 'none' : solid ? 'url(#lump)' : 'url(#lumpline)';
      if (id === 'crayon' && solid && !stroke && see > 0.55 && el.tagName !== 'text' && !fill.startsWith('url') && !(sticker && fill === '#fff')) { st.stroke = mix(st.fill.startsWith('#') ? st.fill : recolour(id, fill.startsWith('#') ? fill : '#888888', far), '#2c2433', 0.42); st.strokeWidth = 6; st.vectorEffect = 'non-scaling-stroke'; st.strokeLinejoin = 'round'; }
      if (id === 'stick' && solid && !stroke && see > 0.55 && el.tagName !== 'text' && !fill.startsWith('url') && !(sticker && fill === '#fff')) { st.stroke = s.ink; st.strokeWidth = far ? 5 : 7; st.vectorEffect = 'non-scaling-stroke'; st.strokeLinejoin = 'round'; }
      return;
    }
    if (see < 0.55 || (fill.startsWith('rgba') && !stroke)) { st.display = 'none'; return; }
    if (fill.startsWith('url')) { st.fill = s.back; return; }
    const base = fill.startsWith('#') ? fill : stroke?.startsWith('#') ? stroke : '#000000', q = hsl(base), f = family(q);
    let c = id === 'board' ? (far ? '#9aa1b0' : MARKER[f]) : id === 'chalk' ? (far ? '#8aa396' : CHALKS[f]) : far ? '#77737c' : f !== 'grey' && q.d > 0.25 && (sticker || f === 'yellow' || f === 'orange') ? '#ffb52e' : '#f7f4ec';
    if (el.tagName === 'text') { st.fill = c; return; }
    if (sticker && fill === '#fff' && stroke === '#fff') { st.stroke = s.back; st.fill = solid ? s.back : 'none'; return; } // the white edge hides what is behind
    const p = s.draws ? max(0, min(1, (t - (i / n) * 0.75) / 0.4)) : 1, plain = solid && !stroke;
    st.stroke = c; st.fill = solid && p > 0.6 ? (id !== 'line' && !far && !wide && f !== 'grey' && see > 0.9 ? mix(c, s.back, 0.8) : s.back) : 'none'; st.strokeLinejoin = st.strokeLinecap = 'round';
    if (plain || size > 12) { st.strokeWidth = far ? 3 : 5; st.vectorEffect = 'non-scaling-stroke'; }
    const dashed = own(el, 'stroke-dasharray', svg); if (dashed === null) { if (p < 1) { if (hand && p > 0) try { const m = svg.getCTM().inverse().multiply(el.getCTM()), q = el.getPointAtLength(p * el.getTotalLength()).matrixTransform(m); tips.push([q.x, q.y]); } catch { /* no line to follow */ } el.setAttribute('pathLength', '1'); st.strokeDasharray = `${p} 2`; st.visibility = p > 0 ? 'visible' : 'hidden'; } else { el.removeAttribute('pathLength'); st.strokeDasharray = 'none'; st.visibility = 'visible'; } }
  });
  return tips;
}

/** A hand with a marker; the tip of the marker is at 0,0. */
export const Hand = ({ ink = '#1f5fc4' }) => <g strokeLinejoin="round" strokeLinecap="round">
  <g opacity={0.16} transform="translate(26 30)"><path d="M0 0 L52 74 L120 60 L330 330 L520 640 L330 760 L120 300 L60 210z" fill="#1b2140" /></g>
  <path d="M190 236 L470 900 L760 760 L330 200z" fill="#33507f" stroke="#1d2f50" strokeWidth={7} /><path d="M176 262 L216 344 L380 262 L336 176z" fill="#f4f6fa" stroke="#1d2f50" strokeWidth={6} />
  <path d="M96 128 Q150 70 214 92 Q300 118 344 188 L204 292 Q138 262 112 210z" fill="#c98a62" stroke="#5b3422" strokeWidth={7} />
  <g transform="rotate(36)"><path d="M0 0 L22 -13 V13z" fill={ink} stroke="#262a36" strokeWidth={4} /><rect x={22} y={-19} width={36} height={38} rx={6} fill="#262a36" /><rect x={58} y={-24} width={206} height={48} rx={14} fill="#fff" stroke="#262a36" strokeWidth={6} /><rect x={190} y={-24} width={74} height={48} rx={14} fill={ink} stroke="#262a36" strokeWidth={6} /></g>
  <path d="M84 96 Q104 66 136 74 Q170 86 158 118 Q144 146 108 138 Q80 124 84 96z" fill="#d99a70" stroke="#5b3422" strokeWidth={6} /><path d="M94 150 Q118 128 150 142 Q180 160 162 188 Q136 206 108 188z" fill="#d99a70" stroke="#5b3422" strokeWidth={6} /><path d="M112 206 Q140 184 172 200 Q196 220 176 244 Q150 256 126 238z" fill="#d1906a" stroke="#5b3422" strokeWidth={6} />
</g>;
const DOTS = <><feFlood x="0" y="0" width="4" height="4" floodColor="#fff" result="d" /><feMerge x="0" y="0" width="9" height="9" result="cell"><feMergeNode in="d" /></feMerge><feTile in="cell" result="tiles" /><feGaussianBlur in="tiles" stdDeviation="1.9" result="soft0" /><feColorMatrix in="soft0" type="matrix" values="0 0 0 2.4 0  0 0 0 2.4 0  0 0 0 2.4 0  0 0 0 0 1" result="grid" /></>;
const EDGE = <><feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 9 -7" result="solid" /><feMorphology in="solid" operator="dilate" radius="6" result="big" /><feFlood floodColor="#fffdf7" /><feComposite in2="big" operator="in" result="edge" /><feGaussianBlur in="big" stdDeviation="10" /><feOffset dx="13" dy="18" /><feColorMatrix type="matrix" values="0 0 0 0 .14  0 0 0 0 .1  0 0 0 0 .05  0 0 0 .5 0" result="shade" /></>;
const Effects = ({ id, t }) => {
  const s = FLAT_SKINS[id];
  return <defs>
    {s.wobble ? <filter id="wobble" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="1" seed={1 + (floor(t * 5) % 3)} /><feDisplacementMap in="SourceGraphic" scale={s.wobble * 2.2} xChannelSelector="R" yChannelSelector="G" /></filter> : null}
    {id === 'vox' ? <>
      {/* Printed dots: a grid of soft spots is laid on the greys, and only what is dark enough keeps its ink. */}
      <filter id="cutout" x="-20%" y="-20%" width="150%" height="140%" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values=".5 .62 .2 0 -.16  .5 .62 .2 0 -.16  .5 .62 .2 0 -.16  0 0 0 1 0" result="grey" />{DOTS}
        <feComposite in="grey" in2="grid" operator="arithmetic" k2="4.6" k3="-3.6" k4="0" result="hard" /><feColorMatrix in="hard" type="matrix" values=".84 0 0 0 .13  0 .83 0 0 .125  0 0 .8 0 .12  0 0 0 0 1" result="ink" /><feComposite in="grey" in2="ink" operator="arithmetic" k2=".5" k3=".5" result="soft" /><feComposite in="soft" in2="SourceAlpha" operator="in" result="print" />{EDGE}<feMerge><feMergeNode in="shade" /><feMergeNode in="edge" /><feMergeNode in="print" /></feMerge></filter>
      <filter id="sticker" x="-20%" y="-20%" width="150%" height="140%" colorInterpolationFilters="sRGB">{DOTS}
        <feColorMatrix in="grid" type="matrix" values="-1 0 0 0 1.32  0 -1 0 0 1.3  0 0 -1 0 1.26  0 0 0 0 1" result="spots" /><feBlend in="SourceGraphic" in2="spots" mode="multiply" result="p" /><feComposite in="p" in2="SourceAlpha" operator="in" result="print" />{EDGE}<feMerge><feMergeNode in="shade" /><feMergeNode in="edge" /><feMergeNode in="print" /></feMerge></filter>
      <filter id="lift" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">{EDGE}<feMerge><feMergeNode in="shade" /><feMergeNode in="edge" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </> : null}
    {id === 'kurzgesagt' ? <filter id="rim" x="-10%" y="-10%" width="120%" height="120%"><feOffset in="SourceAlpha" dx="-6" dy="4" result="a" /><feComposite in="SourceAlpha" in2="a" operator="out" result="r" /><feFlood floodColor="#ffe9c4" floodOpacity=".55" /><feComposite in2="r" operator="in" result="lit" /><feOffset in="SourceAlpha" dx="17" dy="-3" result="b" /><feComposite in="SourceAlpha" in2="b" operator="out" result="q" /><feFlood floodColor="#1a1050" floodOpacity=".3" /><feComposite in2="q" operator="in" result="dark" /><feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="dark" /><feMergeNode in="lit" /></feMerge></filter> : null}
    {id === 'kurzgesagt' ? <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceGraphic" stdDeviation="26" /><feColorMatrix type="matrix" values="1 0 0 0 .1  0 1 0 0 .04  0 0 1 0 .16  0 0 0 .55 0" /><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter> : null}
    {CRAFTS[id]?.(t) ?? null}
  </defs>;
};
const ALL = { x: '-10%', y: '-10%', width: '120%', height: '120%', colorInterpolationFilters: 'sRGB' }, boil = (t, per = 5, n = 3) => floor(t * per) % n;
/** What makes each handmade look: grain of paper, chalk dust, wax, big pixels, light on clay. */
const CRAFTS = {
  papercut: () => <filter id="cut" {...ALL}><feTurbulence type="fractalNoise" baseFrequency=".32 .4" numOctaves="3" seed="4" /><feColorMatrix type="matrix" values=".42 0 0 0 .72  .42 0 0 0 .71  .42 0 0 0 .69  0 0 0 0 1" result="grain" /><feBlend in="SourceGraphic" in2="grain" mode="multiply" /><feComposite in2="SourceAlpha" operator="in" result="p" /><feOffset in="SourceAlpha" dx="-2.500" dy="-3" result="up" /><feComposite in="SourceAlpha" in2="up" operator="out" result="rim" /><feFlood floodColor="#fffaf0" floodOpacity=".45" /><feComposite in2="rim" operator="in" result="lit" /><feGaussianBlur in="SourceAlpha" stdDeviation="9" /><feOffset dx="10" dy="14" /><feColorMatrix type="matrix" values="0 0 0 0 .16  0 0 0 0 .1  0 0 0 0 .05  0 0 0 .5 0" result="far" /><feGaussianBlur in="SourceAlpha" stdDeviation="2" /><feOffset dx="3" dy="4" /><feColorMatrix type="matrix" values="0 0 0 0 .16  0 0 0 0 .1  0 0 0 0 .05  0 0 0 .45 0" result="near" /><feMerge><feMergeNode in="far" /><feMergeNode in="near" /><feMergeNode in="p" /><feMergeNode in="lit" /></feMerge></filter>,
  chalk: (t) => <filter id="dust" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="2" seed={3 + boil(t)} /><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  7 0 0 0 -2.6" result="m" /><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed={11 + boil(t)} result="w" /><feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G" result="d" /><feComposite in="d" in2="m" operator="in" result="c" /><feGaussianBlur in="d" stdDeviation="8" /><feComponentTransfer result="haze"><feFuncA type="linear" slope=".3" /></feComponentTransfer><feMerge><feMergeNode in="haze" /><feMergeNode in="c" /></feMerge></filter>,
  crayon: (t) => <filter id="wax" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed={5 + boil(t, 4)} result="w" /><feDisplacementMap in="SourceGraphic" in2="w" scale="11" xChannelSelector="R" yChannelSelector="G" result="d" /><feTurbulence type="fractalNoise" baseFrequency=".055 .34" numOctaves="3" seed={8 + boil(t, 4)} /><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5.5 0 0 0 -1.75" result="m" /><feComposite in="d" in2="m" operator="in" result="c" /><feComponentTransfer in="d" result="thin"><feFuncA type="linear" slope=".5" /></feComponentTransfer><feMerge><feMergeNode in="thin" /><feMergeNode in="c" /></feMerge></filter>,
  redpaper: () => <filter id="fold" {...ALL}><feMorphology in="SourceAlpha" operator="dilate" radius="3" result="b" /><feFlood floodColor="#97151a" /><feComposite in2="b" operator="in" result="line" /><feGaussianBlur in="b" stdDeviation="6" /><feOffset dx="7" dy="10" /><feColorMatrix type="matrix" values="0 0 0 0 .32  0 0 0 0 .05  0 0 0 0 .03  0 0 0 .5 0" result="s" /><feTurbulence type="fractalNoise" baseFrequency=".3" numOctaves="2" seed="9" /><feColorMatrix type="matrix" values=".34 0 0 0 .8  .34 0 0 0 .79  .34 0 0 0 .78  0 0 0 0 1" result="g" /><feBlend in="SourceGraphic" in2="g" mode="multiply" /><feComposite in2="SourceAlpha" operator="in" result="p" /><feMerge><feMergeNode in="s" /><feMergeNode in="line" /><feMergeNode in="p" /></feMerge></filter>,
  shadow: () => <filter id="screen" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="b" /><feGaussianBlur in="SourceAlpha" stdDeviation="16" /><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .06  0 0 0 0 0  0 0 0 .5 0" result="h" /><feMerge><feMergeNode in="h" /><feMergeNode in="b" /></feMerge></filter>,
  // One spot in every 9 by 9 is kept and grown to fill its square; the colours fall on a few steps.
  pixel: () => <filter id="blocks" filterUnits="userSpaceOnUse" x="-450" y="-450" width="1980" height="2790" colorInterpolationFilters="sRGB"><feFlood x="-446" y="-446" width="1" height="1" floodColor="#000" /><feOffset x="-450" y="-450" width="9" height="9" /><feTile result="spots" /><feComposite in="SourceGraphic" in2="spots" operator="in" /><feMorphology operator="dilate" radius="4" /><feComponentTransfer><feFuncR type="discrete" tableValues="0 .16 .33 .5 .66 .83 1" /><feFuncG type="discrete" tableValues="0 .16 .33 .5 .66 .83 1" /><feFuncB type="discrete" tableValues="0 .16 .33 .5 .66 .83 1" /><feFuncA type="discrete" tableValues="0 1" /></feComponentTransfer></filter>,
  // Every piece is lit on its own, so that cost is kept small; the uneven edges and finger marks lie once over the whole figure.
  clay: (t) => <>{[['lump', '-.12', '-.12', '1.24', '1.24'], ['lumpline', '-1', '-.3', '3', '1.6']].map(([id, x, y, width, height]) => <filter key={id} {...{ id, x, y, width, height }} colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="8" /><feDiffuseLighting surfaceScale="15" diffuseConstant="1.18" lightingColor="#fff6ea" result="l"><feDistantLight azimuth="235" elevation="54" /></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1="1.08" k2=".08" result="lit" /><feComposite in="lit" in2="SourceAlpha" operator="in" /></filter>)}
    <filter id="knead" {...ALL}><feTurbulence type="fractalNoise" baseFrequency=".016" numOctaves="2" seed={2 + boil(t, 4)} result="w" /><feDisplacementMap in="SourceGraphic" in2="w" scale="11" xChannelSelector="R" yChannelSelector="G" result="d" /><feTurbulence type="fractalNoise" baseFrequency=".04 .05" numOctaves="2" seed="6" /><feDiffuseLighting surfaceScale="1.7" diffuseConstant="1.2" lightingColor="#fff"><feDistantLight azimuth="235" elevation="58" /></feDiffuseLighting><feBlend in="d" mode="multiply" /><feComposite in2="d" operator="in" result="body" /><feGaussianBlur in="d" stdDeviation="6" /><feOffset dx="6" dy="9" /><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .08  0 0 0 0 .04  0 0 0 .4 0" result="s" /><feMerge><feMergeNode in="s" /><feMergeNode in="body" /></feMerge></filter></>,
};
/** The effect that lies over the whole drawing. */
const OVER = { papercut: 'cut', redpaper: 'fold', chalk: 'dust', crayon: 'wax', shadow: 'screen', pixel: 'blocks', clay: 'knead' };
const STARS = Array.from({ length: 54 }, (_, i) => { const r = (k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); }; return [r(1) * 1080, r(2) * 1000, 2 + r(3) ** 3 * 7, r(4) * 6, i % 5]; });
const RULES = { papercut: '.look-papercut :is([data-who],[data-cut]) :is(path,rect,circle,ellipse,polygon){filter:drop-shadow(1px 3px 2px rgba(50,26,6,.34))}', vox: '.look-vox [data-who]{filter:url(#cutout)}.look-vox [data-cut]{filter:url(#sticker)}', kurzgesagt: '.look-kurzgesagt [data-who]{filter:url(#rim)}.look-kurzgesagt [data-cut]{filter:url(#glow)}' };

/** An svg in the look of this video. draw(t) gives the shapes. */
export const Repainted = ({ id, t, since = t, seed = 0, draw, ...svg }) => {
  const ref = useRef(null), s = FLAT_SKINS[id], time = s.fps ? floor(t * s.fps) / s.fps : t, step = floor(time * (s.fps ?? 1));
  const pen = React.useContext(Pencil), hand = useRef(null);
  useLayoutEffect(() => {
    if (!pen?.hand) { repaint(ref.current, id, since, seed, pen); return; }
    // The hand is at the middle of the lines being drawn just before and just after now, so it glides instead of jumping.
    const near = [-0.09, 0.09, 0].flatMap((d) => repaint(ref.current, id, since + d, seed, pen, true)), h = hand.current, n = near.length || 1;
    const x = near.reduce((a, p) => a + p[0], 0) / n, y = near.reduce((a, p) => a + p[1], 0) / n, away = max(0, min(1, (since - pen.seconds) / 0.35));
    h.setAttribute('transform', near.length ? `translate(${x} ${y})` : `translate(${700 + away * 900} ${1150 + away * 500})`); h.style.visibility = away >= 1 ? 'hidden' : 'visible';
  });
  return <svg {...svg} className={`look-${id}`} style={{ ...svg.style, background: pen?.alone ? 'none' : s.back, ...(pen?.alone ? { overflow: 'visible' } : null) }}>
    <Effects id={id} t={time} />{RULES[id] ? <style>{RULES[id]}</style> : null}
    <g ref={ref} className="drawn" filter={OVER[id] ? `url(#${OVER[id]})` : s.wobble ? 'url(#wobble)' : id === 'vox' && pen?.alone ? 'url(#lift)' : undefined} transform={id === 'vox' ? `rotate(${(sin(step * 91.7) * 0.18).toFixed(3)} 540 900)` : undefined}>{draw(time)}</g>
    {pen?.hand ? <g ref={hand} data-keep="1"><Hand /></g> : null}
    {id === 'kurzgesagt' && !pen?.alone ? <g style={{ mixBlendMode: 'lighten' }}>{STARS.map(([x, y, r, q, k], i) => <circle key={i} cx={x} cy={y + sin(t * 0.5 + q) * 5} r={r * (0.8 + sin(t * 2 + q) * 0.25)} fill={['#5b56b8', '#7f74d8', '#4a7fd0', '#b06ad0', '#5b56b8'][k]} />)}</g> : null}
    {id === 'vox' && !pen?.alone ? <g data-keep="1"><defs><pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="6.5" cy="6.5" r="1.9" fill="#3a2d1a" /></pattern><radialGradient id="edges" cx=".5" cy=".42" r=".75"><stop offset=".55" stopColor="#4a3414" stopOpacity="0" /><stop offset="1" stopColor="#4a3414" stopOpacity=".3" /></radialGradient></defs><rect x={-60} y={-60} width={1200} height={2040} fill="url(#dots)" opacity={0.1} /><path d="M-10 640 H1100 M360 -10 V1940 M724 -10 V1940" stroke="#6b5430" strokeOpacity={0.13} strokeWidth={3} /><path d="M-10 644 H1100 M364 -10 V1940 M728 -10 V1940" stroke="#fffaf0" strokeOpacity={0.35} strokeWidth={3} /><rect width={1080} height={1920} fill="url(#edges)" /></g> : null}
  </svg>;
};

/** What lies under the words at the bottom. */
export const FOOT = {
  papercut: 'linear-gradient(180deg, rgba(239,227,203,0) 62%, rgba(239,227,203,.9) 70%, #efe3cb 100%)', chalk: 'linear-gradient(180deg, rgba(34,56,47,0) 62%, rgba(34,56,47,.92) 69%, #22382f 100%)', crayon: 'linear-gradient(180deg, rgba(255,253,246,0) 62%, rgba(255,253,246,.94) 69%, #fffdf6 100%)', redpaper: 'linear-gradient(180deg, rgba(248,236,210,0) 62%, rgba(248,236,210,.92) 69%, #f8ecd2 100%)',
  shadow: 'linear-gradient(180deg, rgba(30,10,4,0) 60%, rgba(30,10,4,.8) 70%, rgba(30,10,4,.94) 100%)', pixel: 'linear-gradient(180deg, rgba(16,20,38,0) 62%, rgba(16,20,38,.86) 69%, #101426 100%)', clay: 'linear-gradient(180deg, rgba(74,42,28,0) 62%, rgba(74,42,28,.8) 70%, rgba(74,42,28,.94) 100%)',
  stick: 'linear-gradient(180deg, rgba(251,246,234,0) 62%, rgba(251,246,234,.9) 70%, rgba(251,246,234,.96) 100%)', board: 'linear-gradient(180deg, rgba(253,253,252,0) 62%, rgba(253,253,252,.94) 69%, #fdfdfc 100%)',
  vox: 'linear-gradient(180deg, rgba(236,226,203,0) 62%, rgba(236,226,203,.88) 70%, rgba(236,226,203,.94) 100%)', line: 'linear-gradient(180deg, rgba(18,17,22,0) 62%, rgba(18,17,22,.92) 69%, #121116 100%)', kurzgesagt: 'linear-gradient(180deg, rgba(20,16,66,0) 60%, rgba(20,16,66,.72) 70%, rgba(20,16,66,.9) 100%)',
};
