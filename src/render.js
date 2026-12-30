// Bundles the Remotion project and renders the reel, the cover or single frames.
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { at, env } from './config.js';
import { run } from './util.js';
import { jobFile } from './jobs.js';
import { moveFile } from './platform.js';
import { onCard, readDrawnBy } from './graphics.js';

const browserExecutable = env('BROWSER_EXECUTABLE') || null;

// 3D needs the graphics chip, and the paper shadows and glow of the drawn looks are seven times faster on it. Other videos keep the plain browser,
// except on a Windows computer with a graphics card (see graphics.js).
const graphics = (timeline, { draw, failed }) => {
  const needs = Boolean(timeline.three || timeline.skin);
  return draw || needs ? { chromiumOptions: { gl: failed ? 'swangle' : 'angle' } } : {};
};

async function open(id, timeline, composition, card) {
  const serveUrl = await bundle({ entryPoint: at('render/index.jsx'), publicDir: jobFile(id, '.public'), onProgress: () => {} });
  const base = { serveUrl, inputProps: { timeline }, browserExecutable, logLevel: 'error', onBrowserLog: readDrawnBy, ...graphics(timeline, card) };
  const close = () => fs.rmSync(serveUrl, { recursive: true, force: true });
  try { return { base, composition: await selectComposition({ ...base, id: composition }), close }; } catch (e) { close(); throw e; }
}

export const renderReel = (id, timeline, options) => onCard((card) => reel(id, timeline, card, options));
async function reel(id, timeline, card, { preview = false, onProgress = () => {} } = {}) {
  const { base, composition, close } = await open(id, timeline, 'Reel', card);
  const out = jobFile(id, preview ? 'reel-preview.mp4' : 'reel.mp4');
  const raw = jobFile(id, '.raw.mp4');
  const mixed = jobFile(id, '.mixed.mp4');
  try {
    let last = -1;
    await renderMedia({
      ...base, composition, codec: 'h264', outputLocation: raw, ...(card.save ? { hardwareAcceleration: 'required', videoBitrate: preview ? '2M' : '10M' } : { crf: preview ? 28 : 17 }), scale: preview ? 0.5 : 1,
      pixelFormat: 'yuv420p', audioCodec: 'aac', audioBitrate: '320k', overwrite: true,
      onProgress: ({ progress }) => { const p = Math.floor(progress * 100); if (p !== last) onProgress((last = p)); },
    });
    // Even out loudness to -14 LUFS, the level the platforms play at.
    await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', mixed]);
    moveFile(mixed, out);
  } finally { fs.rmSync(raw, { force: true }); fs.rmSync(mixed, { force: true }); close(); }
  return out;
}

/** A short, small video of one part, with sound: a look at a change before the whole video is made. */
export const renderPart = (id, timeline, span, out) => onCard((card) => part(id, timeline, card, span, out));
async function part(id, timeline, card, { from, to }, out) {
  const { base, composition, close } = await open(id, timeline, 'Reel', card);
  try { await renderMedia({ ...base, composition, codec: 'h264', frameRange: [from, Math.min(to, composition.durationInFrames - 1)], outputLocation: out, crf: 26, scale: 0.4, pixelFormat: 'yuv420p', audioCodec: 'aac', overwrite: true }); } finally { close(); }
}

export const renderCover = (id, timeline) => onCard((card) => cover(id, timeline, card));
async function cover(id, timeline, card) {
  const { base, composition, close } = await open(id, timeline, 'Cover', card);
  try { await renderStill({ ...base, composition, output: jobFile(id, 'cover.png'), overwrite: true }); } finally { close(); }
  await run('ffmpeg', ['-v', 'error', '-y', '-i', jobFile(id, 'cover.png'), '-q:v', '2', jobFile(id, 'cover.jpg')]); // Instagram takes JPEG only
}

/** Small pictures of single moments, a few at a time in one browser. */
export const renderSmall = (id, timeline, list, onProgress) => onCard((card) => small(id, timeline, card, list, onProgress));
async function small(id, timeline, card, list, onProgress = () => {}) {
  const { base, composition, close } = await open(id, timeline, 'Reel', card);
  let browser, done = 0;
  try {
    browser = await openBrowser('chrome', { browserExecutable, logLevel: 'error', ...graphics(timeline, card) });
    const left = [...list];
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let x; (x = left.shift());) { await renderStill({ ...base, composition, puppeteerInstance: browser, frame: Math.min(x.frame, composition.durationInFrames - 1), output: x.output, imageFormat: 'jpeg', jpegQuality: 80, scale: 0.4, overwrite: true }); onProgress(++done, list.length); }
    }));
  } finally { await browser?.close({ silent: true }); close(); }
}

export const renderStills = (id, timeline, frames) => onCard((card) => stills(id, timeline, card, frames));
async function stills(id, timeline, card, frames) {
  const { base, composition, close } = await open(id, timeline, 'Reel', card);
  const out = [];
  try {
    for (const frame of frames) {
      const output = path.join(jobFile(id, 'stills'), `${frame}.png`);
      await renderStill({ ...base, composition, frame: Math.min(frame, composition.durationInFrames - 1), output, overwrite: true });
      out.push(output);
    }
  } finally { close(); }
  return out;
}
