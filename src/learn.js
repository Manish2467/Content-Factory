// What the app remembers for each business: the owner's corrections, and what did well after posting.
// This is a memory of choices, not AI training. Everything is in .state/learned.json and can be removed one by one.
import fs from 'node:fs';
import path from 'node:path';
import { stateDir } from './config.js';
import { readJSON, writeJSON } from './util.js';
import { jobFile, listJobs } from './jobs.js';
import { folderOf } from './profiles.js';
import { bare, conceptFor } from './lexicon.js';
import { COMMON } from './nepali-words.js';
import { sound } from './listen.js';
import { shotsOf } from './script.js';
import { HOOKS, hookOf } from './coach.js';
import { STYLES, TURNS } from './styles.js';

const file = () => path.join(stateDir(), 'learned.json');
const EMPTY = () => ({ words: {}, means: {}, spelt: {}, shows: {}, avoid: {}, own: {}, style: '' });
const ownFile = (image) => path.join(stateDir(), 'learned-pictures', `${image}.jpg`);
export const businessOf = (job) => folderOf(job);
export const memory = (id) => ({ ...EMPTY(), ...readJSON(file(), {})[id] });
function change(id, fn) { const all = readJSON(file(), {}), m = { ...EMPTY(), ...all[id] }; if (fn(m) === false) return; all[id] = m; writeJSON(file(), all); }
const trim = (o, max) => { const k = Object.keys(o); for (const x of k.slice(0, Math.max(0, k.length - max))) delete o[x]; };

// --- spelling -----------------------------------------------------------------------
const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, common = new Set([...COMMON].map((w) => w.normalize('NFC')));
function apart(a, b) { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); row = next; } return row.at(-1); }
/** Only a different spelling of the same word is learned. A word changed for its meaning is not. */
export function spellings(before, after) {
  const cut = (t) => String(t ?? '').split(/\s+/).map((w) => w.replace(EDGE, '').normalize('NFC')).filter(Boolean), a = cut(before), b = cut(after);
  if (a.length !== b.length) return [];
  const odd = a.map((w, i) => [w, b[i]]).filter(([x, y]) => x !== y);
  if (odd.length > Math.max(3, a.length / 4)) return []; // rewritten, not corrected
  return odd.filter(([x, y]) => {
    if (/\p{N}/u.test(x + y) || x.length < 3 || y.length < 2 || common.has(x)) return false;
    const [p, q] = [conceptFor(x), conceptFor(y)]; if (p && q && p !== q) return false;
    const [m, n] = [sound(x), sound(y)]; return m.length > 1 && (m === n || apart(m, n) <= Math.max(1, Math.floor(Math.max(m.length, n.length) * 0.3)));
  });
}
export function learnWords(id, before, after) {
  const pairs = spellings(before, after);
  if (pairs.length) change(id, (m) => { for (const [x, y] of pairs) { if (m.words[y] === x) delete m.words[y]; else { delete m.words[x]; m.words[x] = y; } for (const k of Object.keys(m.words)) if (m.words[k] === x) m.words[k] = y; } trim(m.words, 300); });
  return pairs;
}
/** Corrects a new script the way the owner corrected earlier ones. */
export function applyWords(id, text) {
  const used = []; let out = text.normalize('NFC');
  for (const [x, y] of Object.entries(memory(id).words)) { const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{M}\\p{N}])`, 'gu'); if (re.test(out)) { out = out.replace(re, () => y); used.push(`${x} → ${y}`); } }
  return { text: used.length ? out : text, used };
}

/** What a word is in English, told by the owner, so it is pictured from then on. */
export function teach(id, word, english) {
  const said = String(word ?? '').replace(EDGE, '').normalize('NFC').slice(0, 60), w = bare(said), en = String(english ?? '').replace(/[^\p{L}\p{N} '-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (w.length < 2 || w.includes(' ')) throw new Error('Choose one word');
  if (!/^[\x20-\x7e]{2,}$/.test(en)) throw new Error('Write what it is in English, for example: ginger');
  change(id, (m) => { delete m.means[w]; m.means[w] = en; m.spelt[w] = said; trim(m.means, 300); trim(m.spelt, 300); });
}
// --- pictures and style -------------------------------------------------------------
const key = (label) => bare(String(label ?? '')).trim();
/** A different picture chosen for a word that has a label. */
export function learnScript(id, old, now) {
  if (!old || old.scenes.length !== now.scenes.length) return;
  old.scenes.forEach((s, i) => learnWords(id, s.narration, now.scenes[i].narration));
  change(id, (m) => {
    let any = false;
    old.scenes.forEach((s, i) => { const a = shotsOf(s), b = shotsOf(now.scenes[i]); if (a.length !== b.length) return; b.forEach((x, k) => { const w = key(a[k].label); if (!w || !['photo', 'app', 'scene'].includes(x.visual.type) || JSON.stringify(x.visual) === JSON.stringify(a[k].visual)) return; delete m.shows[w]; m.shows[w] = { label: a[k].label, visual: x.visual }; any = true; }); });
    trim(m.shows, 200); return any;
  });
}
export function applyShows(id, script) {
  const { shows } = memory(id), used = [];
  if (!Object.keys(shows).length) return { script, used };
  const scenes = script.scenes.map((s) => { if (!s.shots?.length) return s; const shots = s.shots.map((x) => { const y = shows[key(x.label)]; if (!x.label || !y || x.visual.type === 'chart') return x; used.push(y.label); return { ...x, visual: { ...y.visual } }; }); return { ...s, visual: shots[0].visual, shots }; });
  return { script: used.length ? { ...script, scenes } : script, used: [...new Set(used)] };
}
export const learnAvoid = (id, query, picture) => { if (query && picture) change(id, (m) => { m.avoid[query] = [...new Set([...(m.avoid[query] ?? []), String(picture)])].slice(-30); if (m.own[query]) delete m.own[query]; trim(m.avoid, 200); }); };
export function learnOwn(id, query, source, image) { if (!query) return; fs.mkdirSync(path.dirname(ownFile(image)), { recursive: true }); fs.copyFileSync(source, ownFile(image)); change(id, (m) => { delete m.own[query]; m.own[query] = image; trim(m.own, 100); }); }
export const ownPicture = (m, query) => { const image = m.own[query]; return image && fs.existsSync(ownFile(image)) ? { image, file: ownFile(image) } : null; };
export const learnStyle = (id, style) => change(id, (m) => { if (m.style === style) return false; m.style = style; });

/** Everything remembered, in words, for the dashboard. */
export function remembered(id) {
  const m = memory(id), show = (v) => v.type === 'scene' ? 'an animation' : `"${(v.query ?? v.name ?? '').split(';')[0]}"`;
  return [...Object.entries(m.means).map(([w, en]) => ({ kind: 'means', key: w, text: `${m.spelt[w] ?? w} is ${en}` })), ...Object.entries(m.words).map(([x, y]) => ({ kind: 'words', key: x, text: `Write ${y}, not ${x}` })), ...Object.entries(m.shows).map(([k, x]) => ({ kind: 'shows', key: k, text: `For ${x.label}, show ${show(x.visual)}` })),
    ...Object.keys(m.own).map((q) => ({ kind: 'own', key: q, text: `Use your own picture for "${q.split(';')[0]}"` })), ...Object.entries(m.avoid).map(([q, l]) => ({ kind: 'avoid', key: q, text: `Do not use ${l.length === 1 ? 'one picture' : `${l.length} pictures`} for "${q.split(';')[0]}"` })), ...(m.style ? [{ kind: 'style', key: m.style, text: `Start with the style ${STYLES[m.style] ?? m.style}` }] : [])];
}
export function forget(id, kind, k) { change(id, (m) => { if (kind === 'style') m.style = ''; else if (['words', 'means', 'shows', 'avoid', 'own'].includes(kind) && Object.hasOwn(m[kind], k)) delete m[kind][k]; else throw new Error('That is no longer remembered'); }); }
export function forgetBusiness(id) { const all = readJSON(file(), {}); if (all[id]) { delete all[id]; writeJSON(file(), all); } }

// --- results ------------------------------------------------------------------------
export const NEED = 5;
const middle = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
const LENGTH = { short: 'under 30 seconds', medium: '30 to 60 seconds', long: 'over a minute' };
function traits(job) {
  const s = readJSON(jobFile(job.id, 'script.json'), null), t = readJSON(jobFile(job.id, 'timeline.json'), null), sec = t ? (t.end?.from ?? t.frames) / t.fps : 0;
  return { style: job.style ?? 'photos', opening: s && hookOf(s.scenes.map((x) => x.narration).join('\n')), length: sec ? (sec < 30 ? 'short' : sec <= 60 ? 'medium' : 'long') : null };
}
/** What did clearly better for one business. Needs five videos with views, and two on each side of a comparison. */
export function results(id, jobs = listJobs()) {
  const mine = jobs.filter((j) => j.status === 'posted' && !j.demo && businessOf(j) === id), seen = mine.filter((j) => Number.isFinite(j.views)).map((j) => ({ views: j.views, ...traits(j) }));
  const found = [], names = { style: (v) => `${STYLES[v] ?? v} videos`, opening: (v) => `Videos that open with ${HOOKS[v]}`, length: (v) => `Videos ${LENGTH[v]}` };
  if (seen.length >= NEED) for (const what of Object.keys(names)) {
    const options = [...new Set(seen.map((x) => x[what]).filter(Boolean))].map((v) => { const yes = seen.filter((x) => x[what] === v).map((x) => x.views), no = seen.filter((x) => x[what] && x[what] !== v).map((x) => x.views); return { v, n: yes.length, times: yes.length > 1 && no.length > 1 ? middle(yes) / Math.max(1, middle(no)) : 0 }; }).sort((a, b) => b.times - a.times);
    if (options[0]?.times >= 1.25) found.push({ what, value: options[0].v, times: options[0].times, text: `${names[what](options[0].v)} got about ${Math.min(99, options[0].times).toFixed(1)} times the views of your others (${options[0].n} of ${seen.length} videos)` });
  }
  return { posted: mine.length, counted: seen.length, need: NEED, found, waiting: mine.filter((j) => !Number.isFinite(j.views)).map((j) => ({ id: j.id, question: j.question })) };
}
/** Styles for many videos: all of them in turn, with every second one the style that did best. */
export function varied(id, count, jobs) {
  const best = results(id, jobs).found.find((x) => x.what === 'style')?.value, all = TURNS.filter((s) => s !== best);
  return Array.from({ length: count }, (_, i) => (best ? (i % 2 ? all[(i >> 1) % all.length] : best) : all[i % all.length]));
}
