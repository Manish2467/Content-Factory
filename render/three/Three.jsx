// A scene as a 3D cartoon. It takes the same names, timing and camera cuts as the flat animation in ../scenes.jsx.
import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { film } from './world.js';
import { place } from './places.js';

/** Which 3D look this video has: 'cartoon' or a name from skins.js. */
export const Look3 = React.createContext('cartoon');

/** Set by a style that films in its own way: { rig({ t, u, since, visual, n }), after(g, points, at), w, h } */
export const Lens3 = React.createContext(null);

export const Picture = ({ name, art, spec, w, h, ...at }) => {
  const ref = useRef(null), look = React.useContext(Look3);
  useLayoutEffect(() => { film(ref.current, spec ?? place(name, art), { ...at, look }); });
  return <canvas ref={ref} width={w} height={h} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
};
export const Scene3D = ({ visual, frames, n = 0, still = false }) => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), lens = React.useContext(Lens3);
  if (lens) {
    const at = still ? 60 : frame, t = (at + (visual.offset ?? 0)) / fps, u = Math.min(1, at / Math.max(frames ?? 120, 1)), since = still ? 9 : frame / fps;
    return <Picture name={visual.name} art={visual.art} w={lens.w ?? 1080} h={lens.h ?? 1920} cast={visual.cast ?? 0} t={t} u={u} n={n} since={since} rig={lens.rig({ t, u, since, visual, n, still })} after={lens.after && ((g, p) => lens.after(g, p, { t, since, visual }))} />;
  }
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#9cbfea' }}>
      <Picture name={visual.name} art={visual.art} w={1080} h={1920} cast={visual.cast ?? 0} t={still ? 2 : (frame + (visual.offset ?? 0)) / fps} u={still ? 0.5 : Math.min(1, frame / Math.max(frames, 1))} cut={visual.cut ?? 0} n={n} since={still ? 9 : frame / fps} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,12,34,.12) 0%, rgba(8,12,34,0) 14%, rgba(8,12,34,0) 61%, rgba(8,12,34,.55) 70%, rgba(8,12,34,.74) 100%)' }} />
    </AbsoluteFill>
  );
};
export const Tile3D = ({ scene, wide }) => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  return <Picture name={scene.name} art={scene.art} w={wide ? 1410 : 687} h={573} cast={scene.cast ?? 0} t={frame / fps} u={Math.min(1, frame / 200)} n={scene.cast ?? 0} tile />;
};
