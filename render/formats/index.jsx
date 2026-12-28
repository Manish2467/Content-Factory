// Every style makes the video in its own way. A video in one style is one part; the mix is made of several parts.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { KEEPS_WORDS, captionLook } from '../../src/captionlooks.js';
import { lookOf } from '../theme.js';
import { Styled } from '../scenes.jsx';
import { go } from './common.jsx';
import { Board, Kurzgesagt, Line, Stick, Vox } from './drawn.jsx';
import { Chalk, Clay, Crayon, Paper, Pixel, RedPaper, Shadow } from './craft.jsx';
import { Lowpoly, Minecraft, Ps2, Roblox, Sims, Zach } from './three.jsx';

export const FORMATS = { zach: Zach, minecraft: Minecraft, roblox: Roblox, lowpoly: Lowpoly, sims: Sims, ps2: Ps2, stick: Stick, board: Board, vox: Vox, kurzgesagt: Kurzgesagt, line: Line, papercut: Paper, chalk: Chalk, crayon: Crayon, redpaper: RedPaper, shadow: Shadow, pixel: Pixel, clay: Clay };
const THREE = new Set(['zach', 'minecraft', 'roblox', 'lowpoly', 'sims', 'ps2']);
/** Name and sources under the picture: dark letters on light looks. */
const FOOT = { board: 'dark', papercut: 'dark', crayon: 'dark' };
export const skinAt = (t, frame) => (t.skin === 'combine' ? t.shots.findLast((s) => frame >= s.from)?.skin ?? t.shots[0].skin : t.skin);
export const footOf = (t, frame) => FOOT[skinAt(t, frame)] ?? 'light';
/** The video as parts, each in one style: { skin, from, frames, shots, captions } */
export function partsOf(t) {
  const out = [], end = t.end?.from ?? t.frames;
  for (const s of t.shots) { const skin = t.skin === 'combine' ? s.skin : t.skin, last = out.at(-1); if (last?.skin === skin) last.shots.push(s); else out.push({ skin, from: s.from, shots: [s] }); }
  out.forEach((p, i) => { p.frames = (out[i + 1]?.from ?? end) - p.from; p.captions = t.captions.filter((c) => c.from >= p.from - 6 && c.from < p.from + p.frames - 6).map((c) => ({ ...c, to: Math.min(c.to, p.from + p.frames + 8) })); if (captionLook(t.captionLook) && !KEEPS_WORDS.includes(p.skin)) p.captions.hidden = true; });
  return out;
}
export const Part = ({ part, t, now }) => { const F = FORMATS[part.skin], own = useMemo(() => ({ ...t, skin: part.skin, three: THREE.has(part.skin) }), [t, part.skin]); return <Styled t={own}><F part={part} look={lookOf(own)} now={now} t={own} /></Styled>; };
/** One picture made the way of a style, for the thumbnail. The mix shows three styles side by side. */
export const Poster = ({ t, visual }) => {
  const shot = t.shots.find((s) => s.visual.type === visual.type && s.visual.name === visual.name) ?? t.shots[0], one = (skin, x) => { const now = skin === 'board' ? 46 : 84; return <Part key={skin} part={{ skin, from: 0, frames: 100, captions: [], shots: [{ ...shot, cont: false, title: '', visual: { ...visual, cut: 0 }, from: 0, frames: 100, n: x }] }} t={t} now={now} />; };
  if (t.skin !== 'combine') return one(t.skin, 1);
  return <AbsoluteFill>{['vox', 'zach', 'kurzgesagt'].map((skin, k) => { const a = k * 33.4, cut = `polygon(${a + 5}% 0, ${a + 38.4}% 0, ${a + 28.4}% 100%, ${a - 5}% 100%)`; return <AbsoluteFill key={skin} style={{ clipPath: k ? k === 2 ? `polygon(${a + 5}% 0, 100% 0, 100% 100%, ${a - 5}% 100%)` : cut : `polygon(0 0, ${a + 38.4}% 0, ${a + 28.4}% 100%, 0 100%)` }}>{one(skin, 1)}</AbsoluteFill>; })}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', width: '100%', height: '100%' }}><path d="M38.400 0 L28.400 100 M71.800 0 L61.800 100" stroke="#fff" strokeWidth={16} vectorEffect="non-scaling-stroke" /></svg></AbsoluteFill>;
};
const WIPE = 10;
export const Story = ({ t }) => {
  const now = useCurrentFrame(), parts = useMemo(() => partsOf(t), [t]), i = Math.max(0, parts.findLastIndex((p) => now >= p.from)), p = parts[i], k = i ? go(now - p.from, 0, WIPE) : 1;
  // Between two styles a slanted sheet slides across: the new one is under it.
  const x = -40 + k * 185, y = x - 42;
  return <AbsoluteFill>
    {k < 1 ? <AbsoluteFill><Part part={parts[i - 1]} t={t} now={now} /></AbsoluteFill> : null}
    <AbsoluteFill style={k < 1 ? { clipPath: `polygon(0 0, ${x}% 0, ${y}% 100%, 0 100%)` } : undefined}><Part part={p} t={t} now={now} /></AbsoluteFill>
    {k < 1 ? <AbsoluteFill style={{ clipPath: `polygon(${x - 5}% 0, ${x + 3}% 0, ${y + 3}% 100%, ${y - 5}% 100%)`, background: lookOf(t).accent }} /> : null}
  </AbsoluteFill>;
};
