// Seven handmade ways to tell a story: a paper theatre, a chalkboard, a child's drawing book, red cut paper, shadow puppets, a pixel game and clay.
// The paper rooms and the page turn come from papercut-explainer (MIT), the ideas for the other six from animation-styles (MIT): see skills/README.md.
import React, { useMemo } from 'react';
import { AbsoluteFill, Img } from 'remotion';
import { Pencil } from '../skins2d.jsx';
import { roomOf } from './rooms.js';
import { Crop, Live, cl, fit, go, isCount, isGraph, mix, numberAt, pageAt, rnd, spring } from './common.jsx';
import { all, said, useCells } from './drawn.jsx';

const { sin, cos, min, max, floor, PI, abs } = Math;
const W = 1080, H = 1920, FEET = 1259, ALONE = { alone: true };
const poly = (pts) => (pts.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`);
const steps = (now, n) => floor(now / n) * n;
/** The people and things of a shot without their room, with their feet at `feet`. */
const Pic = ({ c, now, look, feet = 1180, k = 1, pen = ALONE, h = 1300 }) => <Pencil.Provider value={pen}><Crop w={W} h={h} cy={FEET - (feet - h / 2) / k} zoom={k} style={{ overflow: 'visible' }}><Live s={c} now={now} look={look} n={c.n} /></Crop></Pencil.Provider>;
/** A photo, graph or list in a window of w by h. */
const Pane = ({ c, now, look, w = 860, h = 860 }) => <Pencil.Provider value={null}><Crop w={w} h={h} cy={860} zoom={isGraph(c.visual) ? 0.97 : 1.1}><Live s={c} now={now} look={look} n={c.n} /></Crop></Pencil.Provider>;
const countOf = (c, now) => (isCount(c.visual) ? numberAt(c.visual, now - c.from, c.frames) : null);
/** Which picture is on, and how far the change to it has come. */
const useTurn = (part, now, len) => { const [cells, i] = useCells(part, now), p = i ? cl((now - cells[i].from) / len) : 1; return { cells, i, c: cells[i], old: p < 1 ? cells[i - 1] : null, p }; };
const Words = ({ page, now, top = 1300, h = 235, big = 82, room = 900, style, word }) => (page ? <div style={{ position: 'absolute', left: 60, right: 60, top, height: h, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: '0 30px', fontSize: fit(all(page), room, big, 2), lineHeight: 1.32, fontWeight: 800, ...style }}>{page.words.map((w, q) => { const s = word(said(page, now, q), now >= w.from - 2, w, q); return <span key={q} style={s.style}>{s.child ?? w.text}</span>; })}</div> : null);

// ---------------- Paper theatre: rooms of cut paper. A page turns, a sheet tears or a strip of tape is pulled between two pictures. ----------------
const KRAFT = '#cdb58c', SHEET = '#f7efdf', DARK = '#33281c';
const Tape = ({ x, y, r = 0, w = 190 }) => <div style={{ position: 'absolute', left: x - w / 2, top: y - 27, width: w, height: 54, transform: `rotate(${r}deg)`, background: 'rgba(226,205,142,.88)', boxShadow: '2px 5px 7px rgba(40,24,6,.28)', clipPath: 'polygon(0 0, 3% 12%, 0 25%, 3% 38%, 0 50%, 3% 62%, 0 75%, 3% 88%, 0 100%, 100% 100%, 97% 88%, 100% 75%, 97% 62%, 100% 50%, 97% 38%, 100% 25%, 97% 12%, 100% 0)' }} />;
const TORN = Array.from({ length: 41 }, (_, k) => [k * 27, 10 + rnd(k, 7) * 20 + sin(k / 3.1) * 8]);
const PaperScene = ({ c, now, look }) => {
  const f = now - c.from, v = c.visual, num = countOf(c, now), scene = v.type === 'scene', room = roomOf(v, c.n), up = spring(f, 2, 13), slow = cl(f / max(60, c.frames)), title = c.title && !num;
  return <AbsoluteFill style={{ background: KRAFT, overflow: 'hidden' }}>
    <Img src={room.src} style={{ position: 'absolute', left: 0, top: 1196 - room.floor, width: W, height: H, transform: `scale(${1.05 + slow * 0.05})`, transformOrigin: `540px ${room.floor}px`, filter: scene ? 'none' : 'blur(9px) brightness(.8)' }} />
    {scene ? <><div style={{ position: 'absolute', left: 150, top: 1146, width: 780, height: 76, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(30,16,4,.42), rgba(30,16,4,0))' }} /><div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '540px 1190px', transform: `scale(${mix(0.86, 1, up) * (1 + slow * 0.03)}, ${mix(0.2, 1, up) * (1 + slow * 0.03)})`, opacity: go(f, 0, 3) }}><Pic c={c} now={now} look={look} feet={1186} k={0.97} /></div></>
      : <div style={{ position: 'absolute', left: 90, top: 190, width: 900, height: 900, transform: `translateY(${(1 - up) * -240}px) rotate(${(rnd(c.n, 4) - 0.5) * 4 + (1 - up) * 7}deg)` }}><div style={{ position: 'absolute', inset: 0, background: SHEET, boxShadow: '4px 6px 6px rgba(40,24,6,.3), 16px 26px 34px rgba(40,24,6,.4)', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: DARK }}>{num ? <><div style={{ fontSize: fit(num.before + num.last, 780, 430), lineHeight: 1.02, fontWeight: 800, letterSpacing: -6 }}>{num.before}{num.number}</div><div style={{ marginTop: 26, padding: '2px 44px 10px', background: look.accent, color: look.on, fontSize: 108, lineHeight: 1.28, fontWeight: 800, transform: 'rotate(-2deg)', boxShadow: '5px 8px 8px rgba(40,24,6,.3)' }}>{num.unit}</div></> : <Pane c={c} now={now} look={{ ...look, ink: DARK, card: '#dccfb2' }} w={856} h={856} />}</div><Tape x={110} y={10} r={-34} /><Tape x={792} y={12} r={31} /></div>}
    {title ? <div style={{ position: 'absolute', left: 0, right: 0, top: 176, textAlign: 'center', transform: `rotate(${c.n % 2 ? -2 : 1.8}deg) scale(${spring(f, 9, 9)})` }}><span style={{ display: 'inline-block', background: SHEET, color: DARK, padding: '4px 40px 10px', fontSize: fit(c.title, 760, 78), lineHeight: 1.34, fontWeight: 800, boxShadow: '4px 6px 5px rgba(40,24,6,.3), 12px 18px 22px rgba(40,24,6,.3)' }}>{c.title}</span></div> : null}
  </AbsoluteFill>;
};
/** The part of the page on one side of the line n·p = d. */
const half = (list, n, d, keep) => { const val = (p) => keep * (p[0] * n[0] + p[1] * n[1] - d), out = []; list.forEach((a, i) => { const b = list[(i + 1) % list.length], va = val(a), vb = val(b); if (va >= 0) out.push(a); if ((va >= 0) !== (vb >= 0)) { const t = va / (va - vb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return out; };
const PAGE = [[0, 0], [W, 0], [W, H], [0, H]], RIP = Array.from({ length: 98 }, (_, k) => [540 + sin(k / 11) * 34 + sin(k / 3.4) * 12 + (rnd(k, 3) - 0.5) * 20, k * 20 - 10]);
/** The old sheet leaving. kind 0: the page turns over its corner. 1: it is torn in two. 2: tape is pulled and it falls. */
const Leaving = ({ kind, p, children }) => {
  if (kind === 1) { const q = max(0, (p - 0.1) / 0.9) ** 1.8, tip = cl(p / 0.3) * (H + 80);
    return [-1, 1].map((side) => { const line = RIP.map(([x, y]) => [x + (y < tip ? side * 1 : 0), y]), far = side < 0 ? -40 : W + 40; return <AbsoluteFill key={side} style={{ transformOrigin: `540px ${H}px`, transform: `translate(${side * q * 260}px, ${q * 1500}px) rotate(${side * q * 30}deg)`, filter: 'drop-shadow(0 12px 16px rgba(30,16,2,.45))' }}><AbsoluteFill style={{ clipPath: poly([[far, -40], ...line.map(([x, y]) => [x - side * 15, y]), [far, H + 40]]), background: '#fffaf0' }} /><AbsoluteFill style={{ clipPath: poly([[far, -40], ...line, [far, H + 40]]) }}>{children}</AbsoluteFill></AbsoluteFill>; }); }
  if (kind === 2) { const q = max(0, (p - 0.28) / 0.72) ** 2; return <AbsoluteFill style={{ transformOrigin: '1000px 120px', transform: `translateY(${q * 2050}px) rotate(${go(p, 0.12, 0.4) * -5 - q * 14}deg)`, boxShadow: '0 18px 40px rgba(30,16,2,.5)' }}>{children}</AbsoluteFill>; }
  const e = 0.05 + 0.95 * p ** 1.35, a = ((34 * (1 - 0.6 * e)) * PI) / 180, n = [cos(a), sin(a)], dots = PAGE.map(([x, y]) => x * n[0] + y * n[1]), hi = max(...dots), lo = min(...dots), d = hi - (hi - lo) * min(1, e * 1.05);
  const front = half(PAGE, n, d, -1), flap = half(PAGE, n, d, 1).map(([x, y]) => { const k = 2 * (x * n[0] + y * n[1] - d); return [x - k * n[0], y - k * n[1]]; }), deg = 270 + (a * 180) / PI, L = abs(W * sin((deg * PI) / 180)) + abs(H * cos((deg * PI) / 180)), at = -d + 540 * n[0] + 960 * n[1] + L / 2;
  return <AbsoluteFill style={{ filter: 'drop-shadow(12px 10px 18px rgba(20,10,0,.45))' }}><AbsoluteFill style={{ clipPath: poly(front) }}>{children}</AbsoluteFill><AbsoluteFill style={{ filter: 'drop-shadow(-4px 6px 10px rgba(20,10,0,.45))' }}><AbsoluteFill style={{ clipPath: poly(flap), background: `linear-gradient(${deg}deg, #9c8868 ${at}px, #fffaf0 ${at + 10}px, #efe4cd ${at + 60}px, #fffdf6 ${at + 120}px, #e9dcc2 ${at + 420}px)` }} /></AbsoluteFill></AbsoluteFill>;
};
export const Paper = ({ part, look, now: real }) => {
  const now = steps(real, 2), { c, old, p, i } = useTurn(part, real, 15), page = pageAt(part.captions, real);
  return <AbsoluteFill style={{ background: KRAFT }}>
    <PaperScene c={c} now={now} look={look} />
    {old ? <Leaving kind={i % 3} p={p}><PaperScene c={old} now={old.from + old.frames - 1} look={look} /></Leaving> : null}
    <svg width={W} height={H} style={{ position: 'absolute', filter: 'drop-shadow(0 -7px 10px rgba(40,24,6,.36))' }}><path d={`M0 ${H} V1236 ${TORN.map(([x, y]) => `L${x} ${1226 + y}`).join(' ')} V${H}z`} fill="#fffaf0" /><path d={`M0 ${H} V1250 ${TORN.map(([x, y], k) => `L${x} ${1240 + y + rnd(k, 9) * 9}`).join(' ')} V${H}z`} fill="#efe3cb" /></svg>
    <Words page={page} now={real} top={1292} h={245} big={86} word={(on, was) => ({ style: { color: DARK, opacity: was ? 1 : 0.34, padding: '0 14px', margin: '0 -14px', background: on ? `linear-gradient(${look.accent}, ${look.accent}) 0 62%/100% 66% no-repeat` : 'none', ...(on && { color: look.on }) } })} />
  </AbsoluteFill>;
};

// ---------------- Chalkboard: every picture is drawn in chalk, and a duster wipes it away for the next one. ----------------
const SMEARS = 'M60 420 Q360 250 700 330 T1040 270 M40 820 Q420 690 760 790 T1060 700 M90 1130 Q400 1040 640 1110 T1010 1040 M200 620 Q460 560 820 600';
const useChalk = (c) => useMemo(() => ({ alone: true, seconds: min(1.7, max(0.6, (c.frames / 30) * 0.5)) }), [c]);
const ChalkPic = ({ c, now, look }) => { const pen = useChalk(c), num = countOf(c, now), v = c.visual;
  return <>{v.type === 'scene' ? <Pic c={c} now={now} look={look} feet={1080} k={0.94} pen={pen} /> : num ? <div style={{ position: 'absolute', left: 80, right: 80, top: 330, height: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#f4f1e6', filter: 'url(#chalkwords)' }}><div style={{ fontSize: fit(num.before + num.last, 820, 430), lineHeight: 1, fontWeight: 800 }}>{num.before}{num.number}</div><svg width={700} height={40}><path d="M10 22 Q250 4 690 18" fill="none" stroke="#ffe27a" strokeWidth={14} strokeLinecap="round" pathLength={1} strokeDasharray={`${num.e} 2`} /></svg><div style={{ fontSize: 112, lineHeight: 1.25, fontWeight: 800, color: '#ffe27a' }}>{num.unit}</div></div>
    : <div style={{ position: 'absolute', left: 100, top: 210, width: 880, height: 860, padding: 12, boxSizing: 'border-box', border: '8px solid #f4f1e6', borderRadius: 10, overflow: 'hidden', background: '#22382f' }}><Pane c={c} now={now} look={{ ...look, bg: ['#22382f', '#2c463b'], card: '#33503f' }} w={840} h={820} /></div>}
    {c.title && !num ? <div style={{ position: 'absolute', left: 60, right: 60, top: 1104, textAlign: 'center', fontSize: fit(c.title, 800, 74), lineHeight: 1.25, fontWeight: 800, color: '#ffe27a', filter: 'url(#chalkwords)', opacity: go(now - c.from, 10, 16) }}>{c.title}</div> : null}</>; };
export const Chalk = ({ part, look, now }) => {
  const { c, old, p, i } = useTurn(part, now, 13), page = pageAt(part.captions, now), x = -260 + p * 1600, back = i % 2 ? -1 : 1, at = back > 0 ? x : W - x;
  return <AbsoluteFill style={{ background: '#22382f', overflow: 'hidden' }}>
    <svg width={0} height={0} style={{ position: 'absolute' }}><filter id="chalkwords" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="5" /><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.6 0 0 0 -.62" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter></svg>
    <svg width={W} height={H} style={{ position: 'absolute' }}><g filter="blur(26px)"><path d={SMEARS} fill="none" stroke="#dfeee4" strokeOpacity={0.09} strokeWidth={90} strokeLinecap="round" /></g></svg>
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 38%, rgba(255,255,255,.07), rgba(0,0,0,0) 50%, rgba(0,0,0,.34))' }} />
    <AbsoluteFill style={old ? { clipPath: back > 0 ? `inset(0 ${max(0, W - at + 90)}px 0 0)` : `inset(0 0 0 ${max(0, at + 90)}px)` } : undefined}><ChalkPic c={c} now={now} look={look} /></AbsoluteFill>
    {old ? <><AbsoluteFill style={{ clipPath: back > 0 ? `inset(0 0 0 ${max(0, at)}px)` : `inset(0 ${max(0, W - at)}px 0 0)` }}><ChalkPic c={old} now={old.from + old.frames - 1} look={look} /></AbsoluteFill>
      <div style={{ position: 'absolute', left: at - 210, top: 120, width: 420, height: 1090, background: 'linear-gradient(90deg, rgba(223,238,228,0), rgba(223,238,228,.26), rgba(223,238,228,0))', filter: 'blur(14px)' }} />
      <div style={{ position: 'absolute', left: at - 92, top: 560 + sin(p * PI * 5) * 420, width: 184, height: 330, borderRadius: 26, background: 'linear-gradient(90deg, #6d4526, #a06b3d 42%, #7c5130)', boxShadow: '0 0 0 14px #e8e2d2, 16px 26px 30px rgba(0,0,0,.45)' }} /></> : null}
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1236, height: 34, background: 'linear-gradient(#a8713f, #6d4323)', boxShadow: '0 12px 18px rgba(0,0,0,.45)' }} />
    {[[150, '#f4f1e6', 96], [270, '#ffe27a', 74], [842, '#ff9d93', 88]].map(([l, col, w]) => <div key={l} style={{ position: 'absolute', left: l, top: 1219, width: w, height: 19, borderRadius: 9, background: `linear-gradient(#fff8, #0000 45%, #0003), ${col}` }} />)}
    <AbsoluteFill style={{ top: 1270, height: 650, background: 'linear-gradient(#1b2d26, #15241e)' }} />
    <Words page={page} now={now} top={1300} h={235} style={{ color: '#f4f1e6', filter: 'url(#chalkwords)' }} big={88} word={(on, was) => ({ style: { position: 'relative', opacity: was ? 1 : 0.32, color: on ? '#ffe27a' : '#f4f1e6', borderBottom: `9px solid ${on ? '#ffe27a' : 'transparent'}`, borderRadius: 6 } })} />
  </AbsoluteFill>;
};

// ---------------- Crayon: a child's drawing book. Every picture is a page, and the pages are turned. ----------------
const WAXES = ['#e23a34', '#3278cf', '#45a349', '#8d51b8', '#ee8433'];
const scrib = (x, y, w, h, n, k) => Array.from({ length: n }, (_, i) => `${i ? 'L' : 'M'}${(x + (i / n) * w + (rnd(i, k) - 0.5) * 16).toFixed(0)} ${(i % 2 ? y : y + h) + (rnd(i, k + 3) - 0.5) * 26}`).join(' ');
const CrayonPage = ({ c, now, look }) => { const num = countOf(c, now), v = c.visual, f = now - c.from, hue = WAXES[c.n % 5], sky = go(f, 0, 14), wax = Math.floor(now / 8) % 3;
  return <AbsoluteFill style={{ background: '#fffdf6', overflow: 'hidden' }}>
    <svg width={W} height={H} style={{ position: 'absolute' }}><defs><filter id="waxy" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".05 .3" numOctaves="3" seed={3 + wax} /><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 0 0 0 -1.9" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter></defs>
      <g filter="url(#waxy)" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={26}><path d={scrib(70, 150, 960, 210, 46, c.n)} stroke="#8ec5f2" pathLength={1} strokeDasharray={`${sky} 2`} /><path d={scrib(40, 1128, 1010, 86, 74, c.n + 9)} stroke="#5cb84f" pathLength={1} strokeDasharray={`${sky} 2`} />
        <circle cx={c.n % 2 ? 900 : 190} cy={300} r={74} fill="#f8c926" stroke="#ee8433" strokeWidth={12} />{Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * 2 * PI + wax * 0.06, x = c.n % 2 ? 900 : 190; return <path key={k} d={`M${x + cos(a) * 104} ${300 + sin(a) * 104} L${x + cos(a) * 150} ${300 + sin(a) * 150}`} stroke="#ee8433" strokeWidth={15} />; })}</g></svg>
    {v.type === 'scene' ? <Pic c={c} now={now} look={look} feet={1165} k={0.95} /> : num ? <div style={{ position: 'absolute', left: 60, right: 60, top: 470, height: 600, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', filter: 'url(#waxy)' }}><div style={{ fontSize: fit(num.before + num.last, 820, 440), lineHeight: 1, fontWeight: 800, color: hue }}>{num.before}{num.number}</div><div style={{ fontSize: 120, lineHeight: 1.3, fontWeight: 800, color: '#3a3742' }}>{num.unit}</div></div>
      : <div style={{ position: 'absolute', left: 110, top: 270, width: 860, height: 830, transform: `rotate(${(rnd(c.n, 2) - 0.5) * 4}deg)`, background: '#fff', boxShadow: '4px 10px 20px rgba(60,40,20,.28)' }}><div style={{ position: 'absolute', inset: 16, overflow: 'hidden' }}><Pane c={c} now={now} look={look} w={828} h={798} /></div><svg width={860} height={830} style={{ position: 'absolute', overflow: 'visible' }}><rect x={6} y={6} width={848} height={818} fill="none" stroke={hue} strokeWidth={22} strokeLinejoin="round" filter="url(#waxy)" /></svg></div>}
    {c.title && !num ? <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center', fontSize: fit(c.title, 700, 92), lineHeight: 1.3, fontWeight: 800, color: hue, WebkitTextStroke: '16px #fffdf6', paintOrder: 'stroke fill', transform: `rotate(-2deg) scale(${spring(f, 8, 9)})` }}>{c.title}</div> : null}
    <div style={{ position: 'absolute', left: 0, top: 0, width: 80, height: 1250, background: 'linear-gradient(90deg, rgba(80,60,40,.2), rgba(80,60,40,0))' }} />
  </AbsoluteFill>; };
export const Crayon = ({ part, look, now: real }) => {
  const now = steps(real, 2), { c, old, p } = useTurn(part, real, 14), page = pageAt(part.captions, real), e = p * p * (3 - 2 * p), turn = -e * 100;
  return <AbsoluteFill style={{ background: '#fffdf6', overflow: 'hidden' }}>
    <CrayonPage c={c} now={now} look={look} />
    {old ? <><AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(60,40,20,${0.4 * (1 - e)}), rgba(60,40,20,0))` }} /><AbsoluteFill style={{ perspective: 2600 }}><AbsoluteFill style={{ transformOrigin: '0 50%', transform: `rotateY(${turn}deg)`, boxShadow: '20px 0 50px rgba(60,40,20,.35)' }}><CrayonPage c={old} now={old.from + old.frames - 1} look={look} /></AbsoluteFill></AbsoluteFill></> : null}
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1240, height: 680, background: '#fffdf6', borderTop: '3px dashed #d9cfc0' }} />
    <Words page={page} now={real} top={1286} h={215} big={92} word={(on, was, w, q) => ({ style: { color: WAXES[(q + floor(page.from / 9)) % 5], opacity: was ? 1 : 0.24, transform: `rotate(${(rnd(q, page.from) - 0.5) * 5}deg) scale(${on ? 1.08 : 1})` } })} />
  </AbsoluteFill>;
};

// ---------------- Red cut paper: a folded sheet opens and the picture is cut out of it. ----------------
const RED = '#c9231f', CREAM = '#fff4dc', LEAVES = Array.from({ length: 16 }, (_, k) => k);
const Lattice = ({ x, y, flip }) => <g transform={`translate(${x} ${y}) scale(${flip})`} fill={RED}><path d="M0 0 H300 V26 H26 V300 H0z" /><path d="M52 52 H230 V72 H72 V230 H52z" /><circle cx={118} cy={118} r={30} /><circle cx={118} cy={118} r={13} fill={CREAM} />{[0, 1, 2].map((k) => <path key={k} d={`M${150 + k * 44} 92 q22 -20 44 0 q-22 20 -44 0z M92 ${150 + k * 44} q-20 22 0 44 q20 -22 0 -44z`} />)}</g>;
const RedPage = ({ c, now, look }) => { const num = countOf(c, now), v = c.visual, f = now - c.from, spin = now * 0.12;
  return <AbsoluteFill style={{ background: '#f8ecd2', overflow: 'hidden' }}>
    <svg width={W} height={H} style={{ position: 'absolute', filter: 'drop-shadow(5px 8px 6px rgba(90,20,10,.35))' }}><Lattice x={36} y={120} flip="1 1" /><Lattice x={1044} y={120} flip="-1 1" /><Lattice x={36} y={1216} flip="1 -1" /><Lattice x={1044} y={1216} flip="-1 -1" />
      <g transform={`rotate(${spin} 540 668)`}>{LEAVES.map((k) => <path key={k} transform={`rotate(${k * 22.5} 540 668)`} d="M540 164 q40 44 0 92 q-40 -48 0 -92z M582 190 q26 10 30 40 q-30 -6 -30 -40z" fill={RED} />)}</g><circle cx={540} cy={668} r={432} fill={RED} /><circle cx={540} cy={668} r={404} fill={CREAM} /><circle cx={540} cy={668} r={384} fill="none" stroke={RED} strokeWidth={6} strokeDasharray="4 20" strokeLinecap="round" /></svg>
    {v.type === 'scene' ? <Pic c={c} now={now} look={look} feet={1062} k={0.86} /> : num ? <div style={{ position: 'absolute', left: 150, right: 150, top: 400, height: 540, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: RED }}><div style={{ fontSize: fit(num.before + num.last, 640, 360), lineHeight: 1, fontWeight: 800 }}>{num.before}{num.number}</div><div style={{ marginTop: 22, fontSize: 96, lineHeight: 1.26, fontWeight: 800, background: RED, color: CREAM, padding: '0 40px 6px' }}>{num.unit}</div></div>
      : <div style={{ position: 'absolute', left: 166, top: 294, width: 748, height: 748, borderRadius: '50%', overflow: 'hidden' }}><Pane c={c} now={now} look={{ ...look, bg: ['#fff4dc', '#f8e3bd'], ink: '#7a1512', card: '#f3cf9c' }} w={748} h={748} /></div>}
    {c.title && !num ? <div style={{ position: 'absolute', left: 0, right: 0, top: 1080, textAlign: 'center' }}><span style={{ display: 'inline-block', background: RED, color: CREAM, fontSize: fit(c.title, 620, 70), lineHeight: 1.34, fontWeight: 800, padding: '4px 54px 10px', clipPath: 'polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%, 4% 50%)', transform: `scaleX(${go(f, 8, 17)})` }}>{c.title}</span></div> : null}
  </AbsoluteFill>; };
export const RedPaper = ({ part, look, now: real }) => {
  const now = steps(real, 2), { c, old, p, i } = useTurn(part, real, 15), page = pageAt(part.captions, real), e = p * p * (3 - 2 * p), a = 90 * (1 - e);
  // The new sheet was folded down the middle: its two halves open like a card over the old one.
  const Side = ({ s }) => <AbsoluteFill style={{ clipPath: s < 0 ? 'inset(0 540px 0 0)' : 'inset(0 0 0 540px)', transformOrigin: '540px 50%', transform: `rotateY(${s * a}deg)` }}><RedPage c={c} now={now} look={look} /><AbsoluteFill style={{ background: `rgba(70,10,4,${0.5 * (1 - e)})` }} /></AbsoluteFill>;
  return <AbsoluteFill style={{ background: '#f8ecd2', overflow: 'hidden' }}>
    {old ? <><RedPage c={old} now={old.from + old.frames - 1} look={look} /><AbsoluteFill style={{ background: `rgba(70,10,4,${0.35 * e})` }} /><AbsoluteFill style={{ perspective: 2400 }}><Side s={-1} /><Side s={1} /></AbsoluteFill></> : <RedPage key={i} c={c} now={now} look={look} />}
    <svg width={W} height={H} style={{ position: 'absolute', filter: 'drop-shadow(0 -6px 8px rgba(90,20,10,.3))' }}><path d={`M0 ${H} V1268 ${Array.from({ length: 18 }, (_, k) => `Q${k * 60 + 30} 1226 ${k * 60 + 60} 1268`).join(' ')} V${H}z`} fill={RED} />{Array.from({ length: 18 }, (_, k) => <circle key={k} cx={k * 60 + 30} cy={1274} r={9} fill={CREAM} />)}</svg>
    <Words page={page} now={real} top={1300} h={235} big={86} word={(on, was) => ({ style: { color: on ? '#ffd873' : CREAM, opacity: was ? 1 : 0.42 } })} />
  </AbsoluteFill>;
};

// ---------------- Shadow puppets: figures on sticks behind a lit cloth. They come up, play and go down again. ----------------
const PuppetPic = ({ c, now, look, y }) => { const num = countOf(c, now), v = c.visual, sway = sin(now / 13 + c.n) * 0.9;
  return <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: 1300, transformOrigin: '540px 1500px', transform: `translateY(${y}px) rotate(${sway + y * 0.004}deg)` }}>
    {v.type === 'scene' ? <><svg width={W} height={1700} style={{ position: 'absolute' }}><path d={`M${430 + sin(c.n) * 60} 900 L400 1690 M${650 + cos(c.n) * 60} 860 L690 1690`} stroke="#1a0a04" strokeWidth={11} strokeLinecap="round" /></svg><Pic c={c} now={now} look={look} feet={1132} k={0.95} /></>
      : <><svg width={W} height={1700} style={{ position: 'absolute' }}><path d="M330 1000 V1690 M750 1000 V1690" stroke="#1a0a04" strokeWidth={14} /></svg><div style={{ position: 'absolute', left: 120, top: 270, width: 840, height: 800, borderRadius: 40, background: '#1a0a04', boxShadow: '0 0 40px rgba(40,12,0,.5)', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#ffcf7a' }}>{num ? <><div style={{ fontSize: fit(num.before + num.last, 700, 380), lineHeight: 1, fontWeight: 800, textShadow: '0 0 40px rgba(255,170,60,.8)' }}>{num.before}{num.number}</div><div style={{ fontSize: 110, lineHeight: 1.3, fontWeight: 800 }}>{num.unit}</div></> : <Pane c={c} now={now} look={{ ...look, bg: ['#2a1207', '#1a0a04'] }} w={800} h={760} />}</div></>}
  </div>; };
export const Shadow = ({ part, look, now }) => {
  const { cells, i, c } = useTurn(part, now, 1), next = cells[i + 1], page = pageAt(part.captions, now), f = now - c.from, first = i === 0, up = first ? go(f, -8, 8) : go(f, 0, 9), down = next ? go(now, next.from - 6, next.from) : 0, dip = max(down, i ? 1 - go(f, 0, 8) : 0), flick = 1 + sin(now / 2.3) * 0.012 + sin(now / 5.1) * 0.018;
  return <AbsoluteFill style={{ background: '#1a0905', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: 1262, overflow: 'hidden', background: `radial-gradient(circle at ${50 + sin(now / 40) * 2}% 52%, #fff0bd 0, #ffd27c 24%, #f0a544 52%, #b95f1c 82%, #6d2f0d 108%)`, filter: `brightness(${flick * (1 - dip * 0.34)})` }}>
      <svg width={W} height={1262} style={{ position: 'absolute' }}><defs><pattern id="cloth" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0 H7 M0 0 V7" stroke="#7a3a0c" strokeOpacity={0.16} strokeWidth={1.4} /></pattern></defs><rect width={W} height={1262} fill="url(#cloth)" /><g fill="#5c2508" opacity={0.42} filter="blur(3px)"><path d="M0 1130 Q160 930 330 1090 T700 1010 T1080 1090 V1262 H0z" /></g></svg>
      <PuppetPic c={c} now={now} look={look} y={(1 - up) * 1150 + down * 1150} />
      <svg width={W} height={1262} style={{ position: 'absolute' }}><g fill="#1a0a04"><path d="M0 1262 V1160 Q140 1118 300 1150 T620 1142 T900 1156 T1080 1132 V1262z" />{Array.from({ length: 24 }, (_, k) => <path key={k} d={`M${k * 46} 1170 q${sin(now / 16 + k) * 7 - 5} -44 ${sin(now / 16 + k) * 11 + 3} -${50 + rnd(k, 2) * 44} q8 40 14 ${70 + rnd(k, 2) * 30}z`} />)}</g></svg>
      {c.title && !countOf(c, now) ? <div style={{ position: 'absolute', left: 0, right: 0, top: 176, textAlign: 'center', fontSize: fit(c.title, 720, 84), lineHeight: 1.3, fontWeight: 800, color: '#2a0f05', opacity: go(f, 10, 18) * (1 - dip), textShadow: '0 0 26px rgba(255,236,180,.9)' }}>{c.title}</div> : null}
    </div>
    {[-1, 1].map((s) => <div key={s} style={{ position: 'absolute', top: -20, [s < 0 ? 'left' : 'right']: -30, width: 118 + sin(now / 30 + s) * 5, height: 1330, background: 'repeating-linear-gradient(90deg, #5d0f12 0 16px, #a3201f 16px 30px, #7a1518 30px 42px)', borderRadius: s < 0 ? '0 0 46px 0' : '0 0 0 46px', boxShadow: '0 0 40px rgba(20,4,0,.7)' }} />)}
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1256, height: 34, background: 'linear-gradient(#a5702c, #573210)', boxShadow: '0 8px 20px rgba(0,0,0,.6)' }} />
    <Words page={page} now={now} top={1306} h={230} big={86} word={(on, was) => ({ style: { color: on ? '#ffe29a' : '#f3b25a', opacity: was ? 1 : 0.4, textShadow: on ? '0 0 34px rgba(255,170,60,.85)' : 'none' } })} />
  </AbsoluteFill>;
};

// ---------------- Pixel game: the story is played in a world of big squares, with a talk box under it. ----------------
const PX = 9, SKIES = [['#5db9f0', '#a7e0ff', '#4f9f46', '#3b7a37', '#8a5a34'], ['#2b2f6b', '#5a4a9c', '#3a6b6b', '#2a4d55', '#4a3a55'], ['#f08a5a', '#ffc98a', '#7a8a3c', '#59682e', '#7a4a30'], ['#6ac8c0', '#c8f2dc', '#5aa05a', '#407a48', '#8a6a3c']];
const blocks = (list, fill, k) => <path key={k} fill={fill} d={list.map(([x, y, w, h]) => `M${x * PX} ${y * PX}h${w * PX}v${h * PX}h${-w * PX}z`).join('')} />;
const CLOUD = [[2, 0, 6, 1], [1, 1, 11, 1], [0, 2, 15, 2], [1, 4, 13, 1]];
const PixelWorld = ({ n, now }) => { const [a, b, g1, g2, dirt] = SKIES[n % 4], t = floor(now / 3), hill = Array.from({ length: 61 }, (_, k) => { const y = 88 + floor(sin(k / 7 + n) * 9 + sin(k / 2.9 + n * 2) * 3); return [k * 2, y, 2, 120 - y]; }), near = Array.from({ length: 61 }, (_, k) => { const y = 106 + floor(sin(k / 5 + n * 3) * 5); return [k * 2, y, 2, 122 - y]; });
  return <svg width={W} height={1270} shapeRendering="crispEdges" style={{ position: 'absolute' }}><rect width={W} height={1270} fill={a} />{[0, 1, 2, 3, 4].map((k) => <rect key={k} y={430 + k * 72} width={W} height={900} fill={b} opacity={0.22} />)}
    {[0, 1, 2, 3].map((k) => blocks(CLOUD.map(([x, y, w, h]) => [((x + k * 41 + floor(t / 4) + n * 17) % 150) - 22, y + 14 + ((k * 13 + n * 5) % 34), w, h]), '#fff', k))}{blocks(hill, g2, 'h')}{blocks(near, g1, 'n')}
    {blocks([[0, 126, 120, 16]], dirt, 'd')}{blocks([[0, 124, 120, 3]], g1, 'g')}{blocks(Array.from({ length: 60 }, (_, k) => [k * 2, 127, 1, 1]), g1, 't')}{blocks(Array.from({ length: 34 }, (_, k) => [floor(rnd(k, n) * 118), 130 + floor(rnd(k, n + 4) * 10), 2, 1]), '#00000033', 'p')}</svg>; };
const PixelPic = ({ c, now, look }) => { const num = countOf(c, now), v = c.visual, f = now - c.from, hop = f < 12 ? -abs(sin((f / 12) * PI)) * 54 : 0;
  return <AbsoluteFill><PixelWorld n={c.n} now={now} />
    {v.type === 'scene' ? <div style={{ position: 'absolute', left: 0, top: floor(hop / PX) * PX }}><Pic c={c} now={now} look={look} feet={1126} k={1} /></div> : <div style={{ position: 'absolute', left: 99, top: 225, width: 882, height: 828, background: '#1a2140', boxShadow: `0 0 0 9px #fff, 0 0 0 18px #1a2140, 0 0 0 27px ${look.accent}`, overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>{num ? <><div style={{ fontSize: fit(num.before + num.last, 760, 380), lineHeight: 1, fontWeight: 800, textShadow: '9px 9px 0 #101426' }}>{num.before}{num.number}</div><div style={{ display: 'flex', gap: 9, margin: '46px 0 20px' }}>{Array.from({ length: 20 }, (_, k) => <div key={k} style={{ width: 27, height: 54, background: k < num.e * num.share * 20 ? look.accent : '#3a4470' }} />)}</div><div style={{ fontSize: 100, lineHeight: 1.25, fontWeight: 800, color: look.accent }}>{num.unit}</div></> : <Pane c={c} now={now} look={look} w={882} h={828} />}</div>}
    {c.title && !num ? <div style={{ position: 'absolute', left: 0, right: 0, top: 1142, textAlign: 'center' }}><span style={{ display: 'inline-block', background: '#1a2140', color: '#fff', fontSize: fit(c.title, 680, 56), lineHeight: 1.3, fontWeight: 800, padding: '0 30px 4px', boxShadow: '0 0 0 9px #fff, 0 0 0 18px #1a2140', transform: `scale(${f < 6 ? 0 : 1})` }}>{c.title}</span></div> : null}
  </AbsoluteFill>; };
const TILES = Array.from({ length: 12 * 15 }, (_, k) => ({ x: (k % 12) * 90, y: floor(k / 12) * 90, at: rnd(k, 5) * 0.55 + (floor(k / 12) / 15) * 0.45 }));
export const Pixel = ({ part, look, now: real }) => {
  const now = steps(real, 3), { c, old, p, i } = useTurn(part, real, 14), page = pageAt(part.captions, real);
  return <AbsoluteFill style={{ background: '#101426', overflow: 'hidden' }}>
    <PixelPic c={c} now={now} look={look} />
    {old ? <AbsoluteFill style={{ clipPath: `path('${TILES.filter((t) => t.at > p * 1.05).map((t) => `M${t.x} ${t.y}h90v90h-90z`).join('') || 'M0 0'}')` }}><PixelPic c={old} now={steps(old.from + old.frames - 1, 3)} look={look} /></AbsoluteFill> : null}
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1269, height: 651, background: '#101426' }} />
    <div style={{ position: 'absolute', left: 45, right: 45, top: 1296, height: 234, background: '#1d2650', boxShadow: `inset 0 0 0 9px #fff, inset 0 0 0 18px #101426, 0 -9px 0 #101426, 0 9px 0 #101426`, clipPath: 'polygon(9px 0, calc(100% - 9px) 0, calc(100% - 9px) 9px, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 9px calc(100% - 9px), 0 calc(100% - 9px), 0 9px, 9px 9px)' }} />
    <Words page={page} now={real} top={1310} h={206} big={78} room={830} word={(on, was) => ({ style: { color: on ? '#ffe066' : '#fff', visibility: was ? 'visible' : 'hidden', textShadow: '5px 5px 0 #101426' } })} />
    <svg width={45} height={27} shapeRendering="crispEdges" style={{ position: 'absolute', left: 948, top: 1478 + (floor(real / 12) % 2) * 9 }}><path d="M0 0h45v9h-9v9h-9v9h-9v-9h-9v-9h-9z" fill="#ffe066" /></svg>
  </AbsoluteFill>;
};

// ---------------- Clay: a table with figures of clay. Everything is squeezed into shape, and the camera moves along the table. ----------------
const DOUGH = [['#a9d3e4', '#e9b58a'], ['#f3c6b4', '#a8c48a'], ['#cdbfe6', '#e6c07c'], ['#bfe0bf', '#dba48e'], ['#f6d79a', '#8fb7cf']];
const lump = (hue, deep = 26) => ({ background: hue, boxShadow: `inset ${deep * 0.5}px ${deep * 0.6}px ${deep}px rgba(255,255,255,.5), inset -${deep * 0.6}px -${deep * 0.8}px ${deep * 1.2}px rgba(90,40,20,.3), 0 ${deep * 0.5}px ${deep}px rgba(80,36,16,.34)` });
const ClaySet = ({ c, now, look }) => { const num = countOf(c, now), v = c.visual, f = now - c.from, [wall, table] = DOUGH[c.n % 5], p = spring(f, 1, 12), sy = mix(0.1, 1, p), sx = 1 + (1 - sy) * 0.42;
  return <AbsoluteFill style={{ overflow: 'hidden', background: wall }}>
    <svg width={W} height={H} style={{ position: 'absolute' }}><defs><filter id="dough" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".007 .011" numOctaves="3" seed={c.n % 7} result="n" /><feDiffuseLighting in="n" surfaceScale="9" diffuseConstant="1.18" lightingColor="#fff6ea" result="l"><feDistantLight azimuth="235" elevation="58" /></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1="1.05" k2=".08" /></filter></defs><g filter="url(#dough)"><rect width={W} height={H} fill={wall} /><path d="M0 1042 Q270 1016 540 1040 T1080 1030 V1920 H0z" fill={table} /></g><path d="M0 1046 Q270 1020 540 1044 T1080 1034" fill="none" stroke="rgba(90,40,20,.24)" strokeWidth={16} filter="blur(8px)" /></svg>
    {[[130, 250, 74], [946, 330, 54], [900, 1150, 40], [120, 1158, 52]].map(([x, y, r], k) => <div key={k} style={{ position: 'absolute', left: x - r, top: y - r + sin(now / 20 + k) * 4, width: r * 2, height: r * 1.94, borderRadius: '50% 48% 52% 50%', ...lump(DOUGH[(c.n + k + 1) % 5][k % 2], 20) }} />)}
    {v.type === 'scene' ? <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '540px 1180px', transform: `scale(${sx}, ${sy})` }}><div style={{ position: 'absolute', left: 190, top: 1136, width: 700, height: 74, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(80,36,16,.42), rgba(80,36,16,0))' }} /><Pic c={c} now={now} look={look} feet={1176} k={0.95} /></div>
      : <div style={{ position: 'absolute', left: 110, top: 240, width: 860, height: 830, borderRadius: 90, transformOrigin: '50% 100%', transform: `scale(${sx}, ${sy}) rotate(${(rnd(c.n, 6) - 0.5) * 3}deg)`, ...lump(num ? '#fff3df' : '#fbe6cc', 44), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>{num ? <><div style={{ fontSize: fit(num.before + num.last, 720, 400), lineHeight: 1, fontWeight: 800, color: '#e2574c', textShadow: '-3px -4px 3px rgba(255,220,200,.9), 5px 8px 7px rgba(120,40,20,.5)' }}>{num.before}{num.number}</div><div style={{ fontSize: 112, lineHeight: 1.3, fontWeight: 800, color: '#4f7fb2', textShadow: '-2px -3px 2px rgba(230,240,255,.9), 4px 6px 5px rgba(40,50,90,.4)' }}>{num.unit}</div></> : <div style={{ width: 790, height: 760, borderRadius: 60, overflow: 'hidden', boxShadow: 'inset 0 0 0 6px rgba(120,60,30,.3)' }}><Pane c={c} now={now} look={look} w={790} h={760} /></div>}</div>}
    {c.title && !num ? <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center' }}><span style={{ display: 'inline-block', borderRadius: 50, color: '#5b2c1c', fontSize: fit(c.title, 680, 76), lineHeight: 1.36, fontWeight: 800, padding: '8px 52px 14px', transform: `scale(${spring(f, 8, 10)})`, ...lump('#fff3df', 24) }}>{c.title}</span></div> : null}
  </AbsoluteFill>; };
export const Clay = ({ part, look, now: real }) => {
  const now = steps(real, 2), { c, old, p } = useTurn(part, now, 14), page = pageAt(part.captions, real), e = p * p * (3 - 2 * p);
  return <AbsoluteFill style={{ background: '#e9b58a', overflow: 'hidden' }}>
    {old ? <div style={{ position: 'absolute', left: -W * e, top: 0, width: W, height: H }}><ClaySet c={old} now={old.from + old.frames - 1} look={look} /></div> : null}
    <div style={{ position: 'absolute', left: W * (1 - e), top: 0, width: W, height: H }}><ClaySet c={c} now={now} look={look} /></div>
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 40% 34%, rgba(255,246,226,.24), rgba(255,246,226,0) 50%, rgba(80,30,10,.3))' }} />
    <div style={{ position: 'absolute', left: -40, right: -40, top: 1254, height: 760, borderRadius: '70px 60px 0 0', ...lump('#7a4a34', 40) }} />
    <Words page={page} now={real} top={1296} h={240} big={86} word={(on, was) => ({ style: { color: on ? '#ffd35a' : '#fff1de', opacity: was ? 1 : 0.38, textShadow: '-2px -2px 1px rgba(255,255,255,.35), 4px 6px 5px rgba(40,14,4,.6)', transform: on ? 'translateY(-5px)' : 'none' } })} />
  </AbsoluteFill>;
};
