// What the styles share: the shot of the moment, a window on a picture, words that follow the voice, numbers and small icons.
import React from 'react';
import { AbsoluteFill, Freeze } from 'remotion';
import { Bare } from '../bare.js';
import { DRAWINGS } from '../drawings.js';
import { toneOf } from '../library.js';
import { Art } from '../scenes.jsx';
import { Moment } from '../Stage.jsx';
import { Visual, isPhoto } from '../visuals.jsx';

const { min, max, floor, sin, round } = Math;
export const cl = (v, a = 0, b = 1) => min(b, max(a, v));
/** 0 to 1 between two moments, soft at both ends. */
export const go = (x, a, b) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 0 to 1 with a small overshoot. */
export const spring = (x, a = 0, len = 10) => { const t = cl((x - a) / len); return t === 0 ? 0 : max(0, 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); };
export const rnd = (i, k = 0) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };
export const mix = (a, b, t) => a + (b - a) * t;
export const isScene = (v) => v.type === 'scene';
export const isGraph = (v) => !isPhoto(v);

/** The number of the shot at a moment. */
export const shotAt = (shots, now) => max(0, shots.findLastIndex((s) => now >= s.from));
/** The words on the screen now. Nothing when the video has a caption look of its own, which is drawn over the style. */
export const pageAt = (captions, now) => (captions.hidden ? null : captions.find((c) => now >= c.from && now < c.to) ?? null);
/** The word being said: { i, w } */
export const wordAt = (page, now) => { if (!page) return null; const i = max(0, page.words.findLastIndex((w) => now >= w.from)); return { i, w: page.words[i] }; };
/** Moments at which something new is said: every line of words and every new picture, at least `gap` frames apart. */
export const beatsOf = (part, gap = 26) => { const cuts = part.shots.filter((s) => !s.cont).map((s) => s.from), out = [...cuts]; for (const c of part.captions) if (out.every((x) => Math.abs(x - c.from) >= gap)) out.push(c.from); return out.sort((a, b) => a - b); };

/** One shot at the moment `now`. Before it begins it stands at its first frame, afterwards at its last. */
export const Live = ({ s, now, look, n = 0 }) => (
  <Freeze frame={cl(round(now - s.from), 0, max(0, s.frames - 1))}><Moment.Provider value={{ from: s.from }}><Visual visual={s.visual} look={look} frames={s.frames} n={s.n ?? n} /></Moment.Provider></Freeze>
);
/** A window w by h on a picture of 1080 by 1920. cy: the height shown in the middle. zoom 1 shows the full width. */
export const Crop = ({ w, h, cy = 860, zoom = 1, children, style }) => { const k = (w / 1080) * zoom; return <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden', ...style }}><div style={{ position: 'absolute', left: (w - 1080 * k) / 2, top: h / 2 - cy * k, width: 1080, height: 1920, transform: `scale(${k})`, transformOrigin: '0 0' }}><Bare.Provider value>{children}</Bare.Provider></div></div>; };
/** In 3D a number or list stands in front of the nearest place, out of focus. */
export const Behind = ({ shots, i, now, look, dark = 0.62, blur = 14 }) => { const s = shots.slice(0, i).findLast((x) => isScene(x.visual)) ?? shots.find((x) => isScene(x.visual)); return <><AbsoluteFill style={{ background: look.bg[0] }} />{s ? <AbsoluteFill style={{ filter: `blur(${blur}px)`, transform: 'scale(1.05)' }}><Live s={{ ...s, from: shots[i].from - 40, frames: 9999 }} now={now} look={look} n={i} /></AbsoluteFill> : null}<AbsoluteFill style={{ background: `rgba(8,13,30,${dark})` }} /></>; };

/** A counter as it stands now: its words, how far it is, and its share of a whole. */
export function numberAt(v, f, frames) {
  const t = cl((f - 8) / max(1, min(frames * 0.55, 70) - 8)), e = 1 - (1 - t) ** 3, digits = Number.isInteger(v.from) && Number.isInteger(v.to) ? 0 : 1, put = (x, d = digits) => x.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  return { number: put(v.from + (v.to - v.from) * e), last: put(max(v.from, v.to)), before: v.prefix ?? '', unit: (v.suffix ?? '').trim(), e, done: t >= 1, share: v.suffix === '%' ? v.to / 100 : 1, label: v.label ?? '' };
}
export const isCount = (v) => v.type === 'diagram' && v.style === 'counter';

/** The small icon of a shot. */
export const Mark = ({ mark, size = 80, flat }) => {
  if (!mark) return null; const { art, name } = mark;
  if (!art) return DRAWINGS[name] ? <svg width={size} height={size} viewBox="-118 -118 236 236" style={{ display: 'block' }}><Art name={name} /></svg> : null;
  if (art.color && !flat) return <svg width={size} height={size} viewBox={`0 0 ${art.size} ${art.size}`} style={{ display: 'block' }}>{art.color.map(([d, fill, rule, see], i) => <path key={i} d={d} fill={fill} fillRule={rule} opacity={see} />)}</svg>;
  if (art.color) return <svg width={size} height={size} viewBox={`0 0 ${art.size} ${art.size}`} style={{ display: 'block' }}>{art.color.map(([d], i) => <path key={i} d={d} fill={flat} />)}</svg>;
  const c = flat ?? toneOf(name ?? 'x'), all = art.solid ?? art.lines;
  return <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>{all.map((d, i) => (art.solid ? <path key={i} d={d} fill={c} /> : <path key={i} d={d} fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />))}</svg>;
};
/** The same icon on a canvas, with its middle at x, y. */
export function drawMark(g, mark, x, y, size) {
  if (!mark) return; const { art, name } = mark; g.save(); g.translate(x, y);
  if (!art) { const d = DRAWINGS[name]; if (d) { g.scale(size / 236, size / 236); g.lineCap = g.lineJoin = 'round'; for (const [p, c, w] of d.art) { const q = new Path2D(p); if (w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(q); } else { g.fillStyle = c; g.fill(q); } } } }
  else if (art.color) { const k = size / art.size; g.scale(k, k); g.translate(-art.size / 2, -art.size / 2); for (const [p, c, rule, see] of art.color) { g.globalAlpha = see ?? 1; g.fillStyle = c; g.fill(new Path2D(p), rule ?? 'nonzero'); } }
  else { const k = size / 24, c = toneOf(name ?? 'x'); g.scale(k, k); g.translate(-12, -12); g.lineCap = g.lineJoin = 'round'; for (const p of art.solid ?? art.lines) { if (art.solid) { g.fillStyle = c; g.fill(new Path2D(p)); } else { g.strokeStyle = c; g.lineWidth = 2; g.stroke(new Path2D(p)); } } }
  g.restore();
}
/** Different things of this part in the order they come: for item bars and lists. */
export const itemsOf = (shots) => { const out = []; for (const s of shots) { const key = JSON.stringify([s.mark?.name, s.mark?.art?.color?.[0]?.[0] ?? s.mark?.art?.lines?.[0]]); if (s.mark && !out.some((x) => x.key === key)) out.push({ key, mark: s.mark, from: s.from, until: s.from + s.frames }); } return out; };
/** Letters with an edge around them, for words on a moving picture. */
export const edge = (w, c = '#000') => ({ WebkitTextStroke: `${w}px ${c}`, paintOrder: 'stroke fill' });
export const letters = (text) => text.replace(/[\p{Mn}\p{Cf}]/gu, '').length;
/** A size at which the words fit on `lines` lines of `room`. */
export const fit = (text, room, big, lines = 1) => min(big, round((room * lines) / max(1, letters(text) * 0.6)));
