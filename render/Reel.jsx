import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT, LOOKS, lookOf } from './theme.js';
import { FLAT_SKINS } from './skins2d.jsx';
import { Closing } from './Closing.jsx';
import { Story, footOf, skinAt } from './formats/index.jsx';
import { CaptionLook } from './captions.jsx';
import { KEEPS_WORDS, captionLook } from '../src/captionlooks.js';
import { Animated, Styled } from './scenes.jsx';
import { Moment } from './Stage.jsx';
import { Visual, isPhoto } from './visuals.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

export const Backdrop = ({ look, still = false }) => {
  const frame = useCurrentFrame();
  const t = still ? 60 : frame;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(165deg, ${look.bg[0]}, ${look.bg[1]})`, overflow: 'hidden' }}>
      {/* Slow contour lines, like a hill map */}
      <svg width={1080} height={1920} style={{ position: 'absolute', opacity: 0.16 }}>
        {Array.from({ length: 9 }, (_, i) => {
          const y = 240 + i * 205;
          const d = Array.from({ length: 13 }, (_, k) => `${k ? 'L' : 'M'}${k * 90} ${y + Math.sin(k * 0.62 + i * 0.9 + t / 90) * 58 + Math.sin(k * 0.27 - i + t / 140) * 74}`).join(' ');
          return <path key={i} d={d} fill="none" stroke={look.second} strokeWidth={3} strokeLinejoin="round" />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** In the 3D looks a number or a graph stands in front of the last place, out of focus, so the video never leaves its world. */
const Behind = ({ visual, frames }) => <AbsoluteFill><AbsoluteFill style={{ filter: 'blur(16px) saturate(.9)', transform: 'scale(1.06)' }}><Animated visual={visual} frames={frames} /></AbsoluteFill><AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(10,16,34,.62), rgba(10,16,34,.74))' }} /></AbsoluteFill>;
const Scene = ({ scene, look, n, behind }) => {
  const frame = useCurrentFrame();
  const enter = scene.from === 0 || scene.cont || scene.visual.same ? 1 : interpolate(frame, [0, 7], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ opacity: enter }}>
      {behind ? <Behind visual={behind} frames={scene.frames} /> : null}
      <Visual visual={scene.visual} look={look} frames={scene.frames} n={n} />
    </AbsoluteFill>
  );
};

const Captions = ({ captions, look: usual, compact, photoAt, dark }) => {
  const look = dark ? { ...usual, ink: DARK } : usual;
  const frame = useCurrentFrame();
  const page = captions.find((c) => frame >= c.from && frame < c.to);
  if (!page) return null;
  const pop = interpolate(frame - page.from, [0, 5], [0.92, 1], clamp);
  const light = photoAt(frame);
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: 1290, height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${pop})`, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: compact ? '2px 6px' : '4px 8px', fontSize: compact ? 54 : 78, lineHeight: 1.3, fontWeight: 800 }}>
        {page.words.map((w, i) => {
          const next = page.words[i + 1]?.from ?? page.to;
          const on = frame >= w.from && frame < next;
          return <span key={i} style={{ padding: '0 14px', borderRadius: 18, background: on ? look.accent : 'transparent', color: on ? look.on : light ? '#fff' : look.ink, textShadow: light && !on ? '0 3px 18px rgba(0,0,0,.75)' : 'none' }}>{w.text}</span>;
        })}
      </div>
    </div>
  );
};

const DARK = '#161b33';
export const Reel = ({ timeline: t }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  if (!t) return <AbsoluteFill style={{ background: '#10162F' }} />;
  const look = lookOf(t), page = FLAT_SKINS[t.skin]?.paper, words = captionLook(t.captionLook);
  const shots = t.shots ?? t.scenes;
  const world = (i) => (t.three && t.skin && !isPhoto(shots[i].visual) ? (shots.slice(0, i).findLast((x) => x.visual.type === 'scene') ?? shots.find((x) => x.visual.type === 'scene'))?.visual : null);
  const paper = (f) => { const v = shots.findLast((x) => f >= x.from)?.visual; return Boolean(v?.light || (page && v?.type === 'scene')); }; // a clip with a white background needs dark words
  const photoAt = (f) => { const s = shots.findLast((x) => f >= x.from); return s ? isPhoto(s.visual) : false; };
  const own = t.format ? footOf(t, frame) : null, bright = own ? own === 'dark' : paper(frame), light = own ? own === 'light' : photoAt(frame) && !bright, darkBack = !bright && (light || !/^#[0-4]/.test(look.ink)), logo = t.logos?.[darkBack ? 'dark' : 'light'];
  // Black letters in a logo need a light closing screen, white ones a dark one.
  const last = t.end?.paper && t.end.paper !== (/^#[0-4]/.test(look.ink) ? 'light' : 'dark') ? { ...LOOKS[t.end.paper === 'light' ? 4 : 0], ...t.brand } : look;
  return (
    <Styled t={t}><AbsoluteFill style={{ fontFamily: FONT }}>
      {t.format ? <Story t={t} /> : <><Backdrop look={look} />
      {/* A photo fades in over the shot before it, so the background never flashes through. */}
      {shots.map((s, i) => <Sequence key={i} from={s.from} durationInFrames={s.frames + (shots[i + 1] && !shots[i + 1].cont && (isPhoto(shots[i + 1].visual) || world(i + 1)) ? 7 : 0)}><Moment.Provider value={{ from: s.from, loud: t.loud }}><Scene scene={s} look={look} n={s.n ?? i} behind={world(i)} /></Moment.Provider></Sequence>)}
      {words ? null : <Captions captions={t.captions} look={look} compact={t.captionStyle === 'compact'} photoAt={(f) => photoAt(f) && !paper(f)} dark={bright} />}</>}
      {words && !(t.format && KEEPS_WORDS.includes(skinAt(t, frame))) ? <CaptionLook id={words} captions={t.captions} now={frame} look={look} /> : null}
      {t.end && frame >= t.end.from ? null : <div style={{ position: 'absolute', top: 1560, width: '100%', textAlign: 'center', fontSize: 36, fontWeight: 600, color: light ? '#fff' : bright ? DARK : look.ink, ...(logo ? { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, height: 54 } : { opacity: 0.75 }) }}>{logo ? <Img src={staticFile(logo)} style={{ height: 66, maxWidth: 210, objectFit: 'contain', filter: light ? 'drop-shadow(0 1px 5px rgba(0,0,0,.6))' : 'none' }} /> : null}<span style={logo ? { opacity: 0.85, textShadow: light ? '0 2px 10px rgba(0,0,0,.7)' : 'none' } : undefined}>{t.channel.handle}{t.demo ? '  ·  demo' : ''}</span></div>}
      {t.refs && !(t.end && frame >= t.end.from) ? <div style={{ position: 'absolute', top: 1614, left: 70, right: 70, textAlign: 'center', fontSize: 30, fontWeight: 600, lineHeight: 1.3, color: light ? '#fff' : bright ? DARK : look.ink, textShadow: light ? '0 2px 10px rgba(0,0,0,.8)' : 'none', opacity: 0.9 }}>{t.refs}</div> : null}
      {t.end ? <Sequence from={t.end.from} durationInFrames={t.end.frames}><Closing end={t.end} look={last} /></Sequence> : null}
      <Sequence from={t.voiceFrom}><Audio src={staticFile(t.voice)} /></Sequence>
      <Audio loop src={staticFile(t.music.src)} volume={(f) => t.music.volume * interpolate(f, [0, 20, durationInFrames - 35, durationInFrames - 2], [0, 1, 1, 0], clamp)} />
      {t.sfx.map((s, i) => <Sequence key={i} from={s.at} durationInFrames={40}><Audio src={staticFile(s.src)} volume={s.volume} /></Sequence>)}
    </AbsoluteFill></Styled>
  );
};
