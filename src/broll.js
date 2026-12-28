// Finds and downloads the photos and stock clips a reel needs. Avoids repeats within a reel and the last ten.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { at, env } from './config.js';
import { http, readJSON, writeFile, writeJSON } from './util.js';
import { jobFile, listJobs } from './jobs.js';
import { getPhoto, getPicked } from './photos.js';
import { getNamed } from './apps.js';
import { wants } from './script.js';
import { listPictures, pickPicture, sortPictures, usePicture } from './pictures.js';
import { businessOf, memory, ownPicture } from './learn.js';
import { sentenceAt, study } from './context.js';
import { displayText } from './normalize.js';

const BRANDS = /\b(logo|brand|iphone|ipad|macbook|apple watch|samsung|google|facebook|instagram|tiktok|whatsapp|youtube|twitter|tesla|nike|adidas|coca|pepsi|mcdonald|starbucks|microsoft|windows)\b/i;
const DAY = 864e5;

async function search(query) {
  const key = env('PIXABAY_API_KEY');
  const cache = at('.cache/pixabay', createHash('sha1').update(query).digest('hex') + '.json');
  if (fs.existsSync(cache) && Date.now() - fs.statSync(cache).mtimeMs < DAY) return readJSON(cache); // Pixabay asks for 24 h caching
  const q = new URLSearchParams({ key, q: query.slice(0, 100), safesearch: 'true', per_page: '50', video_type: 'film' });
  const { hits } = await (await http(`https://pixabay.com/api/videos/?${q}`, { label: 'Pixabay' })).json();
  writeJSON(cache, hits);
  return hits;
}

/** Best file for a 1080x1920 frame without wasting bandwidth. */
export function bestFile(hit) {
  const files = Object.values(hit.videos ?? {}).filter((f) => f?.url && f.width);
  const usable = files.filter((f) => f.height >= 1080).sort((a, b) => a.height - b.height);
  return usable.find((f) => f.height >= 1920) ?? usable.at(-1) ?? files.sort((a, b) => b.height - a.height)[0];
}
export function scoreClip(hit, seconds) {
  const f = bestFile(hit);
  if (!f || BRANDS.test(hit.tags ?? '')) return -1;
  return (f.height > f.width ? 40 : 0) + Math.min(f.height, 2160) / 54 + (hit.duration >= seconds ? 20 : 0) + Math.log10((hit.downloads ?? 0) + 1) * 3;
}

/** @param only key of one picture to replace; the current one is then skipped */
export async function fetchClips(job, script, sceneSeconds, { fresh = false, only = null, onProgress = () => {} } = {}) {
  const file = jobFile(job.id, 'broll.json');
  const old = readJSON(file, {});
  const recent = listJobs().filter((j) => j.id !== job.id).slice(0, 10)
    .flatMap((j) => Object.values(readJSON(jobFile(j.id, 'broll.json'), {})).map((c) => c.id));
  // Everything already tried for this reel is excluded too, so "swap" always moves on.
  const tried = new Set(readJSON(jobFile(job.id, 'broll.tried.json'), []));
  const texts = script.scenes.map((s) => displayText(s.narration)), read = study(texts);
  /** Where in the script a picture is shown, so that its name is understood the way it is meant there. */
  const said = (w) => { const t = texts[w.scene], i = t.indexOf(w.on || w.label || w.query); return { word: w.query, sentence: i < 0 ? t : sentenceAt(t, i), study: read }; };
  const all = wants(script), clips = {};
  // Pictures already found are kept by what they show, so adding or removing one does not reshuffle the rest.
  const spare = Object.entries(old).filter(([k, c]) => !c.missing && (!fresh || c.own) && String(only) !== k && c.file && fs.existsSync(jobFile(job.id, c.file)));
  for (const same of [true, false]) for (const w of all) {
    if (clips[w.key] || String(only) === w.key) continue;
    const n = spare.findIndex(([k, c]) => c.query === w.query && (!w.pick || c.id === w.pick) && (w.kind === 'app' ? c.thing && (c.own || c.want === w.view) : !c.thing) && (!same || k === w.key));
    if (n >= 0) { const [[, c]] = spare.splice(n, 1); clips[w.key] = c; tried.add(c.id); }
  }
  for (const c of Object.values(old)) if (c.id) tried.add(c.id);
  const todo = all.filter((w) => !clips[w.key]);
  // The owner's own pictures come first, each once. "Swap" moves on to the next one, then to the web.
  if (todo.length) await sortPictures();
  const mine = todo.length ? listPictures() : [];
  const known = memory(businessOf(job)), avoided = (w) => known.avoid[w.query] ?? [];
  /** The owner's own image, chosen for this in an earlier video. */
  const again = (w) => { const x = ownPicture(known, w.query); if (!x) return null; const f = `broll/own${x.image}.jpg`; fs.mkdirSync(jobFile(job.id, 'broll'), { recursive: true }); fs.copyFileSync(x.file, jobFile(job.id, f)); return { id: `own${x.image}`, own: true, photo: true, thing: w.kind === 'app', query: w.query, file: f, ratio: 1.5, title: 'Your own image', by: 'you', license: '', page: '' }; };
  const own = (w, skip) => { const p = pickPicture(w.query, w.label, skip, mine, read); return p && { ...usePicture(p, jobFile(job.id, 'broll')), query: w.query, ...(w.kind === 'app' && { thing: true, want: w.view }) }; };
  for (const [n, w] of todo.entries()) {
    onProgress(n + 1, todo.length);
    if (w.pick && String(only) !== w.key) { const c = await fetchOne(job, { type: 'photo', query: w.query, pick: w.pick }, clips).catch(() => null); if (c) { clips[w.key] = c; tried.add(c.id); continue; } }
    const shown = new Set(Object.values(clips).map((c) => c.id)), swapping = String(only) === w.key, picked = (swapping ? null : again(w)) ?? own(w, new Set([...(swapping ? tried : []), ...shown, ...avoided(w)]));
    if (picked) { clips[w.key] = picked; tried.add(picked.id); continue; }
    const skip = avoided(w).length ? new Set([...tried, ...avoided(w)]) : tried;
    if (w.kind === 'app') { clips[w.key] = await named(job, w, swapping ? old[w.key] : null, skip, recent, said(w)); continue; }
    clips[w.key] = (w.kind === 'stock' ? await clip(job, w, sceneSeconds[w.scene], skip, recent) : null) ?? await photo(job, w, skip, recent, clips);
    if (skip !== tried) for (const x of skip) if (!avoided(w).includes(x)) tried.add(x);
  }
  for (const w of todo) if (clips[w.key].missing) clips[w.key] = own(w, new Set()) ?? clips[w.key]; // better shown twice than nothing
  writeJSON(file, clips);
  writeJSON(jobFile(job.id, 'broll.tried.json'), [...tried]);
  return clips;
}

/** One picture outside the script, for a fix. */
export async function fetchOne(job, visual, clips) {
  const recent = [], tried = new Set(Object.values(clips).map((c) => c.id)), query = visual.query ?? visual.name;
  if (visual.pick) { // the owner chose this very photo
    const dir = jobFile(job.id, 'broll'); fs.mkdirSync(dir, { recursive: true }); const h = await getPicked(visual.pick, dir);
    return { id: h.id, query, photo: true, file: path.posix.join('broll', `${h.id}.jpg`), page: h.page, by: h.by, license: h.license, title: h.title, ratio: h.w / h.h };
  }
  await sortPictures();
  const p = pickPicture(query, '', tried);
  if (p) return { ...usePicture(p, jobFile(job.id, 'broll')), query, ...(visual.type === 'app' && { thing: true }) };
  return visual.type === 'app' ? named(job, { query: visual.name, view: 0 }, null, tried, recent) : photo(job, visual, tried, recent, clips);
}

async function clip(job, { query }, seconds, tried, recent) {
  if (!env('PIXABAY_API_KEY')) return null; // a photo is used instead
  let pick;
  for (const q of [query, query.split(' ').slice(0, 2).join(' ')]) {
    const hits = (await search(q)).map((h) => ({ h, s: scoreClip(h, seconds) })).filter((x) => x.s > 0 && !tried.has(x.h.id)).sort((a, b) => b.s - a.s);
    pick = (hits.find((x) => !recent.includes(x.h.id)) ?? hits[0])?.h;
    if (pick) break;
  }
  if (!pick) return null;
  const f = bestFile(pick);
  if (new URL(f.url).protocol !== 'https:') throw new Error('Pixabay returned an unexpected link');
  const name = path.posix.join('broll', `${pick.id}.mp4`);
  writeFile(jobFile(job.id, name), Buffer.from(await (await http(f.url, { label: 'Pixabay clip', timeout: 300_000 })).arrayBuffer()));
  tried.add(pick.id);
  return { id: pick.id, query, file: name, page: pick.pageURL, by: pick.user, seconds: pick.duration };
}

/** The real thing that is named: an app from the App Store, or anything else from Wikipedia. */
async function named(job, { query, view }, now, tried, recent, said = null) {
  try {
    const next = now?.view !== undefined ? now.view + 1 : view, dir = jobFile(job.id, 'broll');
    fs.mkdirSync(dir, { recursive: true });
    const a = await getNamed(query, next, dir, { skip: tried, recent }, said);
    return a ? { ...a, query, thing: true, want: view } : { query, missing: 'no real picture was found' };
  } catch (e) { return { query, missing: e.message }; }
}
async function photo(job, { query }, tried, recent, clips) {
  const dir = jobFile(job.id, 'broll');
  fs.mkdirSync(dir, { recursive: true });
  let why = 'no suitable photo was found';
  try {
    // When every photo has been offered once, start again with those not in the video now.
    const p = await getPhoto(query, dir, { skip: tried, recent }) ?? await getPhoto(query, dir, { skip: new Set(Object.values(clips).map((c) => c.id)), recent: [...tried] });
    if (p) return { id: p.id, query, photo: true, file: path.posix.join('broll', `${p.id}.jpg`), page: p.page, by: p.by, license: p.license, title: p.title, ratio: p.w / p.h };
  } catch (e) { why = e.message; }
  const again = Object.values(clips).find((c) => c.photo && c.query === query);
  return again ? { ...again } : { query, missing: why };
}
