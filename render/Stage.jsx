// A moment of a story: a place, and the owner's own characters acting in it.
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { build, hex } from './puppet.js';
import { loadFigure } from './figure3d.js';
import { camera, paint } from './stage-paint.js';
import { film } from './three/world.js';
import { bare } from './three/places.js';

/** When this moment starts in the video, and how loud the voice is at every frame of it. */
export const Moment = React.createContext({ from: 0, loud: '' });

const ready = new Map(); // picture and colours -> the character, cut and ready
const pixels = new Map();
const keyOf = (p) => (p.model ?? JSON.stringify([p.src, p.wear ?? null])), loading = new Map();
async function load(p) {
  const key = keyOf(p); if (ready.has(key)) return;
  if (p.model) { if (!loading.has(key)) loading.set(key, loadFigure(staticFile(p.model))); ready.set(key, await loading.get(key)); return; }
  if (!pixels.has(p.src)) pixels.set(p.src, (async () => { const im = new Image(); im.src = staticFile(p.src); await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data }; })());
  const wear = p.wear && Object.fromEntries(Object.entries(p.wear).map(([k, v]) => [k, hex(v)]));
  ready.set(key, build(await pixels.get(p.src), p.info, wear));
}
const of = (p) => ready.get(keyOf(p));

const Back = ({ v }) => {
  const ref = useRef(null);
  useLayoutEffect(() => { if (!v.back) film(ref.current, bare(v.place), { cast: 0, t: 2, u: 0.5 }); }, [v.place, v.back]);
  if (v.back) return <Img src={staticFile(v.back)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
  return <canvas ref={ref} width={1080} height={1920} style={{ width: '100%', height: '100%', display: 'block' }} />;
};

export const Stage = ({ visual: v, frames, still = false }) => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), { from, loud } = React.useContext(Moment), ref = useRef(null), all = v.actors.map((a) => a.puppet), names = JSON.stringify(all.map((p) => [p.src, p.wear]));
  const [here, setHere] = useState(() => all.every(of)), wait = useMemo(() => (all.every(of) ? null : delayRender('characters', { timeoutInMilliseconds: 110_000 })), [names]);
  useLayoutEffect(() => { if (wait === null) return; let gone = false; Promise.all(all.map(load)).then(() => { if (!gone) setHere(names); continueRender(wait); }, (e) => { continueRender(wait); throw e; }); return () => { gone = true; continueRender(wait); }; }, [wait]);
  const t = (frame + (v.offset ?? 0)) / fps, seconds = (v.length ?? frames) / fps, level = loud ? Number(loud[from + frame] ?? 0) / 9 : null;
  useLayoutEffect(() => { if (here) paint(ref.current.getContext('2d'), v, still ? 1.4 : t, seconds, level, still, of); });
  const { zoom, ox, oy } = camera(v, still ? 0.4 : Math.min(1, frame / Math.max(1, frames)), still);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#10162F' }}>
      <div style={{ position: 'absolute', width: 1080, height: 1920, transformOrigin: '0 0', transform: `translate(${ox}px, ${oy}px) scale(${zoom})` }}>
        <Back v={v} />
        <canvas ref={ref} width={1080} height={1920} style={{ position: 'absolute', inset: 0 }} />
      </div>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,12,34,0) 62%, rgba(8,12,34,.55) 71%, rgba(8,12,34,.74) 100%)' }} />
    </AbsoluteFill>
  );
};
