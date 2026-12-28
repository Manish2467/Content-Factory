// The hidden English of a recording, used only to choose pictures. The voice, the words and the captions never change.
// It is rough. Tried on 18 real recordings it called चाकु (jaggery) a knife and तिल (sesame) oil, while the script's own words were already
// understood, so its sentences are not trusted. What it does get right is a borrowed word: क्याङ्गरु in the script and "kangaroo" heard
// at the same moment are the same word, because they also sound the same.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { has, jobFile, listJobs } from './jobs.js';
import { canListen, inEnglish } from './listen.js';
import { readJSON, writeJSON } from './util.js';

const VERSION = 1;
/** The English of a job's own recording, made once. Without a recording or the listening model there is none, and nothing else changes. */
export async function hiddenEnglish(job, listen = inEnglish, able = canListen) {
  if (!has(job.id, 'own-audio.mp3')) return [];
  const key = `${VERSION}:${createHash('sha256').update(fs.readFileSync(jobFile(job.id, 'own-audio.mp3'))).digest('hex')}`;
  const kept = (id) => { const e = readJSON(jobFile(id, 'english.json'), null); return e?.key === key && Array.isArray(e.parts) ? e.parts : null; };
  const old = kept(job.id); if (old) return old;
  // The same recording in several styles is read once.
  let parts = job.set ? listJobs().filter((j) => j.set === job.set && j.id !== job.id).map((j) => kept(j.id)).find(Boolean) : null;
  if (!parts) { if (!able()) return []; try { parts = await listen(jobFile(job.id, 'own-audio.mp3')); } catch { return []; } }
  writeJSON(jobFile(job.id, 'english.json'), { key, parts });
  return parts;
}

const NEAR = 7; // seconds
/**
 * Words the script borrowed from English, by what was heard around the same time.
 * @param texts the scenes @param parts [{from,to,text}] in seconds @param unknown (word) => whether the app has no idea what it is
 * @param alike (nepali, english) => whether they sound the same
 * @returns Map nepali word => english word
 */
export function borrowed(texts, parts, unknown, alike) {
  const out = new Map(), total = texts.reduce((n, t) => n + t.length, 0), seconds = parts.at(-1)?.to;
  if (!seconds || !total) return out;
  const said = parts.flatMap((p) => [...p.text.matchAll(/[A-Za-z]{4,}/g)].map((m) => ({ en: m[0].toLowerCase(), at: p.from + (m.index / p.text.length) * (p.to - p.from) })));
  let before = 0;
  for (const t of texts) {
    for (const m of t.matchAll(/[\u0900-\u0963\u0970-\u097f]{4,}/g)) {
      const w = unknown(m[0]); if (!w || out.has(w)) continue;
      const at = ((before + m.index) / total) * seconds, hit = said.filter((s) => Math.abs(s.at - at) <= NEAR && alike(w, s.en)).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0];
      if (hit) out.set(w, hit.en);
    }
    before += t.length;
  }
  return out;
}
