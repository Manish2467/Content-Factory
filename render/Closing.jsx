import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from './Reel.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const Sign = ({ d }) => <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" style={{ flex: 'none' }}><path d={d} fill="currentColor" /></svg>;
// The last seconds: who made this and how to reach them.
export const Closing = ({ end, look }) => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const up = (delay) => { const p = spring({ frame: frame - delay, fps, config: { damping: 18, stiffness: 140 } }); return { opacity: Math.min(1, p * 1.3), transform: `translateY(${(1 - p) * 70}px)` }; };
  const size = end.name.length > 22 ? 84 : end.name.length > 14 ? 108 : 136;
  return (
    <AbsoluteFill style={{ opacity: interpolate(frame, [0, 7], [0, 1], clamp) }}>
      <Backdrop look={look} />
      <div style={{ position: 'absolute', inset: '330px 90px 480px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 44, textAlign: 'center', color: look.ink }}>
        {end.logo ? <div style={up(2)}><Img src={staticFile(end.logo)} style={{ display: 'block', maxWidth: 760, maxHeight: 440, objectFit: 'contain' }} /></div> : null}
        <div style={{ ...up(6), fontSize: size, fontWeight: 800, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{end.name}</div>
        {end.line ? <div style={{ ...up(11), fontSize: 60, fontWeight: 600, lineHeight: 1.35, textWrap: 'balance' }}>{end.line}</div> : null}
        {[end.phone, end.contact].filter(Boolean).map((x, i) => <div key={i} style={{ ...up(16 + i * 4), display: 'flex', alignItems: 'center', gap: 22, padding: '22px 48px', borderRadius: 28, background: look.accent, color: look.on, fontSize: x.length > 26 ? 46 : 60, fontWeight: 800, overflowWrap: 'anywhere' }}>{x === end.phone ? <Sign d="M6.6 10.8a15 15 0 0 0 6.600 6.600l2.200-2.200a1 1 0 0 1 1-.25 11.400 11.400 0 0 0 3.600.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.500a1 1 0 0 1 1 1c0 1.250.2 2.450.57 3.570a1 1 0 0 1-.25 1z" /> : null}<span>{x}</span></div>)}
        {end.place ? <div style={{ ...up(22), display: 'flex', alignItems: 'center', gap: 18, fontSize: end.place.length > 30 ? 46 : 56, fontWeight: 600, lineHeight: 1.3 }}><Sign d="M12 2a7 7 0 0 0-7 7c0 5.200 7 13 7 13s7-7.800 7-13a7 7 0 0 0-7-7zm0 9.500a2.500 2.500 0 1 1 0-5 2.500 2.500 0 0 1 0 5z" /><span>{end.place}</span></div> : null}
      </div>
    </AbsoluteFill>
  );
};
