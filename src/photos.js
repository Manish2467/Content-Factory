// Real photos from Wikimedia Commons: free, no key. Only public domain, CC0 and CC BY pictures are used.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { at } from './config.js';
import { readJSON, run, sleep, writeFile, writeJSON } from './util.js';
import { moveFile } from './platform.js';
import { shows } from './context.js';

const AGENT = { 'user-agent': 'content-factory/1.0 (personal video tool)' };
const MONTH = 30 * 864e5;
export const LICENSE = /^(cc0|public domain|pd\b|cc by \d(\.\d)?(?! ?-)( [a-z]{2,3})?$)/i;
// Accidents, war, scans and artwork: relevant by keyword, wrong for a reel.
const AVOID = /\bpee\b|gedenk|neuengamme|concentration camp|holocaust|genocide|cancer|\bcysts?\b|tumou?r|surgery|surgical|autopsy|hyperplasia|adenoma|\bco2\b|hazard|toilet|urin|anachronis|lincoln|cannabis|fire|burn|crash|accident|disaster|earthquake|dead|death|corpse|war\b|wwi|wwii|soldier|army|navy|naval|marine|military|troop|weapon|gun\b|protest|riot|arrest|prison|nude|naked|sex|senator|minister|president|secretary|governor|campaign|map\b|diagram|chart|logo|scan|poster|painting|drawing|illustration|histolog|patholog|pathways?\b|signall?ing|schematic|representation of|molecul|cytolog|micrograph|microscop|engraving|etching|manuscript|document|newspaper|stamp\b|book cover|screenshot|museum|statue|grave|\buss\b|usmc|\bafb\b|\bcorps\b|defen[cs]e|air force|memorial|deployment|medflag|dvids|amisom|updf|\d-[a-z]-[a-z]{2}\d+|airman|sailor|cadet|squadron|\bbase\b|commander|ambassador|embassy|delegat|conference|award|opening ceremony|sculpture|angel\b|speaks|speech|portrait|cropped|\bidol\b|corruption|blanket|watermark|cemetery|abandoned|ruin|\b1[89]\d\d\b/i;

async function commons(params) {
  let why = '';
  for (let i = 0; i < 6; i++) {
    let wait = 3000;
    try {
      const r = await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params }), { headers: AGENT, signal: AbortSignal.timeout(20_000) });
      wait = Math.min(20, Number(r.headers.get('retry-after')) || 3) * 1000 + 1000;
      const j = JSON.parse(await r.text());
      if (!j.error) return j;
      why = j.error.code;
    } catch (e) { why = e.name === 'SyntaxError' ? 'busy' : 'network error'; }
    if (process.env.CF_NO_DOTENV) break; // tests do not wait
    await sleep(wait);
  }
  throw new Error(`Wikimedia Commons: ${why}`);
}

// What its makers sorted a photo under, without the notes about licences and cameras.
const HOUSEKEEPING = /^(?:CC-|PD|GFDL|Self-published|Files? |Images? (?:from|uploaded|with|contributed|by)|Uploaded|Photos? uploaded|Photographs by|Flickr|Pages |All media|License|Taken with|Media (?:from|contributed|donated)|Artworks? |Items with|Featured pictures|Quality images|Valued images)|\bmissing SDC|\d{4}-\d\d/i;
export const catsOf = (value) => String(value ?? '').split('|').map((c) => c.trim()).filter((c) => c && !HOUSEKEEPING.test(c)).slice(0, 12).map((c) => c.slice(0, 80));
const INFO = { prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist|DateTimeOriginal|Categories', iiurlwidth: '1920' };
export function usable(page) {
  const i = page.imageinfo?.[0], m = i?.extmetadata ?? {};
  if (!i || !LICENSE.test(m.LicenseShortName?.value ?? '')) return null;
  const title = page.title.replace(/^File:|\.\w+$/g, '');
  if (AVOID.test(title)) return null;
  const year = Number(/(?:19|20)\d\d/.exec(m.DateTimeOriginal?.value ?? '')?.[0] ?? 0);
  if (year < 2008) return null; // undated pictures are mostly old artwork and archive scans
  const by = (m.Artist?.value ?? '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Unknown author';
  const cats = catsOf(m.Categories?.value);
  return { id: `wc${page.pageid}`, title, ...(cats.length && { cats }), by, license: m.LicenseShortName.value, page: i.descriptionurl, w: i.width, h: i.height, url: i.thumburl ?? i.url, year };
}

// Wikimedia allows only a few searches a minute, so the common topics are looked up in advance (npm run photos).
const libraryFile = at('brand/photo-library.json');
let library;
const fromLibrary = (query) => (library ??= readJSON(libraryFile, {}))[query];
const SPACING = 4000;
let last = 0;

// Checked by eye: shown first, or not at all.
const BEST = new Set('202323009 201834420 196497416 141857407 135083442 195131355 193831263 195131353 194674155 74805406 34097939 61740057 147019476 195948223 97078997 29680576 196835418 139409036 36791018 40351258 194173167 50251933 189521339 125714739'.split(' ').map((n) => `wc${n}`));
const POOR = new Set('33917424 180042619 180042620 66373396 199974832 134325760 185971841 150392839 58896311 192511289 187102551 123633539 72079958 54108824 122590587 151755226 151755225 169534844 184585291 77145658 36533254 66703458 66703473 174378825 181281195 176567404 158691240 63635353 112403725'.split(' ').map((n) => `wc${n}`));

const worth = (query, h) => Math.max(...query.split(';').filter((q) => q.trim()).map((q) => shows(q, h)));
/** A query may hold alternatives: "nurse stethoscope;hospital nurse". */
export async function searchPhotos(query, { enough = 8, useLibrary = true } = {}) {
  if (useLibrary) { const kept = fromLibrary(query)?.filter((h) => !AVOID.test(h.title) && !POOR.has(h.id) && (BEST.has(h.id) || worth(query, h) > 0)).map((h) => ({ h, w: BEST.has(h.id) ? 2 : Number(worth(query, h) >= 1) })).sort((a, b) => b.w - a.w).map((x) => x.h); if (kept?.length > 3) return kept;
    // Few ready photos really show it: look for more, and use these when there is no internet.
    if (kept?.length) { const more = await searchPhotos(query, { enough, useLibrary: false }).catch(() => []); return [...kept, ...more.filter((h) => !kept.some((k) => k.id === h.id))]; } }
  const all = [];
  for (const q of query.split(';').map((x) => x.trim()).filter(Boolean)) {
    const cache = at('.cache/photos', createHash('sha1').update('2:' + q.toLowerCase()).digest('hex') + '.json');
    let hits = fs.existsSync(cache) && Date.now() - fs.statSync(cache).mtimeMs < MONTH ? readJSON(cache) : null;
    if (!hits) {
      await sleep(process.env.CF_NO_DOTENV ? 0 : Math.max(0, last + SPACING - Date.now()));
      const words = q.replace(/[^\p{L}\p{N}\s-]/gu, ' ').slice(0, 100);
      const j = await commons({ generator: 'search', gsrnamespace: '6', gsrlimit: '50', ...INFO,
        gsrsearch: `${words} filetype:bitmap filemime:image/jpeg filew:>1000 fileh:>900 haslicense:unrestricted|attribution` });
      last = Date.now();
      hits = (j.query?.pages ?? []).sort((a, b) => a.index - b.index).map(usable).filter(Boolean);
      writeJSON(cache, hits);
    }
    for (const h of hits) if (h.year >= 2008 && !AVOID.test(h.title) && !all.some((x) => x.id === h.id)) all.push({ ...h, fit: BEST.has(h.id) ? 3 : Math.min(2, shows(q, h)) });
    if (all.filter((h) => h.fit >= 1).length >= enough) break;
  }
  // Photos whose title names the subject first, then the search order. One of each series before its near-copies.
  const seen = new Map();
  for (const h of all) if (BEST.has(h.id)) h.fit = 3;
  // A photo that only shares a name with what is asked for is never used, even when nothing else is found.
  const real = all.filter((h) => h.fit > 0 && !POOR.has(h.id)), good = real.filter((h) => h.fit >= 1);
  const ranked = (good.length >= 4 ? good : real).map((h, i) => ({ h, i })).sort((a, b) => b.h.fit - a.h.fit || a.i - b.i).map(({ h }) => {
    const series = h.title.toLowerCase().replace(/[^\p{L}\s]+/gu, ' ').split(/\s+/).filter((w) => w.length > 2).slice(0, 4).join(' '), n = seen.get(series) ?? 0;
    seen.set(series, n + 1);
    return { h, n };
  });
  return ranked.sort((a, b) => Math.min(a.n, 3) - Math.min(b.n, 3)).map(({ h }) => h);
}

/**
 * Photos of one particular thing: its own picture, then those that Wikimedia keeps in its own category.
 * They are found by what they are, not by a name in the file, so Carbon never gives Carbon Barracks.
 */
export async function photosOf({ title, lead = null, group = null }, kind = 'thing') {
  const person = kind === 'person', loose = ['thing', 'matter'].includes(kind); // ginger is kept under its Latin name, a brand never is
  if (group && !loose && !group.toLowerCase().includes(title.toLowerCase())) group = null; // the maker, or the country it is in
  const cache = at('.cache/photos', createHash('sha1').update(`of2:${title}|${group}|${kind}`).digest('hex') + '.json');
  if (fs.existsSync(cache) && Date.now() - fs.statSync(cache).mtimeMs < MONTH) return readJSON(cache);
  const out = [], add = (j) => { for (const h of (j.query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map(usable)) if (h && !out.some((x) => x.id === h.id)) out.push(h); };
  const wait = async () => { await sleep(process.env.CF_NO_DOTENV ? 0 : Math.max(0, last + SPACING - Date.now())); last = Date.now(); };
  if (lead && /\.jpe?g$/i.test(lead)) { await wait(); add(await commons({ ...INFO, titles: `File:${lead}` })); }
  const first = out.length;
  await wait(); add(await commons({ ...INFO, generator: 'search', gsrnamespace: '6', gsrlimit: '50', gsrsearch: `incategory:"${(group ?? title).replace(/"/g, '')}" filetype:bitmap filemime:image/jpeg filew:>1000 fileh:>700 haslicense:unrestricted|attribution` }));
  const bare = (s) => ` ${s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `, says = (h) => bare(h.title).includes(bare(title));
  const named = (h) => (loose ? shows(title, h) : says(h) ? 1 : 0), best = [...out.slice(0, first), ...out.slice(first).map((h, i) => ({ h, i, s: named(h) })).filter((x) => loose || x.s).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.h)];
  // A small category is filled up with photos whose title and categories agree on the thing.
  if (best.length < 4 && !person) for (const h of await searchPhotos(title).catch(() => [])) if ((loose || says(h)) && !best.some((x) => x.id === h.id)) best.push(h);
  writeJSON(cache, best);
  return best;
}

/** 2 when the title holds two or more of the searched words, 1 for one, 0 for none. */
export function fit(query, title) {
  const stem = (w) => w.toLowerCase().replace(/(?:ing|ers?|ies|es|s|y)$/, '').slice(0, 6);
  const words = title.split(/[^\p{L}]+/u).filter((w) => w.length > 1).map(stem);
  return Math.min(2, query.split(/[^\p{L}]+/u).filter((w) => w.length > 1 && words.includes(stem(w))).length);
}

/** Looks every built-in topic up once, slowly, and saves the best results. */
export async function buildLibrary(queries, onProgress = () => {}, keep = new Set(queries)) {
  const out = readJSON(libraryFile, {});
  for (const [n, q] of queries.entries()) {
    try { const found = (await searchPhotos(q, { useLibrary: false })).slice(0, 14); if (found.length) { out[q] = found; writeJSON(libraryFile, out); } }
    catch (e) { onProgress(n + 1, queries.length, `${q}: ${e.message}`); continue; }
    onProgress(n + 1, queries.length, `${q}: ${out[q]?.length ?? 0}`);
  }
  for (const q of Object.keys(out)) if (!keep.has(q)) delete out[q];
  writeJSON(libraryFile, out);
  return out;
}

/** Colour, modern-looking pictures only. */
async function looksRight(file) {
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=160:-2,signalstats,metadata=print:file=-', '-frames:v', '1', '-f', 'null', '-']);
  const v = (k) => Number(new RegExp(`${k}=([\\d.]+)`).exec(stdout)?.[1] ?? 0);
  return v('SATAVG') >= 4 && v('YAVG') <= 222 && v('YAVG') >= 24;
}

/** The blurred copy shown behind a wide picture. */
export const soften = (from, to) => run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-vf', 'crop=min(iw\\,ih*9/16):ih,scale=54:96,gblur=sigma=3,scale=540:960:flags=bicubic', '-frames:v', '1', '-update', '1', '-q:v', '4', to]);
export const softOf = (file) => file.replace(/\.jpg$/, '.soft.jpg');

/** Downloads the best unused photo. Returns null when nothing suits. */
export async function getPhoto(query, dir, { skip = new Set(), recent = [], list = null } = {}) {
  const hits = (list ?? await searchPhotos(query)).filter((h) => !skip.has(h.id));
  const ordered = [...hits.filter((h) => !recent.includes(h.id)), ...hits.filter((h) => recent.includes(h.id))];
  let trouble = null;
  for (const h of ordered.slice(0, 6)) {
    skip.add(h.id);
    try {
      const kept = await download(h, Boolean(h.sure));
      if (!kept) continue;
      const file = `${dir}/${h.id}.jpg`;
      for (const [a, b] of [[kept, file], [softOf(kept), softOf(file)]]) if (fs.existsSync(a)) fs.copyFileSync(a, b);
      return { ...h, file };
    } catch (e) { trouble = e; }
  }
  if (trouble) throw new Error(`Wikimedia Commons: ${trouble.name === 'TimeoutError' ? 'timed out' : trouble.message}`);
  return null;
}

const HOSTS = ['upload.wikimedia.org', 'thumb.wikimedia.org']; // Wikimedia's own file servers

/** Kept between reels, so a photo is downloaded once. Returns null for an unsuitable picture. */
export async function download(h, chosen = false) {
  const file = at('.cache/photo-files', `${h.id}.jpg`), no = `${file}.unfit`, raw = `${file}.raw`;
  if (fs.existsSync(file)) return file;
  if (fs.existsSync(no) && !chosen) return null;
  const url = new URL(h.h > h.w ? h.url.replace('/1920px-', '/1280px-') : h.url);
  if (url.protocol !== 'https:' || !HOSTS.includes(url.host)) return null;
  let r;
  for (let i = 0; i < 4; i++) {
    r = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(40_000) });
    if (r.status !== 429 && r.status < 500) break;
    await r.arrayBuffer();
    await sleep(Math.min(20, Number(r.headers.get('retry-after')) || 2 + i * 2) * 1000);
  }
  if (!r.ok) throw new Error(`photo download answered ${r.status}`);
  try {
    writeFile(raw, Buffer.from(await r.arrayBuffer()));
    const tmp = `${file}.tmp.jpg`;
    await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', "scale='min(iw,2000)':'min(ih,2000)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-frames:v', '1', '-update', '1', '-q:v', '3', tmp]);
    // A picture chosen by hand or kept in the name book is taken as it is: a poet's only portrait may be old and grey.
    if (!chosen && !(await looksRight(tmp))) { fs.rmSync(tmp, { force: true }); writeFile(no, ''); return null; }
    if (h.w >= h.h * 0.95) await soften(tmp, softOf(file));
    moveFile(tmp, file);
    return file;
  } finally { fs.rmSync(raw, { force: true }); }
}

export const credit = (c) => `${c.by} (${c.license})`;
export const needsCredit = (c) => /^cc by/i.test(c.license ?? '');

// --- choosing by eye -----------------------------------------------------------------
const hitFile = (id) => { if (!/^wc\d+$/.test(id ?? '')) throw new Error('No such photo'); return at('.cache/photos', `hit-${id}.json`); };
/** Photos to choose from. Each is remembered, so the one picked keeps its maker and licence. */
export async function choices(query, max = 12) {
  const list = (await searchPhotos(query)).slice(0, max);
  for (const h of list) writeJSON(hitFile(h.id), h);
  return list.map(({ id, title, by, license, page }) => ({ id, title, by, license, page }));
}
const known = (id) => { const h = readJSON(hitFile(id), null); if (!h) throw new Error('Search for that photo again'); return h; };
/** A small copy for the page. */
export async function thumb(id) {
  const h = known(id), out = at('.cache/photos', `small-${id}.jpg`);
  if (!fs.existsSync(out)) {
    const full = at('.cache/photos', `${id}.jpg`);
    if (fs.existsSync(full)) await run('ffmpeg', ['-v', 'error', '-y', '-i', full, '-vf', 'scale=330:-2', '-frames:v', '1', '-update', '1', out]);
    else { const r = await fetch(h.url.replace(/\/\d+px-/, '/330px-'), { headers: AGENT, signal: AbortSignal.timeout(20_000) }); if (!r.ok) throw new Error(`Photo: error ${r.status}`); writeFile(out, Buffer.from(await r.arrayBuffer())); }
  }
  return out;
}
/** Downloads the chosen photo into the video's folder. */
export async function getPicked(id, dir) {
  const h = known(id), kept = await download(h, true), file = `${dir}/${id}.jpg`;
  if (!kept) throw new Error('That photo could not be used. Choose another one.');
  for (const [a, b] of [[kept, file], [softOf(kept), softOf(file)]]) if (fs.existsSync(a)) fs.copyFileSync(a, b);
  return { ...h, file };
}
