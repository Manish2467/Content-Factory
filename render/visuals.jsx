import { Bare } from './bare.js';
import React from 'react';
import { AbsoluteFill, Freeze, Img, Loop, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

import { Animated, SceneTile } from './scenes.jsx';
import { Stage as Story } from './Stage.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const usePop = (delay = 0, damping = 15) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness: 150, mass: 0.8 } });
};
export const Icon = ({ svg, size, color, width = 1.6 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: svg }} />
);

// The area between the headline and the captions.
const Stage = ({ children, style }) => (
  <div style={{ position: 'absolute', left: 90, right: 90, top: 470, height: 760, display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>{children}</div>
);

const IconTile = ({ svg, label, i, n, look }) => {
  const p = usePop(6 + i * 14);
  const frame = useCurrentFrame();
  const size = [430, 370, 270, 370][n - 1];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, opacity: p, transform: `translateY(${(1 - p) * 90 + Math.sin((frame + i * 22) / 24) * 7}px) scale(${0.7 + p * 0.3})` }}>
      <div style={{ width: size, height: size, borderRadius: size * 0.24, background: i % 2 ? look.accent : look.card, display: 'grid', placeItems: 'center', boxShadow: '0 24px 60px rgba(0,0,0,.22)' }}>
        <Icon svg={svg} size={size * 0.6} color={i % 2 ? look.on : look.accent} />
      </div>
      {label ? <div style={{ fontSize: 46, fontWeight: 800, color: look.ink }}>{label}</div> : null}
    </div>
  );
};
const Icons = ({ visual, look }) => (
  <Stage style={{ flexWrap: 'wrap', gap: visual.svgs.length === 3 ? 34 : 56, alignContent: 'center' }}>
    {visual.svgs.map((svg, i) => <IconTile key={i} svg={svg} label={visual.labels?.[i]} i={i} n={visual.svgs.length} look={look} />)}
  </Stage>
);

const StackRow = ({ text, i, look }) => {
  const p = usePop(8 + i * 14);
  return (
    <div style={{ opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * -160}px)`, width: '100%', padding: '34px 48px', borderRadius: 30, background: i % 2 ? look.card : look.accent, color: i % 2 ? look.ink : look.on, fontSize: 62, fontWeight: 800, textAlign: 'center', boxShadow: '0 16px 36px rgba(0,0,0,.2)' }}>{text}</div>
  );
};
const Stack = ({ visual, look }) => (
  <Stage style={{ flexDirection: 'column', gap: 26 }}>{visual.items.map((t, i) => <StackRow key={i} text={t} i={i} look={look} />)}</Stage>
);

const Flow = ({ visual, look, frames }) => {
  const frame = useCurrentFrame();
  const n = visual.items.length;
  const gap = 720 / (n - 1);
  const pos = interpolate(frame, [22, Math.max(60, frames * 0.8)], [0, n - 1], clamp);
  const leg = Math.floor(pos), t = pos - leg;
  const eased = Math.min(n - 1, leg + t * t * (3 - 2 * t)); // pause a little at each stop
  return (
    <Stage style={{ display: 'block' }}>
      <div style={{ position: 'absolute', left: 76, top: 20, width: 10, height: 720, borderRadius: 5, background: look.card }} />
      <div style={{ position: 'absolute', left: 76, top: 20, width: 10, height: eased * gap, borderRadius: 5, background: look.accent }} />
      {visual.items.map((text, i) => {
        const on = eased >= i - 0.06;
        return (
          <div key={i} style={{ position: 'absolute', left: 44, top: 20 + i * gap - 37, display: 'flex', alignItems: 'center', gap: 52, opacity: interpolate(frame, [i * 7, i * 7 + 10], [0, 1], clamp) }}>
            <div style={{ width: 74, height: 74, borderRadius: 37, background: on ? look.accent : look.card, border: `8px solid ${on ? look.accent : look.second}`, boxSizing: 'border-box' }} />
            <div style={{ fontSize: 68, fontWeight: 800, color: look.ink, opacity: on ? 1 : 0.5 }}>{text}</div>
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 81 - 24, top: 20 + eased * gap - 24, width: 48, height: 48, borderRadius: 24, background: look.second, boxShadow: `0 0 50px 14px ${look.second}88` }} />
    </Stage>
  );
};

const Step = ({ text, i, look, tickAt }) => {
  const p = usePop(6 + i * 14);
  const t = usePop(tickAt, 11);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 40, width: '100%', padding: '30px 40px', borderRadius: 30, background: look.card, opacity: p, transform: `translateX(${(1 - p) * -120}px)` }}>
      <div style={{ width: 86, height: 86, flex: 'none', borderRadius: 24, border: `7px solid ${look.accent}`, background: t > 0.05 ? look.accent : 'transparent', display: 'grid', placeItems: 'center' }}>
        <div style={{ transform: `scale(${t})`, display: 'flex' }}><Icon svg='<path d="M5 12l5 5l10 -10"/>' size={64} color={look.on} width={3.4} /></div>
      </div>
      <div style={{ fontSize: 60, lineHeight: 1.15, fontWeight: 800, color: look.ink }}>{text}</div>
    </div>
  );
};
const Steps = ({ visual, look, frames }) => (
  <Stage style={{ flexDirection: 'column', gap: 28 }}>
    {visual.items.map((t, i) => <Step key={i} text={t} i={i} look={look} tickAt={30 + i * Math.max(16, (frames * 0.6) / visual.items.length)} />)}
  </Stage>
);

const Counter = ({ visual, look, frames }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [10, Math.min(frames * 0.55, 80)], [0, 1], clamp);
  const e = 1 - (1 - t) ** 3;
  const digits = Number.isInteger(visual.from) && Number.isInteger(visual.to) ? 0 : 1;
  const value = (visual.from + (visual.to - visual.from) * e).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const text = `${visual.prefix ?? ''}${value}${visual.suffix ?? ''}`;
  const longest = `${visual.prefix ?? ''}${Math.max(visual.from, visual.to).toLocaleString('en-IN')}${visual.suffix ?? ''}`.length;
  const size = Math.min(360, (/[\u0900-\u097f]/.test(text) ? 960 : 1400) / Math.max(3, longest));
  const share = visual.suffix === '%' ? visual.to / 100 : 1;
  const R = 330, C = 2 * Math.PI * R;
  return (
    <Stage style={{ flexDirection: 'column' }}>
      <svg width={740} height={740} style={{ position: 'absolute', transform: 'rotate(-90deg)' }}>
        <circle cx={370} cy={370} r={R} fill="none" stroke={look.card} strokeWidth={34} />
        <circle cx={370} cy={370} r={R} fill="none" stroke={look.accent} strokeWidth={34} strokeLinecap="round" strokeDasharray={`${C * e * share} ${C}`} />
      </svg>
      <div style={{ fontSize: Math.min(size, 260), lineHeight: 1, fontWeight: 800, color: look.ink, fontVariantNumeric: 'tabular-nums' }}>{text}</div>
      {visual.label ? <div style={{ fontSize: 42, fontWeight: 600, color: look.ink, maxWidth: 480, textAlign: 'center', lineHeight: 1.2, marginTop: 14 }}>{visual.label}</div> : null}
    </Stage>
  );
};

const Shade = () => (React.useContext(Bare) ? null : <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.25) 0%, rgba(0,0,0,.12) 30%, rgba(0,0,0,.12) 52%, rgba(0,0,0,.8) 80%)' }} />);
const Video = ({ visual, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clip = <OffthreadVideo muted src={staticFile(visual.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
  const len = visual.seconds ? Math.floor(visual.seconds * fps) - 2 : frames;
  return (
    <AbsoluteFill style={{ transform: `scale(${1.03 + (frame / frames) * 0.07})` }}>
      {len < frames ? <Loop durationInFrames={len}>{clip}</Loop> : clip}
    </AbsoluteFill>
  );
};
/** A clip from an animation skill. It plays to its end: a little faster in a short part, and the last picture stays in a long one. */
const Skill = ({ visual, frames }) => {
  const frame = useCurrentFrame() + (visual.offset ?? 0), { fps } = useVideoConfig(), all = Math.floor(visual.seconds * fps), part = visual.part ?? frames, rate = Math.min(1.6, Math.max(1, all / part)), last = Math.floor(all / rate) - 2;
  return <><Freeze frame={Math.min(frame, last)}><OffthreadVideo muted playbackRate={rate} src={staticFile(visual.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></Freeze>{visual.light ? null : <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 62%, rgba(0,0,0,.45) 78%)' }} />}</>;
};
const Still = ({ visual, frames }) => (
  <AbsoluteFill style={{ transform: `scale(${1.02 + (useCurrentFrame() / frames) * 0.1})` }}>
    <Img src={staticFile(visual.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
  </AbsoluteFill>
);

// A screenshot in a rounded card. Zooms between points and draws labelled boxes.
const Screen = ({ visual, look, frames }) => {
  const frame = useCurrentFrame();
  const points = [{ x: 50, y: 50, zoom: 1 }, ...(visual.focus ?? [])];
  const at = points.map((_, i) => (i / points.length) * frames);
  const ease = (key) => {
    let v = points[0][key];
    for (let i = 1; i < points.length; i++) {
      const t = interpolate(frame, [at[i], at[i] + 22], [0, 1], clamp);
      v += (points[i][key] - v) * t * t * (3 - 2 * t);
    }
    return v;
  };
  const zoom = ease('zoom'), x = ease('x'), y = ease('y');
  return (
    <Stage style={{ left: 60, right: 60 }}>
      <div style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 34, overflow: 'hidden', border: `8px solid ${look.card}`, boxShadow: '0 30px 80px rgba(0,0,0,.35)' }}>
        <div style={{ position: 'relative', transformOrigin: `${x}% ${y}%`, transform: `scale(${zoom})` }}>
          <Img src={staticFile(visual.src)} style={{ display: 'block', maxWidth: 944, maxHeight: 744 }} />
          {(visual.highlights ?? []).map((h, i) => {
            const t = interpolate(frame, [18 + i * 24, 30 + i * 24], [0, 1], clamp);
            return (
              <div key={i} style={{ position: 'absolute', left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%`, border: `${6 / zoom}px solid ${look.accent}`, borderRadius: 14 / zoom, opacity: t, transform: `scale(${1.3 - t * 0.3})` }}>
                {h.label ? <div style={{ position: 'absolute', left: 0, bottom: '100%', marginBottom: 8 / zoom, padding: `${4 / zoom}px ${16 / zoom}px`, borderRadius: 10 / zoom, background: look.accent, color: look.on, fontSize: 34 / zoom, fontWeight: 800, whiteSpace: 'nowrap' }}>{h.label}</div> : null}
              </div>
            );
          })}
        </div>
      </div>
    </Stage>
  );
};

// A real photo. Tall ones fill the frame; wide ones sit in a card over a soft copy of themselves.
const Photo = ({ visual, look, frames, n = 0 }) => {
  const frame = useCurrentFrame(), bare = React.useContext(Bare);
  const t = frame / Math.max(frames, 1), dir = n % 2 ? -1 : 1, cut = [[0, 0, 0], [0.36, 9, -4], [0.36, -9, 5], [0.18, 0, 0]][(visual.cut ?? 0) % 4];
  const move = `scale(${1.08 + cut[0] + t * 0.09}) translate(${cut[1] + dir * (t - 0.5) * 3}%, ${cut[2]}%)`;
  const p = usePop(0, 20);
  const fill = { width: '100%', height: '100%', objectFit: 'cover' };
  // Seen through a small frame, a tall picture is shown from its top, so nobody loses their head.
  if (visual.ratio < 0.95 && bare) return <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}><Img src={staticFile(visual.src)} style={{ ...fill, filter: 'blur(40px)', transform: 'scale(1.3)' }} /><Img src={staticFile(visual.src)} style={{ position: 'absolute', left: 0, top: 310, width: 1080, height: 1080 / visual.ratio, transformOrigin: '50% 12%', transform: `scale(${1 + (visual.cut ? 0.14 : 0) + t * 0.05})` }} /></AbsoluteFill>;
  if (visual.ratio < 0.95) return <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}><Img src={staticFile(visual.src)} style={{ ...fill, transform: move }} /><Shade /></AbsoluteFill>;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(visual.soft ?? visual.src)} style={{ ...fill, transform: 'scale(1.15)', opacity: 0.62 }} />
      <Shade />
      <div style={{ position: 'absolute', left: 50, right: 50, top: 475, height: 750, borderRadius: 44, overflow: 'hidden', border: `8px solid ${look.accent}`, boxSizing: 'border-box', boxShadow: '0 36px 90px rgba(0,0,0,.5)', transform: `scale(${visual.cut ? 1 : 0.9 + p * 0.1})` }}>
        <Img src={staticFile(visual.src)} style={{ ...fill, transform: move }} />
      </div>
    </AbsoluteFill>
  );
};

// One photo per item of a spoken list, arriving as it is said.
const Tile = ({ tile, i, n, look, tall }) => {
  const p = usePop(tile.at, 16);
  const frame = useCurrentFrame();
  const wide = !tall && (n === 2 || (n === 3 && i === 0));
  return (
    <div style={{ position: 'relative', width: wide ? 940 : tall && n === 3 ? 304 : 458, height: tall && n < 4 ? (n === 3 ? 470 : 620) : 382, borderRadius: 36, overflow: 'hidden', opacity: Math.min(1, p * 1.5), transform: `scale(${0.75 + p * 0.25})`, boxShadow: '0 22px 50px rgba(0,0,0,.35)', background: look.card }}>
      {tile.scene ? <SceneTile scene={tile.scene} wide={wide} /> : tile.plain ? <div style={{ position: 'absolute', inset: 0, background: '#fff', padding: tile.label ? '14px 14px 84px' : 14, boxSizing: 'border-box' }}><Img src={staticFile(tile.src)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>
        : <Img src={staticFile(tile.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: tile.ratio < 1 ? '50% 18%' : '50% 50%', transform: `scale(${1.04 + Math.max(0, frame - tile.at) * 0.0007})` }} />}
      {tile.label ? <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: tile.plain ? '8px 22px 14px' : '60px 22px 16px', background: tile.plain ? '#fff' : 'linear-gradient(0deg, rgba(0,0,0,.85), rgba(0,0,0,0))', color: tile.plain ? '#14161c' : '#fff', fontSize: [...tile.label].length > 16 && !wide ? 38 : 50, lineHeight: 1.15, fontWeight: 800 }}>{tile.label}</div> : null}
    </div>
  );
};
const Grid = ({ visual, look }) => (
  <Stage style={{ left: 60, right: 60, top: 455, height: 800, flexWrap: 'wrap', gap: 24, alignContent: 'center' }}>{visual.tiles.map((t, i) => <Tile key={i} tile={t} i={i} n={visual.tiles.length} look={look} tall={visual.tiles.some((x) => x.ratio < 0.95 && !x.plain)} />)}</Stage>
);

const show = (n) => n.toLocaleString('en-IN', { maximumFractionDigits: 1 });
const grow = (frame, from, len = 26) => { const t = interpolate(frame, [from, from + len], [0, 1], clamp); return 1 - (1 - t) ** 3; };
const Bars = ({ visual, look }) => {
  const frame = useCurrentFrame(), n = visual.data.length, top = Math.max(...visual.data.map((d) => d.value), 1);
  const size = n > 4 ? 42 : 56;
  return (
    <Stage style={{ alignItems: 'flex-end', gap: n > 4 ? 22 : 40, borderBottom: `6px solid ${look.second}`, height: 690 }}>
      {visual.data.map((d, i) => {
        const g = grow(frame, 8 + i * 10), last = i === n - 1;
        return (
          <div key={i} style={{ position: 'relative', flex: 1, maxWidth: 220, height: Math.max(8, (d.value / top) * 560 * g), borderRadius: '24px 24px 0 0', background: last ? look.accent : look.card }}>
            <div style={{ position: 'absolute', bottom: '100%', left: -30, right: -30, textAlign: 'center', fontSize: size, fontWeight: 800, color: look.ink, marginBottom: 8 }}>{show(Math.round(d.value * g * 10) / 10)}{visual.unit === '%' ? '%' : ''}</div>
            <div style={{ position: 'absolute', top: '100%', left: -30, right: -30, textAlign: 'center', fontSize: size * 0.82, fontWeight: 600, color: look.ink, marginTop: 16 }}>{d.label}</div>
          </div>
        );
      })}
    </Stage>
  );
};
const Line = ({ visual, look, frames }) => {
  const frame = useCurrentFrame(), d = visual.data, top = Math.max(...d.map((x) => x.value), 1);
  const g = grow(frame, 8, Math.min(70, Math.max(30, frames * 0.6)));
  const pts = d.map((x, i) => [60 + (i * 780) / (d.length - 1), 600 - (x.value / top) * 480]);
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), total = lens.reduce((a, b) => a + b, 0);
  let run = 0; const at = [0, ...lens.map((l) => (run += l) / total)];
  return (
    <Stage>
      <svg width={900} height={720} viewBox="0 0 900 720" style={{ overflow: 'visible' }}>
        {[120, 280, 440, 600].map((y) => <line key={y} x1={20} x2={880} y1={y} y2={y} stroke={look.second} strokeWidth={3} opacity={0.35} />)}
        <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={look.accent} strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={total} strokeDashoffset={total * (1 - g)} />
        {pts.map(([x, y], i) => { const on = g >= at[i] - 0.01 ? 1 : 0; return <g key={i} opacity={on}><circle cx={x} cy={y} r={17} fill={look.ink} /><text x={x} y={y - 36} textAnchor="middle" fontSize={44} fontWeight={800} fill={look.ink}>{show(d[i].value)}{visual.unit === '%' ? '%' : ''}</text><text x={x} y={670} textAnchor="middle" fontSize={40} fontWeight={600} fill={look.ink}>{d[i].label}</text></g>; })}
      </svg>
    </Stage>
  );
};
const Range = ({ visual, look }) => {
  const frame = useCurrentFrame(), { from, to, max, unit } = visual, W = 860;
  const a = grow(frame, 6, 18), b = grow(frame, 18, 34), end = from + (to - from) * b;
  const step = max <= 6 ? 1 : max <= 12 ? 2 : Math.ceil(max / 6);
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  return (
    <Stage style={{ flexDirection: 'column', gap: 90 }}>
      <div style={{ textAlign: 'center', color: look.ink, opacity: a }}>
        <div style={{ fontSize: 210, lineHeight: 1, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{show(from)}<span style={{ color: look.accent, padding: '0 26px' }}>–</span>{show(Math.round(end * 10) / 10)}</div>
        <div style={{ fontSize: 76, fontWeight: 800, marginTop: 14 }}>{unit}</div>
      </div>
      <div style={{ position: 'relative', width: W, height: 130 }}>
        <div style={{ position: 'absolute', inset: '0 0 auto', height: 56, borderRadius: 28, background: look.card }} />
        <div style={{ position: 'absolute', top: 0, height: 56, borderRadius: 28, left: (from / max) * W, width: Math.max(56 * a, ((end - from) / max) * W), background: look.accent }} />
        {ticks.map((t) => <div key={t} style={{ position: 'absolute', top: 74, left: (t / max) * W - 40, width: 80, textAlign: 'center', fontSize: 44, fontWeight: 600, color: look.ink }}>{t}</div>)}
      </div>
    </Stage>
  );
};
const Level = ({ text, i, n, on, look }) => {
  const p = usePop(4 + i * 5, 18), lit = usePop(30, 11);
  const h = 170 + (i * 470) / Math.max(1, n - 1);
  return (
    <div style={{ width: 880 / n - 18, height: h * Math.min(1, p), borderRadius: 24, background: on ? look.accent : look.card, transform: on ? `scale(${1 + lit * 0.06})` : 'none', transformOrigin: 'bottom', display: 'flex', justifyContent: 'center', paddingTop: 26, boxSizing: 'border-box', fontSize: on ? 68 : 54, fontWeight: 800, color: on ? look.on : look.ink, boxShadow: on ? `0 0 70px ${look.accent}66` : 'none' }}>
      <span style={{ opacity: on ? 1 : 0.65 }}>{text}</span>
    </div>
  );
};
const Levels = ({ visual, look }) => (
  <Stage style={{ alignItems: 'flex-end', gap: 18 }}>{visual.items.map((t, i) => <Level key={i} text={t} i={i} n={visual.items.length} on={visual.on.includes(i)} look={look} />)}</Stage>
);

/** The real app or brand: its own screenshot and logo. */
export const App = ({ visual, look, frames, n = 0 }) => {
  const frame = useCurrentFrame(), t = frame / Math.max(frames, 1), cut = visual.cut ?? 0;
  const p = usePop(0, 15), q = usePop(9, 12), side = (n + cut) % 2 ? -1 : 1, first = cut ? 1 : p;
  return (
    <AbsoluteFill style={{ background: '#0c1020', overflow: 'hidden' }}>
      <Img src={staticFile(visual.icon ?? visual.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(60px) saturate(1.2)', transform: 'scale(1.5)', opacity: 0.75 }} />
      <Shade />
      {visual.plain
        ? <Stage><Img src={staticFile(visual.src)} style={{ width: 620, maxHeight: 620, objectFit: 'contain', borderRadius: 110, background: '#fff', transform: `scale(${(0.7 + first * 0.3) * (1 + t * 0.06)})`, boxShadow: '0 40px 100px rgba(0,0,0,.45)' }} /></Stage>
        : <div style={{ position: 'absolute', left: 0, right: 0, top: 440, height: 800, overflow: 'hidden', borderRadius: 1 }}>
          <Img src={staticFile(visual.src)} style={{ position: 'absolute', left: cut ? 170 : 290, top: cut ? -160 : 0, width: cut ? 740 : 450, borderRadius: 44, border: '8px solid #fff', boxSizing: 'border-box', boxShadow: '0 36px 90px rgba(0,0,0,.5)', transform: `translateX(${(1 - first) * 300 * side}px) translateY(${-t * (cut ? 90 : 26)}px) rotate(${side * (cut ? 0 : 3 - t * 1.5)}deg) scale(${1 + t * 0.03})` }} />
        </div>}
      {visual.icon && !visual.plain ? <Img src={staticFile(visual.icon)} style={{ position: 'absolute', top: 800, [side > 0 ? 'left' : 'right']: 70, width: 250, height: 250, borderRadius: 58, transform: `scale(${cut ? 1 : q}) rotate(${-side * 6}deg)`, boxShadow: '0 24px 60px rgba(0,0,0,.5)' }} /> : null}
    </AbsoluteFill>
  );
};
/** A text message arriving on a phone, with the words from the script. */
const Message = ({ visual, frames }) => {
  const frame = useCurrentFrame(), p = usePop(6, 13), bell = usePop(2, 9);
  const shown = Math.ceil(interpolate(frame, [14, Math.min(frames * 0.7, 90)], [0, visual.text.split(' ').length], clamp));
  const shake = frame < 16 ? Math.sin(frame * 2.4) * 9 : 0, long = visual.text.length > 90;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(160deg, #3B2F86, #161A3F)' }}>
      <div style={{ position: 'absolute', left: 170, top: 450, width: 740, height: 1000, borderRadius: 90, background: '#0b0f22', padding: 24, boxSizing: 'border-box', transform: `translateX(${shake}px)`, boxShadow: '0 50px 120px rgba(0,0,0,.6)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 70, background: 'linear-gradient(170deg, #7FA8F5, #C9B6F2)' }} />
      </div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 590, borderRadius: 48, background: '#fff', padding: '34px 42px 40px', color: '#1b2140', opacity: Math.min(1, p * 1.5), transform: `translate(${shake}px, ${(1 - p) * -160}px) scale(${0.86 + p * 0.14})`, boxShadow: '0 34px 80px rgba(0,0,0,.45)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 38, fontWeight: 600, color: '#5a6480', marginBottom: 14 }}>
          <div style={{ width: 66, height: 66, borderRadius: 20, background: '#2FB457', display: 'grid', placeItems: 'center' }}><Icon size={44} color="#fff" width={2} svg='<path d="M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3z"/>' /></div>{visual.from}
        </div>
        <div style={{ fontSize: long ? 50 : 60, lineHeight: 1.3, fontWeight: 800 }}>{visual.text.split(' ').map((w, i) => <span key={i} style={{ opacity: i < shown ? 1 : 0 }}>{w} </span>)}</div>
      </div>
      <div style={{ position: 'absolute', right: 66, top: 545, width: 88, height: 88, borderRadius: 44, background: '#E4453A', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 52, fontWeight: 800, transform: `scale(${bell})` }}>1</div>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,12,34,.3), rgba(8,12,34,0) 26%, rgba(8,12,34,0) 60%, rgba(8,12,34,.85) 70%)' }} />
    </AbsoluteFill>
  );
};

const DIAGRAMS = { bars: Bars, line: Line, range: Range, levels: Levels, stack: Stack, flow: Flow, steps: Steps, counter: Counter };
export const isPhoto = (v) => ['video', 'image', 'photo', 'scene', 'app', 'message', 'stage', 'skill'].includes(v.type);
export const Visual = (props) => {
  const { visual } = props;
  if (visual.type === 'video') return <><Video {...props} /><Shade /></>;
  if (visual.type === 'skill') return <Skill {...props} />;
  if (visual.type === 'image') return <><Still {...props} /><Shade /></>;
  if (visual.type === 'photo') return <Photo {...props} />;
  if (visual.type === 'scene') return <Animated {...props} />;
  if (visual.type === 'stage') return <Story {...props} />;
  if (visual.type === 'app') return <App {...props} />;
  if (visual.type === 'message') return <Message {...props} />;
  if (visual.type === 'grid') return <Grid {...props} />;
  if (visual.type === 'icons') return <Icons {...props} />;
  if (visual.type === 'screen') return <Screen {...props} />;
  const D = DIAGRAMS[visual.style];
  return D ? <D {...props} /> : null;
};
