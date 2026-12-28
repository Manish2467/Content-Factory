import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { FONT, lookOf } from './theme.js';
import { FLAT_SKINS } from './skins2d.jsx';
import { Backdrop } from './Reel.jsx';
import { App, Icon } from './visuals.jsx';
import { Animated, Styled } from './scenes.jsx';
import { Stage } from './Stage.jsx';
import { Poster } from './formats/index.jsx';

const RED = '#E3231B';
const wide = (text) => text.replace(/[\p{Mn}\p{Cf}]/gu, '').length; // vowel signs above and below take no room
/** The largest size at which the title stays on three lines or fewer and its longest word on one. */
export const sizeOf = (title, room = 920) => {
  const n = wide(title), longest = Math.max(...title.split(/\s+/).map(wide));
  return Math.round(Math.min(n > 30 ? 138 : n > 22 ? 156 : n > 14 ? 178 : 214, room / (longest * 0.62)));
};
const Title = ({ title, mark, size, color, chip, chipInk, line }) => {
  const i = mark ? title.indexOf(mark) : -1;
  const edge = line ? { WebkitTextStroke: `${Math.round(size * 0.11)}px ${line}`, paintOrder: 'stroke fill' } : {};
  return (
    <div style={{ fontSize: size, fontWeight: 800, lineHeight: 1.2, color, textWrap: 'balance', textShadow: line && line !== '#FFFFFF' ? '0 14px 40px rgba(0,0,0,.55)' : 'none', ...edge }}>
      {i < 0 ? title : <>{title.slice(0, i)}{mark.split(' ').map((w, k) => <React.Fragment key={k}>{k ? ' ' : ''}<span style={{ display: 'inline-block', background: chip, color: chipInk, borderRadius: size * 0.14, padding: `0 ${size * 0.13}px`, lineHeight: 1.24, margin: `${size * 0.04}px 0`, WebkitTextStroke: '0 transparent', textShadow: 'none' }}>{w}</span></React.Fragment>)}{title.slice(i + mark.length)}</>}
    </div>
  );
};

// Everything important stays inside the middle 1080x1350, which profile grids crop to.
export const Cover = ({ timeline: t }) => {
  if (!t) return <AbsoluteFill style={{ background: '#10162F' }} />;
  const look = lookOf(t.skin === 'combine' ? { ...t, skin: 'zach' } : t);
  const { title, subtitle, style, svg, photo, logo, back, scene, mark, danger } = t.cover, full = back || scene;
  // On a picture the colour must stand out, so a dark one becomes yellow.
  const loud = parseInt(look.accent.slice(1, 3), 16) + parseInt(look.accent.slice(3, 5), 16) * 2 > 380 ? { bg: look.accent, ink: '#111111' } : { bg: '#FFD21F', ink: '#111111' };
  const size = sizeOf(title, style === 1 ? 860 : 920), page = scene && !back && style === 0 ? FLAT_SKINS[t.skin]?.paper : null; // a paper style keeps its paper on the thumbnail
  const sub = subtitle ? <div style={{ display: 'inline-block', marginTop: 34, padding: '10px 34px 12px', borderRadius: 18, background: style === 1 ? look.on : danger ? RED : '#FFFFFF', color: style === 1 ? look.accent : danger ? '#FFFFFF' : '#111111', fontSize: wide(subtitle) > 26 ? 50 : 60, fontWeight: 800, lineHeight: 1.3, transform: style === 1 ? 'none' : 'rotate(-2deg)', boxShadow: '0 16px 36px rgba(0,0,0,.35)' }}>{subtitle}</div> : null;
  const own = t.format && scene && !back && !['app', 'stage'].includes(scene.type); // the picture as this style would show it
  const zoom = own ? 1 : style === 2 ? 1.1 : scene?.type === 'app' || scene?.type === 'stage' ? 1 : scene ? 1.3 : 1.06;
  const picture = (
    <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: scene ? '50% 58%' : '50% 40%', top: style === 1 ? -230 : scene && style === 0 ? -90 : 0, filter: 'saturate(1.14) contrast(1.04)' }}>
      {back ? <Img src={staticFile(back)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : !scene ? null : own ? <Poster t={t} visual={scene} /> : scene.type === 'stage' ? <Stage visual={scene} frames={1} still /> : scene.type === 'app' ? <App visual={{ ...scene, cut: 1 }} look={look} frames={1} /> : <Styled t={t}><Animated visual={scene} still /></Styled>}
    </AbsoluteFill>
  );
  const art = photo
    ? <Img src={staticFile(photo)} style={{ maxHeight: 640, maxWidth: 860, objectFit: 'contain', filter: 'drop-shadow(0 30px 50px rgba(0,0,0,.4))' }} />
    : full ? null : <div style={{ width: 400, height: 400, borderRadius: 104, background: look.accent, display: 'grid', placeItems: 'center', transform: 'rotate(-6deg)', boxShadow: '0 34px 80px rgba(0,0,0,.3)' }}><Icon svg={svg} size={260} color={look.on} width={1.5} /></div>;
  const words = style === 1
    ? <><Title title={title} mark={mark} size={size} color={look.on} chip={look.on} chipInk={look.accent} />{sub}</>
    : <><Title title={title} mark={mark} size={size} color={page ? look.ink : '#FFFFFF'} chip={loud.bg} chipInk={loud.ink} line={page ? '#FFFFFF' : '#0B0B0B'} />{sub}</>;
  const place = style === 1 ? { left: 0, right: 0, bottom: 0, padding: '64px 90px 330px', background: look.accent, borderRadius: '70px 70px 0 0', boxShadow: '0 -20px 70px rgba(0,0,0,.35)' } : { left: 70, right: 70, bottom: 320 };
  const handle = <div style={{ position: 'absolute', top: 1660, width: '100%', textAlign: 'center', fontSize: 40, fontWeight: 700, color: style === 1 ? look.on : style === 2 || page ? look.ink : '#fff', opacity: 0.85 }}>{t.channel.handle}</div>;
  const sign = logo ? <div style={{ position: 'absolute', top: 300, right: 80, padding: 26, borderRadius: 32, background: '#fff' }}><Img src={staticFile(logo)} style={{ display: 'block', height: 110, maxWidth: 260, objectFit: 'contain' }} /></div> : null;
  // The picture in a frame under the words.
  if (style === 2 && full) return (
    <AbsoluteFill style={{ fontFamily: FONT, background: look.bg[0], overflow: 'hidden' }}>
      <Backdrop look={look} still />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 300, bottom: 340, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 56, textAlign: 'center' }}>
        <Title title={title} mark={mark} size={size} color={look.ink} chip={look.accent} chipInk={look.on} />
        <div style={{ position: 'relative', flex: 1, width: 940 }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 56, overflow: 'hidden', border: `16px solid ${look.accent}`, boxShadow: '0 40px 90px rgba(0,0,0,.45)' }}>
            {back ? picture : <div style={{ position: 'absolute', left: -86, top: '50%', width: 1080, height: 1920, marginTop: -1100 }}>{picture}</div>}
          </div>
          {sub ? <div style={{ position: 'absolute', left: 0, right: 0, bottom: -44 }}>{sub}</div> : null}
        </div>
      </div>
      {handle}
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ fontFamily: FONT, background: look.bg[0], overflow: 'hidden' }}>
      <Backdrop look={look} still />
      {full ? picture : null}
      {full && style !== 1 ? <AbsoluteFill style={{ background: page ? `linear-gradient(180deg, ${look.bg[0]}00 40%, ${look.bg[0]}d9 60%, ${look.bg[0]} 100%)` : 'linear-gradient(180deg, rgba(0,0,0,0) 46%, rgba(6,8,12,.72) 72%, rgba(6,8,12,.94) 100%)' }} /> : null}
      <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 60, textAlign: 'center', ...place }}>{art}<div>{words}</div></div>
      {sign}
      {handle}
    </AbsoluteFill>
  );
};
