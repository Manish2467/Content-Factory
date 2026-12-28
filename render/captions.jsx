// Eleven ways to write the words on the screen. The ideas come from the caption designs of Subtle (MIT, see skills/README.md);
// here they are drawn again for Nepali letters, for our space above the name, and for the colours of the business.
import React from 'react';
import { cl, fit, go, letters, mix, pageAt, rnd, spring } from './formats/common.jsx';

const { max, min, sin, floor } = Math;
const HEAVY = 'Poppins, Mukta, "Kohinoor Devanagari", sans-serif', INK = '#17151c';
const SMALL = new Set('यो त्यो यस त्यस र पनि छ छन् हो हुन् को का की ले लाई मा बाट सँग गर्न गर्नु गर्छ भने तर अनि कि के यी ती हाम्रो तपाईं तपाईंको the and for with that this from your you are was were have has will can into about their they them what when how why'.split(' '));
const bare = (w) => w.replace(/[^\p{L}\p{M}\p{N}]/gu, '');
/** The word that matters most on a page: a number, else the longest one that says something. -1 when there is none. */
export function keyWord(words) {
  const n = words.findIndex((w) => /[\p{Nd}]/u.test(w.text)); if (n >= 0) return n;
  let best = -1, size = 3;
  words.forEach((w, i) => { const t = bare(w.text), l = letters(t); if (l > size && !SMALL.has(t.toLowerCase())) { best = i; size = l; } });
  return best;
}
const light = (c) => { const [r, g, b] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150; };
const on = (c) => (light(c) ? INK : '#fff');
/** The colour of the business when it can be read on a dark picture, else a warm yellow. */
const bright = (c) => (light(c) ? c : '#ffd23f');
const stroke = (w, c = INK) => ({ WebkitTextStroke: `${w}px ${c}`, paintOrder: 'stroke fill' });
/** Shares the words over lines of nearly the same length. */
export function linesOf(words, most) {
  const all = words.reduce((n, w) => n + letters(w.text) + 1, 0), count = min(most, words.length, max(1, Math.ceil(all / 13))), out = [[]]; let n = 0;
  words.forEach((w, i) => { const l = letters(w.text) + 1; if (out.at(-1).length && out.length < count && n + l / 2 > (all * out.length) / count) out.push([]); out.at(-1).push({ ...w, i }); n += l; });
  return out;
}
const Row = ({ children, style }) => <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '0 .26em', ...style }}>{children}</div>;

const LOOKS = {
  // Heavy letters with a thick edge. Every word pops in, and the one being said swells and takes the colour.
  punch: ({ page, now, at, size, accent }) => <Row style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: size(92), lineHeight: 1.32, gap: '0 .42em' }}>{page.words.map((w, i) => { const p = spring(now, w.from - 2, 7), here = i === at; return <span key={i} style={{ color: here ? bright(accent) : '#fff', ...stroke(22), opacity: go(now, w.from - 3, w.from), transform: `scale(${mix(0.5, 1, p) + (here ? 0.1 * go(now, w.from, w.from + 4) : 0)})` }}>{w.text}</span>; })}</Row>,
  // The whole line stands dim; each word lights up when it is said and stays lit.
  karaoke: ({ page, now, size, accent, key }) => <Row style={{ fontSize: size(80), fontWeight: 800, lineHeight: 1.36 }}>{page.words.map((w, i) => { const g = go(now, w.from - 2, w.from + 4); return <span key={i} style={{ color: i === key && g > 0.5 ? bright(accent) : '#fff', opacity: mix(0.5, 1, g), ...stroke(12, 'rgba(18,16,26,.9)') }}>{w.text}</span>; })}</Row>,
  // The news look: all words yellow, the one being said white, on a dark strip with a line of colour.
  news: ({ page, at, size, now, accent }) => { const p = go(now, page.from - 1, page.from + 6); return <div style={{ background: 'rgba(14,16,28,.86)', borderLeft: `16px solid ${accent}`, padding: '16px 38px 20px 34px', maxWidth: 960, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)` }}><Row style={{ fontSize: size(76, 850), fontWeight: 800, lineHeight: 1.32, justifyContent: 'flex-start' }}>{page.words.map((w, i) => <span key={i} style={{ color: i === at ? '#fff' : '#ffdf4a' }}>{w.text}</span>)}</Row></div>; },
  // A light rounded label. Words turn from grey to black as they are said.
  chip: ({ page, now, size }) => <div style={{ background: 'rgba(250,249,252,.95)', borderRadius: 40, padding: '18px 44px 22px', maxWidth: 960, boxShadow: '0 14px 34px rgba(10,10,30,.28)', transform: `scale(${mix(0.86, 1, spring(now, page.from, 8))})` }}><Row style={{ fontSize: size(72, 850), fontWeight: 800, lineHeight: 1.32 }}>{page.words.map((w, i) => <span key={i} style={{ color: INK, opacity: mix(0.38, 1, go(now, w.from - 2, w.from + 3)) }}>{w.text}</span>)}</Row></div>,
  // Frosted glass: the picture shines through, softly.
  glass: ({ page, now, size, accent, key }) => <div style={{ background: 'rgba(34,32,48,.52)', backdropFilter: 'blur(22px) saturate(1.3)', border: '3px solid rgba(255,255,255,.34)', borderRadius: 64, padding: '20px 52px 24px', maxWidth: 960, boxShadow: 'inset 0 3px 0 rgba(255,255,255,.3), 0 16px 40px rgba(8,8,26,.3)', opacity: go(now, page.from - 2, page.from + 4) }}><Row style={{ fontSize: size(70, 830), fontWeight: 600, lineHeight: 1.34, textShadow: '0 2px 8px rgba(0,0,0,.4)' }}>{page.words.map((w, i) => <span key={i} style={{ color: i === key ? bright(accent) : '#fff', opacity: mix(0.55, 1, go(now, w.from - 2, w.from + 4)) }}>{w.text}</span>)}</Row></div>,
  // A calm dark card. The words are there at once and the one that matters is coloured.
  card: ({ page, now, size, accent, key }) => <div style={{ background: 'rgba(17,16,24,.93)', borderRadius: 26, padding: '24px 48px 30px', maxWidth: 960, transform: `translateY(${(1 - go(now, page.from - 2, page.from + 5)) * 22}px)`, opacity: go(now, page.from - 2, page.from + 4) }}><Row style={{ fontSize: size(74, 840), fontWeight: 600, lineHeight: 1.34, color: '#fbf7ee' }}>{page.words.map((w, i) => <span key={i} style={i === key ? { color: bright(accent), fontWeight: 800 } : undefined}>{w.text}</span>)}</Row></div>,
  // One bubble for each line, like messages, each a little to the side of the last.
  sticker: ({ page, now, size, accent }) => { const lines = linesOf(page.words, 2), tilt = floor(page.from / 7) % 2 ? 2.2 : -2.2; return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `rotate(${tilt}deg)` }}>{lines.map((l, k) => { const p = spring(now, l[0].from - 3, 8); return <div key={k} style={{ background: accent, color: on(accent), borderRadius: 30, border: '7px solid #fff', padding: '4px 34px 10px', marginTop: k ? -8 : 0, transform: `translateX(${(k - (lines.length - 1) / 2) * 74}px) scale(${p})`, boxShadow: '0 12px 24px rgba(10,10,30,.3)', fontSize: size(76, 1500), lineHeight: 1.32, fontWeight: 800, whiteSpace: 'nowrap' }}>{l.map((w) => <span key={w.i} style={{ opacity: mix(0.55, 1, go(now, w.from - 2, w.from + 2)) }}>{w.i > l[0].i ? ' ' : ''}{w.text}</span>)}</div>; })}</div>; },
  // Every line in a solid block that slides up and stays, one on the other.
  block: ({ page, now, size, accent, key }) => <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>{linesOf(page.words, 2).map((l, k) => { const p = go(now, l[0].from - 4, l[0].from + 4), hot = l.some((w) => w.i === key); return <div key={k} style={{ background: hot ? accent : INK, color: hot ? on(accent) : '#fff', padding: '2px 30px 8px', fontFamily: HEAVY, fontWeight: 900, fontSize: size(72, 1420), lineHeight: 1.36, whiteSpace: 'nowrap', transform: `translateY(${(1 - p) * 60}px)`, opacity: p, boxShadow: '0 10px 0 rgba(0,0,0,.22)' }}>{l.map((w) => w.text).join(' ')}</div>; })}</div>,
  // Round heavy letters that jump in on a curve, each word with its own tilt.
  bounce: ({ page, now, at, size, accent }) => <Row style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: size(90), lineHeight: 1.34, gap: '0 .42em' }}>{page.words.map((w, i) => { const p = spring(now, w.from - 2, 9), t = cl((now - w.from + 2) / 9), tilt = (rnd(i, page.from) - 0.5) * 9; return <span key={i} style={{ color: i === at ? bright(accent) : '#fff', ...stroke(20), filter: `drop-shadow(0 9px 0 ${INK})`, opacity: t > 0 ? 1 : 0, transform: `translateY(${(1 - p) * 90 - sin(t * Math.PI) * 26}px) rotate(${tilt * (2 - p)}deg)` }}>{w.text}</span>; })}</Row>,
  // The word that matters is much bigger than the others.
  big: ({ page, now, accent, key }) => { const k = key < 0 ? page.words.length - 1 : key, hot = page.words[k], line = (list) => list.length ? <Row style={{ fontSize: min(54, fit(list.map((w) => w.text).join(' '), 900, 54)), fontWeight: 800, lineHeight: 1.28, color: '#fff', ...stroke(13) }}>{list.map((w, i) => <span key={i} style={{ opacity: go(now, w.from - 3, w.from + 2) }}>{w.text}</span>)}</Row> : null, p = spring(now, hot.from - 3, 8); return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>{line(page.words.slice(0, k))}<div style={{ fontFamily: HEAVY, fontWeight: 900, fontSize: fit(hot.text, 900, 146), lineHeight: 1.16, color: bright(accent), ...stroke(24), opacity: go(now, hot.from - 4, hot.from), transform: `scale(${mix(0.7, 1, p)}) skewX(-6deg)`, margin: '14px 0 8px' }}>{hot.text}</div>{line(page.words.slice(k + 1))}</div>; },
  // Words fall on a pile, each at its own size and angle.
  pile: ({ page, now, size, accent, key }) => <Row style={{ fontFamily: HEAVY, fontWeight: 900, gap: '0 .3em', transform: `rotate(${floor(page.from / 5) % 2 ? -4 : 4}deg)`, lineHeight: 1.16 }}>{page.words.map((w, i) => { const p = go(now, w.from - 2, w.from + 2); return <span key={i} style={{ fontSize: size(i === key ? 112 : 78), color: i === key ? bright(accent) : '#fff', ...stroke(20), opacity: p, transform: `rotate(${(rnd(i, page.from + 3) - 0.5) * 12}deg) scale(${mix(1.4, 1, p)})`, position: 'relative', zIndex: i }}>{w.text}</span>; })}</Row>,
};

/** The words of a video in the chosen look. */
export const CaptionLook = ({ id, captions, now, look }) => {
  const draw = LOOKS[id], page = pageAt(captions, now); if (!draw || !page) return null;
  const text = page.words.map((w) => w.text).join(' '), at = max(0, page.words.findLastIndex((w) => now >= w.from));
  return <div style={{ position: 'absolute', left: 50, right: 50, top: 1280, height: 262, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{draw({ page, now, at, look, accent: look.accent, key: keyWord(page.words), size: (big, room = 920) => fit(text, room, big, 2) })}</div>;
};
