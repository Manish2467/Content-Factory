// Shows every picture of a video before it is made, with the times each one is on screen.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { jobFile } from './jobs.js';
import { renderSmall } from './render.js';
import { readJSON, writeJSON } from './util.js';
import { wants } from './script.js';
import { skinOf } from './styles.js';

export const previewKey = (job, script) => createHash('sha1').update(JSON.stringify([script.scenes, job.brand, job.kit, ...(job.refs?.length ? [job.refs] : []), ...(job.style === '3d' ? ['3d'] : skinOf(job.style) ? [job.style] : [])])).digest('hex');
export async function makePreview(job, script, t, clips, onProgress = () => {}) {
  const dir = jobFile(job.id, 'stills'), sums = new Map(); // the same picture is not drawn twice
  const sum = (name) => { const f = jobFile(job.id, '.public', name); if (!sums.has(name)) sums.set(name, fs.existsSync(f) ? createHash('sha1').update(fs.readFileSync(f)).digest('hex') : name); return sums.get(name); };
  const plain = (v) => JSON.stringify(v, (k, x) => (['src', 'soft', 'icon', 'logo'].includes(k) && typeof x === 'string' ? sum(x) : x));
  const spots = t.shots.map((s, n) => ({ s, n })).filter(({ s }) => !s.cont).map(({ s, n }) => {
    const until = t.shots.slice(n + 1).find((x) => !x.cont)?.from ?? t.end?.from ?? t.frames;
    return { key: s.key, scene: s.scene, from: s.from / t.fps, to: until / t.fps, frame: s.from + Math.max(8, Math.min(s.frames - 1, Math.round(s.frames * 0.62))), draw: plain([s.visual, s.frames, s.n ?? n, ...(t.format ? [s.skin, n, t.shots.slice(0, n).map((x) => x.visual)] : [])]) };
  });
  if (t.end) spots.push({ end: true, from: t.end.from / t.fps, to: t.frames / t.fps, frame: t.end.from + Math.round(t.end.frames * 0.6), draw: plain([t.end]) });
  for (const x of spots) x.file = `${createHash('sha1').update(JSON.stringify([x.draw, t.look, t.brand, t.channel.handle, t.demo, ...(t.logos ? [sum(t.logos.dark), sum(t.logos.light)] : []), ...(t.refs ? [t.refs] : []), ...(t.three ? ['3d'] : []), ...(t.skin ? [t.skin] : []), ...(t.format ? [t.format] : [])])).digest('hex').slice(0, 20)}.jpg`;
  const todo = spots.filter((x, i, a) => !fs.existsSync(path.join(dir, x.file)) && a.findIndex((y) => y.file === x.file) === i);
  if (todo.length) await renderSmall(job.id, { ...t, captions: [] }, todo.map((x) => ({ frame: x.frame, output: path.join(dir, x.file) })), onProgress);
  const need = new Map(wants(script).map((w) => [w.key, w]));
  const out = {
    key: previewKey(job, script), seconds: t.frames / t.fps, voiceFrom: t.voiceFrom / t.fps,
    shots: spots.map(({ draw, frame, ...x }) => ({ ...x, swap: need.has(x.key), missing: Boolean(clips[x.key]?.missing) })),
    captions: t.captions.map((c) => ({ from: c.from / t.fps, to: c.to / t.fps, words: c.words.map((w) => [w.text, w.from / t.fps]) })),
    accent: t.brand ?? null,
  };
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (/^[a-f0-9]{20}\.jpg$/.test(f) && !spots.some((x) => x.file === f)) fs.rmSync(path.join(dir, f));
  writeJSON(jobFile(job.id, 'preview.json'), out);
  return out;
}
export const readPreview = (job, script) => { const p = readJSON(jobFile(job.id, 'preview.json'), null); return p && { ...p, old: p.key !== previewKey(job, script) }; };
