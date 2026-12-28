// Many videos at once, for one or more businesses. Each is checked first; then they are made one after another.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readOwn, splitScenes, uploadFile } from './own.js';
import { busy, idle, startOwn } from './pipeline.js';
import { listProfiles } from './profiles.js';
import { canSpeak, listVoices } from './speech.js';
import { readLook } from './captionlooks.js';
import { STYLES } from './styles.js';
import { varied } from './learn.js';
import { readRefs } from './refs.js';

export const MAX_BATCH = 50;
let awake = null;
/** Keeps a Mac from sleeping until the queue is empty. The lid must stay open. */
function stayAwake() {
  if (awake || process.platform !== 'darwin') return;
  awake = spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }); awake.on('error', () => {}); awake.unref();
  (async () => { while (busy()) await idle(); awake?.kill(); awake = null; })();
}
/** One recording and its script, made once in each chosen style, to compare and keep the best. Starts nothing unless all of it is right. */
export function startStyles({ styles, audio, ...own } = {}, begin = startOwn) {
  const list = [...new Set(Array.isArray(styles) ? styles : [])];
  if (!list.length || list.some((s) => !Object.hasOwn(STYLES, s))) throw new Error('Choose the styles from the list');
  if (list.length === 1) return begin({ ...own, audio, style: list[0] });
  if (!audio) throw new Error('Add your audio first. Several styles at once need a voice');
  const set = randomBytes(4).toString('hex'), jobs = list.map((style, setN) => begin({ ...own, audio, style, set, setN, auto: true }));
  stayAwake();
  return { ...jobs[0], set, ids: jobs.map((j) => j.id) };
}
/** Starts nothing unless every item is right. */
export function startBatch({ items, captionLook } = {}, begin = startOwn) {
  readLook(captionLook);
  if (!Array.isArray(items) || !items.length) throw new Error('Add at least one video');
  if (items.length > MAX_BATCH) throw new Error(`Add at most ${MAX_BATCH} videos at a time`);
  const profiles = new Set(listProfiles().map((p) => p.id)), voices = canSpeak() ? new Set(listVoices().filter((v) => v.ready).map((v) => v.id)) : new Set(), bad = [];
  for (const [n, x] of items.entries()) try {
    if (!profiles.has(x.profile)) throw new Error('choose a business');
    if (x.style !== 'vary' && !Object.hasOwn(STYLES, x.style)) throw new Error('choose a style');
    splitScenes(readOwn(x.text).text); readRefs(x.refs);
    if (x.audio) uploadFile(x.audio); else if (!x.voice) throw new Error('add a recording or choose a voice'); else if (!voices.has(x.voice)) throw new Error('that voice is not ready');
  } catch (e) { bad.push(`${String(x?.title || `Video ${n + 1}`).slice(0, 60)}: ${e.message}`); }
  if (bad.length) throw new Error(bad.slice(0, 5).join('. ') + (bad.length > 5 ? `, and ${bad.length - 5} more` : ''));
  const batch = randomBytes(4).toString('hex'), turns = new Map();
  for (const p of new Set(items.map((x) => x.profile))) turns.set(p, varied(p, items.filter((x) => x.profile === p && x.style === 'vary').length));
  const jobs = items.map((x) => begin({ title: x.title, text: x.text, audio: x.audio || null, speak: x.audio ? null : x.voice, profile: x.profile, refs: x.refs, style: x.style === 'vary' ? turns.get(x.profile).shift() : x.style, batch, captionLook, auto: true }));
  stayAwake();
  return { batch, ids: jobs.map((j) => j.id) };
}
