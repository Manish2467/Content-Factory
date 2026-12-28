// Finding a video by what it says, and taking one away. A deleted video can be put back for 30 days.
import fs from 'node:fs';
import path from 'node:path';
import { outputDir } from './config.js';
import { ID, getJob, jobDir, jobFile, listJobs } from './jobs.js';
import { bare, conceptFor } from './lexicon.js';
import { displayText } from './normalize.js';
import { readJSON, writeJSON } from './util.js';

export const KEEP_DAYS = 30;
const bin = () => path.join(outputDir(), '.deleted');
const inBin = (id) => { if (!ID.test(id)) throw new Error(`Not a video: ${id}`); return path.join(bin(), id); };
const sayWords = (t) => String(t ?? '').toLowerCase().normalize('NFC').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** The videos that have every word of the search, as written or by its meaning: "adhuwa" finds अदुवा and ginger. */
export function findVideos(query) {
  const asked = sayWords(String(query ?? '').slice(0, 100)).map((w) => ({ w, means: conceptFor(w)?.en }));
  if (!asked.length) return [];
  return listJobs().filter((job) => {
    const s = readJSON(jobFile(job.id, 'script.json'), null), text = [job.question, s?.title, ...(s?.scenes ?? []).map((x) => displayText(x.narration))].join(' ').toLowerCase().normalize('NFC');
    let ideas; return asked.every(({ w, means }) => text.includes(w) || (means && (ideas ??= new Set(sayWords(text).map((x) => conceptFor(bare(x))?.en))).has(means)));
  }).map((j) => j.id);
}

/** Moves a video out of its folder. busy says whether something is being made for it now. */
export function deleteVideo(id, busy = false) {
  const job = getJob(id);
  if (busy || ['scripting', 'producing', 'posting'].includes(job.status)) throw new Error('This video is being worked on. Wait until it is ready, then delete it.');
  fs.mkdirSync(bin(), { recursive: true });
  if (fs.existsSync(inBin(id))) throw new Error('A video with this name was deleted before. Remove that one for good first.');
  fs.renameSync(jobDir(id), inBin(id));
  writeJSON(path.join(inBin(id), 'job.json'), { ...job, deletedAt: new Date().toISOString() });
}
export function listDeleted() {
  if (!fs.existsSync(bin())) return [];
  return fs.readdirSync(bin()).filter((d) => ID.test(d)).map((d) => readJSON(path.join(bin(), d, 'job.json'), null)).filter((j) => j?.deletedAt).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
export function restoreVideo(id) {
  if (!listDeleted().some((j) => j.id === id)) throw new Error('That video is no longer there');
  if (fs.existsSync(jobDir(id))) throw new Error('There is a newer video with the same name');
  const { deletedAt, ...job } = readJSON(path.join(inBin(id), 'job.json'));
  fs.renameSync(inBin(id), jobDir(id)); writeJSON(jobFile(id, 'job.json'), job);
}
export function eraseVideo(id) {
  if (!listDeleted().some((j) => j.id === id)) throw new Error('That video is no longer there');
  fs.rmSync(inBin(id), { recursive: true, force: true });
}
/** Lets go of what was deleted more than 30 days ago. */
export function emptyOld(now = Date.now()) { for (const j of listDeleted()) if (now - Date.parse(j.deletedAt) > KEEP_DAYS * 864e5) eraseVideo(j.id); }
