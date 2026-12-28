// How the six 3D styles tell a story. The places and people are shared; the camera, the layout, the words and the pace are not.
import React, { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';
import { Lens3, Picture } from '../three/Three.jsx';
import { RUN } from '../three/run.js';
import { Bare } from '../bare.js';
import { Behind, Crop, Live, Mark, beatsOf, cl, drawMark, edge, fit, go, isCount, isGraph, isScene, itemsOf, mix, numberAt, pageAt, rnd, shotAt, spring, wordAt } from './common.jsx';

const { sin, cos, exp, min, max, floor, PI } = Math;
/** The picture of the moment through the camera of a style. */
const World = ({ lens, shots, i, now, look, dark, blur, children }) => {
  const s = shots[i], graph = isGraph(s.visual);
  return <Lens3.Provider value={lens}><Bare.Provider value>
    {graph ? <Behind shots={shots} i={i} now={now} look={look} dark={dark} blur={blur} /> : <Live s={s} now={now} look={look} n={i} />}
    {graph && !(isCount(s.visual) && children) ? <Live s={s} now={now} look={look} n={i} /> : null}
    {isCount(s.visual) ? children : null}
  </Bare.Provider></Lens3.Provider>;
};
const Foot = ({ from = 60, k = 0.7 }) => <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(6,10,24,0) ${from}%, rgba(6,10,24,${k}) ${from + 14}%, rgba(6,10,24,${min(1, k + 0.14)}) 100%)` }} />;

// ---------------- Zach 3D: a fast film. Every phrase is a new camera, every word is one big punch. ----------------
const ANGLE = [{ who: 0, d: 0.98, turn: 0.1, lift: 0.07 }, { who: 1, d: 0.4, turn: 0.42, lift: 0.03 }, { who: 0.3, d: 0.76, turn: -0.52, lift: 0.01, roll: 0.05 }, { who: 0.15, d: 1.02, turn: 0.35, lift: 0.52 }, { who: 0.9, d: 0.5, turn: -0.28, lift: -0.02, roll: -0.06 }];
export const Zach = ({ part, look, now }) => {
  const beats = useMemo(() => beatsOf(part, 24), [part]), i = shotAt(part.shots, now), s = part.shots[i], b = max(0, beats.findLastIndex((x) => now >= x)), first = part.shots.some((x) => x.from === beats[b]), nth = beats.slice(0, b + 1).filter((x) => x >= s.from).length - 1;
  const since = (now - beats[b]) / 30, len = ((beats[b + 1] ?? part.from + part.frames) - beats[b]) / 30, u = cl(since / max(0.3, len)), A = ANGLE[first || nth <= 0 ? [0, 2][i % 2] : [1, 3, 4, 2][(nth - 1 + i) % 4]], side = (b + i) % 2 ? -1 : 1, rush = exp(-since * 11), hit = first ? exp(-since * 9) : 0;
  const lens = { rig: () => ({ ...A, d: A.d * (1 + rush * 0.4) * (1.03 - u * 0.09), turn: side * A.turn + (u - 0.5) * 0.16 * side, roll: (A.roll ?? 0) * side + rush * 0.1 * side, sx: hit * 0.035 * sin(now * 2.9), sy: hit * 0.03 * cos(now * 3.7) - 0.02, blur: A.who > 0.8 ? 16 : 11, pick: b }) };
  const page = pageAt(part.captions, now), at = wordAt(page, now), v = s.visual, num = isCount(v) ? numberAt(v, now - s.from, s.frames) : null, slam = num ? spring(now, s.from, 7) : 0;
  const key = at && page.words.reduce((a, w, k) => (w.text.length > page.words[a].text.length ? k : a), 0) === at.i;
  return <AbsoluteFill>
    <World lens={lens} shots={part.shots} i={i} now={now} look={look} dark={0.3} blur={9}>
      {num ? <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 560, transform: `translate(${(1 - num.e) * sin(now * 3.1) * 9}px, ${(1 - num.e) * cos(now * 4.3) * 9}px) scale(${mix(2.4, 1, min(1, slam))}) rotate(-3deg)`, opacity: min(1, slam * 2) }}><div style={{ fontSize: fit(num.before + num.last, 980, 470), lineHeight: 1, fontWeight: 800, color: '#fff', ...edge(34, '#101018'), textShadow: '0 26px 0 rgba(0,0,0,.35)' }}>{num.before}{num.number}</div>{num.unit ? <div style={{ fontSize: 130, lineHeight: 1.2, fontWeight: 800, color: look.accent, ...edge(22, '#101018') }}>{num.unit}</div> : null}</AbsoluteFill> : null}
    </World>
    <AbsoluteFill style={{ background: `rgba(255,255,255,${(first && s.from > part.from ? exp(-since * 22) * 0.55 : 0).toFixed(3)})` }} /><Foot from={58} k={0.45} />
    {at ? <div style={{ position: 'absolute', left: 40, right: 40, top: 1270, height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ fontSize: fit(at.w.text, 960, 176), lineHeight: 1.25, fontWeight: 800, color: key ? look.accent : '#fff', ...edge(26, '#0c0c12'), transform: `scale(${mix(0.72, 1, spring(now, at.w.from, 6))}) rotate(${(rnd(at.w.from) - 0.5) * 4}deg)`, textShadow: '0 12px 0 rgba(0,0,0,.4)' }}>{at.w.text}</div></div> : null}
  </AbsoluteFill>;
};

// ---------------- Minecraft: you play it. First person, a hand, an item bar that fills, and worlds that break in blocks. ----------------
const W = 9, H = 16, CELL = 120;
/** The part of the picture already built, block by block. */
const blocks = (p, seed) => { let d = ''; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rnd(x + y * W, seed) * 0.75 + (Math.hypot(x - 4, y - 7) / 11) * 0.25 < p) d += `M${x * CELL} ${y * CELL}h${CELL + 1}v${CELL + 1}h-${CELL + 1}z`; return `path("${d || 'M0 0h0z'}")`; };
const Slot = ({ x, on, item, now }) => <div style={{ position: 'absolute', left: x, top: 0, width: 96, height: 96, background: 'rgba(38,38,44,.72)', border: '6px solid #8b8b8b', borderRightColor: '#4a4a4a', borderBottomColor: '#4a4a4a', boxSizing: 'border-box', outline: on ? '8px solid #f4f4f4' : 'none', zIndex: on ? 2 : 1, display: 'grid', placeItems: 'center' }}>{item && now >= item.from ? <div style={{ transform: `scale(${spring(now, item.from + 5, 9)})` }}><Mark mark={item.mark} size={66} /></div> : null}</div>;
const px = (c, text) => ({ color: c, textShadow: `5px 5px 0 ${text ?? 'rgba(30,30,34,.95)'}` });
const Fist = ({ hit, mark, bob }) => (
  <svg width={470} height={1300} viewBox="0 0 470 1300" style={{ position: 'absolute', right: -150, top: 850, transform: `translate(${bob * 14 + hit * -120}px, ${Math.abs(bob) * 16 + hit * -70}px) rotate(${-17 + hit * -20}deg)`, transformOrigin: '90% 60%' }}>
    <g transform="translate(150 210) skewY(-14)"><rect width={170} height={420} fill="#c98a62" /><rect width={170} height={120} fill="#d99a70" />{Array.from({ length: 20 }, (_, i) => <rect key={i} x={(i * 34) % 170} y={floor(i / 5) * 40} width={34} height={40} fill={rnd(i) > 0.5 ? '#000' : '#fff'} opacity={0.05} />)}<rect y={160} width={170} height={960} fill="#2f6fb8" /><rect y={160} width={170} height={24} fill="#3f83cf" /></g>
    <g transform="translate(320 168) skewY(18)"><rect width={86} height={420} fill="#9c6644" /><rect y={118} width={86} height={1000} fill="#235489" /></g>
    <path d="M150 210 L236 126 L406 196 L320 168z" fill="#e6ab82" />
    <g transform="translate(28 6)">{mark}</g>
  </svg>
);
export const Minecraft = ({ part, look, now }) => {
  const i = shotAt(part.shots, now), s = part.shots[i], f = now - s.from, before = part.shots[i - 1], items = useMemo(() => itemsOf(part.shots), [part]), here = items.findLastIndex((x) => now >= x.from), start = max(0, min(here - 7, items.length - 9)), bar = items.slice(start, start + 9);
  const lens = { rig: ({ t, u, n, still, visual }) => { const wide = WIDE.test(visual.name), w = still ? 1 : go(t, 0, 0.75), side = n % 2 ? -1 : 1, step = sin(t * 7) * (1 - go(t, 0.5, 1.2)); return { fov: 60, d: mix(wide ? 1.3 : 1.08, 0.86, w) - u * 0.07, turn: side * mix(wide ? 0.5 : 0.24, 0.12, w) + sin(t * 0.7) * 0.05, lift: 0.045, yaw: side * mix(wide ? 0.2 : 0.1, 0, w) + sin(t * 1.1) * 0.014, nod: step * 0.012 + sin(t * 1.7) * 0.006, sy: step * 0.008 - 0.03, blur: 0, faces: side * 0.12 }; } };
  const build = before && !s.cont ? go(f, 0, 11) : 1, page = pageAt(part.captions, now), v = s.visual, num = isCount(v) ? numberAt(v, f, s.frames) : null, hit = max(0, sin(cl(f / 12) * PI)) * (f < 12 ? 1 : 0), done = cl((now - part.from) / part.frames);
  const scene = (k, at) => <World lens={lens} shots={part.shots} i={k} now={at} look={look} dark={0.42} blur={8}>
    {num && k === i ? <AbsoluteFill style={{ alignItems: 'center', paddingTop: 380 }}><div style={{ fontSize: fit(num.before + num.last, 900, 300), lineHeight: 1.1, fontWeight: 800, ...px('#fff'), textShadow: '12px 12px 0 rgba(20,20,24,.9)' }}>{num.before}{num.number}</div><div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.2, ...px('#ffe14d') }}>{num.unit}</div><div style={{ display: 'flex', gap: 8, marginTop: 50 }}>{Array.from({ length: 10 }, (_, k2) => { const on = num.e * num.share * 10 > k2 + 0.02; return <div key={k2} style={{ width: 78, height: 78, background: on ? '#e0a526' : 'rgba(255,255,255,.14)', boxShadow: on ? 'inset 10px 10px 0 #ffd75c, inset -10px -10px 0 #a87412' : 'inset 6px 6px 0 rgba(255,255,255,.12)', transform: on ? 'none' : 'scale(.86)' }} />; })}</div></AbsoluteFill> : null}
  </World>;
  return <AbsoluteFill>
    {build < 1 ? <AbsoluteFill>{scene(i - 1, s.from - 1)}</AbsoluteFill> : null}
    <AbsoluteFill style={build < 1 ? { clipPath: blocks(build, i) } : undefined}>{scene(i, now)}</AbsoluteFill>
    <Foot from={56} k={0.35} />
    <svg width={60} height={60} style={{ position: 'absolute', left: 510, top: 830, mixBlendMode: 'difference' }}><path d="M27 6h6v48h-6zM6 27h48v6H6z" fill="#ddd" /></svg>
    <Fist hit={hit} bob={sin(now / 9)} mark={<foreignObject width={230} height={230}><Mark mark={s.mark} size={220} /></foreignObject>} />
    {page ? <div style={{ position: 'absolute', left: 40, right: 40, top: 1215, height: 210, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: '0 22px', fontSize: fit(page.words.map((w) => w.text).join(' '), 980, 80, 2), lineHeight: 1.3, fontWeight: 800 }}>{page.words.map((w, k) => <span key={k} style={px(now >= w.from && now < (page.words[k + 1]?.from ?? page.to) ? '#ffe14d' : '#fff')}>{w.text}</span>)}</div> : null}
    <div style={{ position: 'absolute', left: 108, top: 1436, width: 864, height: 14, background: '#1d2417', border: '4px solid #111', boxSizing: 'content-box' }}><div style={{ width: `${done * 100}%`, height: '100%', background: '#f0b93a' }} /></div>
    <div style={{ position: 'absolute', left: 112, top: 1462, width: 870, height: 96 }}>{Array.from({ length: 9 }, (_, k) => <Slot key={k} x={k * 96} on={k === here - start} item={bar[k]} now={now} />)}</div>
  </AbsoluteFill>;
};

// ---------------- Roblox: a split screen. The story above, an obstacle run below, the words between them. ----------------
const HALF = 1000;
export const Roblox = ({ part, look, now }) => {
  const i = shotAt(part.shots, now), s = part.shots[i], f = now - s.from, page = pageAt(part.captions, now), v = s.visual, num = isCount(v) ? numberAt(v, f, s.frames) : null, jumpIn = s.cont || i === 0 ? 1 : spring(f, 0, 9);
  const lens = { w: 1080, h: HALF, rig: ({ t, u, n }) => ({ d: 0.82 - u * 0.05, turn: (n % 2 ? -1 : 1) * (0.24 - u * 0.16), lift: 0.12 + sin(t * 0.8) * 0.01, fov: 34, sy: 0.02, blur: 3 }) };
  const top = <Lens3.Provider value={lens}><Bare.Provider value>{isScene(v) || num ? <div style={{ position: 'relative', width: 1080, height: HALF }}><World lens={lens} shots={part.shots} i={i} now={now} look={look} dark={0.36} blur={7}>{num ? <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 60 }}><div style={{ fontSize: fit(num.before + num.last, 900, 340), lineHeight: 1.05, fontWeight: 800, color: '#fff', ...edge(26, '#0c3a80') }}>{num.before}{num.number}</div><div style={{ fontSize: 110, fontWeight: 800, color: '#ffd84a', ...edge(18, '#0c3a80') }}>{num.unit}</div></AbsoluteFill> : null}</World></div> : <Crop w={1080} h={HALF} cy={850} zoom={isGraph(v) ? 0.92 : 1} style={{ background: `linear-gradient(160deg, ${look.bg[0]}, ${look.bg[1]})` }}><Live s={s} now={now} look={look} n={i} /></Crop>}</Bare.Provider></Lens3.Provider>;
  const run = { w: 1080, h: HALF, rig: { d: 0.6, turn: sin(now / 70) * 0.2, lift: 0.3, fov: 58, at: 1.1, blur: 0, faces: PI, reach: 16, sy: -0.2 } };
  return <AbsoluteFill style={{ background: look.bg[0] }}>
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: HALF, overflow: 'hidden' }}><div style={{ position: 'absolute', inset: 0, transform: `scale(${mix(1.12, 1, jumpIn)})` }}>{top}</div></div>
    <div style={{ position: 'absolute', left: 0, top: HALF, width: 1080, height: 920, overflow: 'hidden' }}><div style={{ width: 1080, height: HALF }}><Picture name="run" spec={RUN} w={1080} h={HALF} cast={0} t={now / 30} u={0} n={0} rig={run.rig} /></div></div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: HALF - 7, height: 14, background: '#fff' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1500, bottom: 0, background: 'linear-gradient(180deg, rgba(60,14,6,0), rgba(60,14,6,.42) 90px, rgba(60,14,6,.6))' }} />
    {page ? <div style={{ position: 'absolute', left: 30, right: 30, top: HALF - 130, height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 20px', fontSize: fit(page.words.map((w) => w.text).join(' '), 980, 104, 2), lineHeight: 1.24, fontWeight: 800, transform: `scale(${mix(0.86, 1, spring(now, page.from, 7))})` }}>{page.words.map((w, k) => { const on = now >= w.from && now < (page.words[k + 1]?.from ?? page.to); return <span key={k} style={{ color: on ? '#ffe03a' : '#fff', ...edge(22, '#10131c'), transform: on ? 'translateY(-6px)' : 'none' }}>{w.text}</span>; })}</div></div> : null}
  </AbsoluteFill>;
};

// ---------------- Low-poly: small faceted worlds in warm light. The camera glides in, and a passing train brings the next one. ----------------
/** A train rushes past close to the camera; behind it the next picture is ready. x: 0 to 1. */
const Passing = ({ x, n }) => { const at = mix(1180, -3700, x), c = [['#a23b2e', '#7c2b22'], ['#2f6a6e', '#224e52'], ['#c08a35', '#93672a']][n % 3]; return (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} shapeRendering="crispEdges" style={{ position: 'absolute', inset: 0 }}><g transform={`translate(${at} 0)`}>
    <rect width={3600} height={1920} fill={c[0]} /><rect width={3600} height={170} fill="#4a3a34" /><rect y={170} width={3600} height={26} fill="#2d2320" /><rect y={1180} width={3600} height={70} fill="#ead9b4" /><rect y={1250} width={3600} height={670} fill={c[1]} /><rect y={1700} width={3600} height={220} fill="#241c1a" />
    {[0, 1, 2, 3, 4, 5].map((k) => <g key={k} transform={`translate(${120 + k * 590} 0)`}><rect y={360} width={450} height={660} fill="#3a2a22" /><rect x={26} y={386} width={398} height={608} fill="#ffce7a" /><rect x={26} y={386} width={398} height={210} fill="#ffe2a6" /><rect x={213} y={386} width={22} height={608} fill="#3a2a22" /><rect x={66} y={760} width={110} height={234} fill="#7a4a35" /><rect x={286} y={730} width={96} height={264} fill="#54404a" /><rect x={302} y={650} width={64} height={86} fill="#a8694a" /><rect x={490} y={200} width={10} height={1500} fill={c[1]} /></g>)}
    <path d="M0 0H-420L0 1920z" fill="#0d0a0a" opacity={0.35} /></g></svg>); };
const PASS = 15;
export const Lowpoly = ({ part, look, now }) => {
  const i = shotAt(part.shots, now), next = part.shots[i + 1], v0 = part.shots[i].visual, v = v0, s = part.shots[i], f = now - s.from, page = pageAt(part.captions, now), num = isCount(v) ? numberAt(v, f, s.frames) : null;
  // The train is half way past at the moment of the change
  const cut = next && !next.cont && next.from - now <= PASS / 2 ? next.from : i > 0 && !s.cont && f < PASS / 2 ? s.from : null, pass = cut === null ? null : (now - cut + PASS / 2) / PASS;
  const lens = { rig: ({ t, u, n, visual }) => { const wide = WIDE.test(visual.name), side = n % 2 ? -1 : 1; return { fov: 34, turn: side * mix(0.4, -0.12, u), lift: wide ? 0.05 : 0.09, d: (wide ? 1.12 : 1.02) - u * 0.1, at: wide ? 1.35 : 1.18, x: side * mix(-0.25, 0.15, u), roll: sin(t * 0.5) * 0.004, sy: -0.03, blur: 4 }; } };
  return <AbsoluteFill style={{ background: '#2a211f' }}>
    <World lens={lens} shots={part.shots} i={i} now={now} look={look} dark={0.42} blur={8}>{num ? <AbsoluteFill style={{ alignItems: 'center', paddingTop: 470, color: '#ffe9b8' }}><div style={{ fontSize: fit(num.before + num.last, 860, 330), lineHeight: 1, fontWeight: 800, textShadow: '0 12px 0 #3a241a' }}>{num.before}{num.number}</div><div style={{ fontSize: 100, fontWeight: 800, lineHeight: 1.3, textShadow: '0 7px 0 #3a241a' }}>{num.unit}</div><svg width={820} height={250} viewBox="0 0 820 250" shapeRendering="crispEdges">{Array.from({ length: 10 }, (_, k) => { const g = spring(num.e * num.share * 10, k, 1); return <g key={k} transform={`translate(${41 + k * 82} 0)`}><path d="M0 0V60" stroke="#2a1a12" strokeWidth={6} /><path d="M-32 104L-14 58H14L32 104z" fill={g > 0.5 ? '#5f8f4a' : '#3d4a3a'} />{g > 0 ? <circle cy={112} r={15 * g} fill="#ffe7a6" /> : null}{g > 0 ? <circle cy={112} r={52 * g} fill="#ffcf70" opacity={0.22} /> : null}</g>; })}</svg></AbsoluteFill> : null}</World>
    {pass !== null ? <Passing x={pass} n={i + (cut === s.from ? -1 : 0)} /> : null}
    <Foot from={60} k={0.62} />
    {page ? <div style={{ position: 'absolute', left: 70, right: 70, top: 1290, height: 230, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: '0 18px', fontSize: fit(page.words.map((w) => w.text).join(' '), 900, 74, 2), fontWeight: 700, lineHeight: 1.36, ...edge(12, '#1d1210') }}>{page.words.map((w, k) => <span key={k} style={{ color: now >= w.from ? '#ffd84a' : '#d9c9a4' }}>{w.text}</span>)}</div> : null}
  </AbsoluteFill>;
};
/** Scenes whose subject is far behind the people need a wider piece of the world. */
const WIDE = /^(?:talk|question|thanks|crowd|nepal|mountains|hills|temple|buddha|kathmandu|culture|airport|plane|travel|construction|engineer|electric|factory|health|farm|solar|house|kids|friends|women|dream|success|steps|road|bus|train|rain|winter|forest|football|cricket|government|germany|japan|korea|australia|america|canada|britain|china|india|gulf|europe)$|\.(?:village|mountains|farm|street|market|temple|park|airport)$/;
export { WIDE };

// ---------------- Sims: a life seen from above. Thoughts in bubbles, a game panel with the words and the wishes of the day. ----------------
const bubble = (g, x, y, size, k) => { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = 'rgba(255,255,255,.97)'; g.shadowColor = 'rgba(6,40,60,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 10; g.beginPath(); g.ellipse(0, -size * 0.98, size * 0.72, size * 0.62, 0, 0, 7); g.fill(); g.beginPath(); g.arc(-size * 0.2, -size * 0.27, size * 0.13, 0, 7); g.fill(); g.beginPath(); g.arc(-size * 0.08, -size * 0.06, size * 0.075, 0, 7); g.fill(); g.restore(); };
export const Sims = ({ part, look, now }) => {
  const i = shotAt(part.shots, now), s = part.shots[i], f = now - s.from, page = pageAt(part.captions, now), v = s.visual, num = isCount(v) ? numberAt(v, f, s.frames) : null, all = useMemo(() => itemsOf(part.shots), [part]), here = max(0, all.findLastIndex((x) => now >= x.from)), first = max(0, min(here - 5, all.length - 7)), items = all.slice(first, first + 7);
  const lens = { rig: ({ t, u, n, visual }) => ({ ...(WIDE.test(visual.name) ? { fov: 30, lift: 0.3 - go(t, 0, 1.4) * 0.13, turn: (n % 2 ? -1 : 1) * (0.36 - u * 0.2), d: 1.5 - go(t, 0, 1.2) * 0.1, at: 1.5 } : { fov: 24, lift: 0.56 - go(t, 0, 1.4) * 0.1, turn: (n % 2 ? -1 : 1) * (0.62 - u * 0.28), d: 1.24 - go(t, 0, 1.2) * 0.14, at: 0.75 }), sy: -0.06, blur: 0, faces: (n % 2 ? -1 : 1) * 0.45, low: 0.5 }),
    after: (g, p, { since }) => { const h = p.heads.filter(([x, y]) => x > 120 && x < 960 && y > 330).sort((a, b) => a[1] - b[1])[0]; if (!h) return; const k = spring(since, 0.35, 0.35), bob = sin(since * 2.4) * 6; if (!k) return; bubble(g, h[0], h[1] - 40 + bob, 200, k); drawMark(g, s.mark, h[0], h[1] - 40 + bob - 196 * k, 158 * k); } };
  return <AbsoluteFill>
    <World lens={lens} shots={part.shots} i={i} now={now} look={look} dark={0.5}>{num ? <AbsoluteFill style={{ alignItems: 'center', paddingTop: 470 }}><div style={{ background: 'linear-gradient(180deg,#f3fbff,#cfe9f7)', borderRadius: 60, padding: '40px 80px 50px', textAlign: 'center', color: '#0d4d6b', boxShadow: '0 0 0 12px #1f86ad, 0 30px 60px rgba(0,0,0,.4)', transform: `scale(${spring(f, 0, 9)})` }}><div style={{ fontSize: fit(num.before + num.last, 700, 260), fontWeight: 800, lineHeight: 1.05 }}>{num.before}{num.number}</div><div style={{ fontSize: 88, fontWeight: 800, lineHeight: 1.2 }}>{num.unit}</div><div style={{ marginTop: 26, width: 640, height: 44, borderRadius: 22, background: '#9cc3d6', overflow: 'hidden' }}><div style={{ width: `${num.e * num.share * 100}%`, height: '100%', background: 'linear-gradient(180deg,#a7e85b,#58b52c)' }} /></div></div></AbsoluteFill> : null}</World>
    <Foot from={62} k={0.6} />
    <div style={{ position: 'absolute', left: 36, right: 36, top: 1246, height: 294, borderRadius: 46, background: 'linear-gradient(180deg, rgba(226,244,252,.96), rgba(160,208,230,.96))', boxShadow: 'inset 0 0 0 6px rgba(255,255,255,.8), 0 0 0 8px #1a6f94, 0 24px 50px rgba(0,20,40,.45)' }}>
      <div style={{ position: 'absolute', left: 30, right: 30, top: 14, height: 164, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: '0 16px', fontSize: page ? fit(page.words.map((w) => w.text).join(' '), 930, 66, 2) : 60, fontWeight: 800, lineHeight: 1.25, color: '#0d4460' }}>{page?.words.map((w, k) => { const on = now >= w.from && now < (page.words[k + 1]?.from ?? page.to); return <span key={k} style={{ borderRadius: 14, padding: '0 10px', background: on ? '#0f6d92' : 'transparent', color: on ? '#fff' : '#0d4460' }}>{w.text}</span>; })}</div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 16, display: 'flex', justifyContent: 'center', gap: 16 }}>{items.map((x, k) => { const open = now >= x.from, on = open && now < (items[k + 1]?.from ?? 1e9); return <div key={k} style={{ position: 'relative', width: 92, height: 92, borderRadius: 24, background: open ? '#fff' : 'rgba(13,68,96,.22)', boxShadow: on ? '0 0 0 7px #7ed63f' : 'inset 0 0 0 4px rgba(13,68,96,.18)', display: 'grid', placeItems: 'center' }}>{open ? <div style={{ transform: `scale(${spring(now, x.from + 4, 9)})` }}><Mark mark={x.mark} size={66} /></div> : <div style={{ fontSize: 52, fontWeight: 800, color: 'rgba(13,68,96,.45)' }}>?</div>}</div>; })}</div>
    </div>
  </AbsoluteFill>;
};

// ---------------- PS2: a mission at night. Long low cutscenes, wet floors, neon, a marker on the floor, a radar, and subtitles. ----------------
const Radar = ({ now, shots, i }) => { const a = now * 0.6 + i * 40, dots = shots.slice(0, 40).map((s, k) => [cos(k * 2.4) * (30 + rnd(k) * 60), sin(k * 2.4) * (30 + rnd(k, 3) * 60), k]); return (
  <svg width={250} height={250} viewBox="-125 -125 250 250" style={{ position: 'absolute', left: 48, top: 1290 }}><defs><clipPath id="radar"><circle r={104} /></clipPath></defs><circle r={118} fill="#0b0e14" /><circle r={108} fill="#4d4a63" /><g clipPath="url(#radar)"><g transform={`rotate(${-a * 0.4})`}><path d="M-160 -20H160M-160 70H160M-40 -160V160M70 -160V160" stroke="#8580a0" strokeWidth={18} /><path d="M-160 -20H70V160" stroke="#e8a531" strokeWidth={9} fill="none" /><path d="M-160 120 Q-60 90 -110 -160z" fill="#4c6f86" />{dots.map(([x, y, k]) => (k === i ? <rect key={k} x={x - 11} y={y - 11} width={22} height={22} fill="#ffc23a" stroke="#1b1206" strokeWidth={4} opacity={floor(now / 8) % 2 ? 1 : 0.55} /> : k < i ? null : <circle key={k} cx={x} cy={y} r={5} fill="#d8cfae" />))}</g><path d="M0 -17 L12 13 L0 6 L-12 13z" fill="#fff" stroke="#111" strokeWidth={4} /></g><circle r={113} fill="none" stroke="#cfc6a6" strokeWidth={5} /></svg>); };
export const Ps2 = ({ part, look, now }) => {
  const i = shotAt(part.shots, now), s = part.shots[i], f = now - s.from, page = pageAt(part.captions, now), v = s.visual, num = isCount(v) ? numberAt(v, f, s.frames) : null, dark = i > 0 && !s.cont ? 1 - go(f, 0, 7) : 0, out = part.shots[i + 1] && !part.shots[i + 1].cont ? go(f, s.frames - 4, s.frames) : 0;
  const lens = { rig: ({ t, u, n }) => { const side = n % 2 ? -1 : 1; return { fov: 48, d: 1.16 - u * 0.12, turn: side * mix(-0.55, 0.2, u), lift: 0.02 + u * 0.05, at: 1.05, low: 0.32, x: side * mix(-0.4, 0.15, u), nod: sin(t * 0.9) * 0.004, blur: 0, pin: true, sy: -0.02 }; } };
  return <AbsoluteFill style={{ background: '#05070c' }}>
    <World lens={lens} shots={part.shots} i={i} now={now} look={look} dark={0.55} blur={6}>{num ? <AbsoluteFill style={{ alignItems: 'center', paddingTop: 560 }}><div style={{ fontSize: fit(num.before + num.last, 900, 300), lineHeight: 1, fontWeight: 800, color: '#e8d9a8', ...edge(20, '#0b0e14'), letterSpacing: 6 }}>{num.before}{num.number}</div><div style={{ fontSize: 92, fontWeight: 800, color: '#fff', ...edge(16, '#0b0e14') }}>{num.unit}</div></AbsoluteFill> : null}</World>
    <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.1) 0 3px, rgba(0,0,0,0) 3px 6px)' }} />
    <AbsoluteFill style={{ background: `rgba(0,0,0,${max(dark, out).toFixed(3)})` }} />
    <Foot from={60} k={0.62} />
    <Radar now={now} shots={part.shots} i={i} />
    <div style={{ position: 'absolute', left: 330, right: 50, top: 1282, height: 220, display: 'flex', flexWrap: 'wrap', alignContent: 'center', gap: '0 16px', fontSize: page ? fit(page.words.map((w) => w.text).join(' '), 690, 70, 2) : 60, fontWeight: 600, lineHeight: 1.32, color: '#f1ead2' }}>{page?.words.map((w, k) => <span key={k} style={{ color: now >= w.from && now < (page.words[k + 1]?.from ?? page.to) ? '#ffc23a' : '#f1ead2' }}>{w.text}</span>)}</div>
    <div style={{ position: 'absolute', left: 330, top: 1512, display: 'flex', gap: 10 }}>{part.shots.filter((x) => !x.cont).slice(0, 16).map((x, k) => <div key={k} style={{ width: 28, height: 10, background: now >= x.from ? '#c9b07a' : '#2c3140' }} />)}</div>
  </AbsoluteFill>;
};
