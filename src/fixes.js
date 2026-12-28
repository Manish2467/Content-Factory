// Repairs to one part of a finished video, from one time to another. The rest of the video stays as it was.
// Each fix changes the finished plan (the timeline), in order, so its times are those of the video it was made for.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { duration, readJSON, run, writeJSON } from './util.js';
import { has, jobFile } from './jobs.js';
import { FPS, cuts, pages, sceneWords } from './timeline.js';
import { alignToPauses, findPauses } from './align.js';
import { matchVoice } from './voicematch.js';
import { detectLanguage } from './normalize.js';
import { voiceText } from './tts.js';
import { drawnScene, isScene } from './library.js';
import { clipFile } from './own.js';
import { fetchOne } from './broll.js';
import { renderPart } from './render.js';
import { softOf } from './photos.js';
import { readUse, useSkill } from './skills.js';

export const KINDS = { picture: 'New picture', caption: 'New captions', voice: 'New voice', cut: 'Removed' };
export const MOST = 40;
const LONGER = ['voice', 'cut']; // these change the length of the video
const file = (id) => jobFile(id, 'fixes.json');
export const listFixes = (id) => readJSON(file(id), []);
export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0').replace(/\.0$/, '')}`;

/** Seconds from "1:23.5", "83.5" or 83.5. Nepali digits work too. */
export function seconds(v) {
  const t = String(v ?? '').trim().replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(t);
  if (!m || (m[1] && Number(m[2]) >= 60)) throw new Error(`"${t}" is not a time. Write it like 0:12 or 1:05.5`);
  return Number(m[1] ?? 0) * 60 + Number(m[2]);
}

const wordsIn = (t, a, b) => t.captions.flatMap((c) => c.words).filter((w) => (w.from + w.to) / 2 >= a && (w.from + w.to) / 2 < b);

/** Checks what was asked for and puts it in a safe order: the times all belong to the video as it is now. */
export function readFixes(id, raw, voiceKey) {
  const t = readJSON(jobFile(id, 'timeline.json'), null);
  if (!t) throw new Error('Make the video first');
  if (!Array.isArray(raw) || !raw.length) throw new Error('Add at least one fix');
  if (raw.length > MOST) throw new Error(`Add at most ${MOST} changes at a time`);
  const length = (t.end?.from ?? t.frames) / t.fps, batch = randomBytes(4).toString('hex');
  const fixes = raw.map((x) => {
    const from = seconds(x.from), to = Math.min(seconds(x.to), length), when = `${clock(from)} to ${clock(to)}`;
    if (!Object.hasOwn(KINDS, x.kind)) throw new Error('Choose what to fix');
    if (from >= length) throw new Error(`The video ends at ${clock(length)}`);
    if (to - from < 0.3) throw new Error(`${when}: the end must be later than the start`);
    const fix = { batch, kind: x.kind, from, to, voice: voiceKey, was: wordsIn(t, from * t.fps, to * t.fps).map((w) => w.text).join(' ') };
    const text = String(x.text ?? '').replace(/\s+/g, ' ').trim();
    if (text.length > 600) throw new Error(`${when}: the text is over 600 characters`);
    if (x.kind === 'cut' && length - (to - from) < 3) throw new Error('That would leave almost nothing of the video');
    if (x.kind === 'caption') fix.text = text; // empty means no captions there
    if (x.kind === 'voice') {
      if (!/[\p{L}\p{N}]/u.test(text)) throw new Error(`${when}: write the words you say in the new recording`);
      clipFile(x.audio); // it must be there before anything starts
      Object.assign(fix, { text, audio: x.audio });
    }
    if (x.kind === 'picture') {
      const v = x.visual ?? {}, what = String(v.query ?? v.name ?? '').trim().slice(0, 100);
      if (v.type === 'scene' && isScene(v.name)) Object.assign(fix, { visual: { type: 'scene', name: v.name }, cast: Math.round(from * 10) % 14 });
      else if (v.type === 'photo' && what) fix.visual = { type: 'photo', query: what, ...(/^wc\d+$/.test(v.pick ?? '') && { pick: v.pick }) };
      else if (v.type === 'app' && what) fix.visual = { type: 'app', name: what };
      else if (v.type === 'own' && /^[a-f0-9]{16}$/.test(v.image ?? '') && has(id, `broll/own${v.image}.jpg`)) fix.visual = { type: 'own', image: v.image };
      else if (v.type === 'skill') fix.visual = { type: 'skill', ...readUse(v) };
      else throw new Error(`${when}: say what to show instead`);
      const label = String(x.label ?? '').trim().slice(0, 40);
      if (label) fix.label = label;
    }
    return fix;
  });
  const long = fixes.filter((x) => LONGER.includes(x.kind)).sort((a, b) => b.from - a.from); // the last part first, so earlier times stay right
  for (const [i, x] of long.entries()) if (long[i + 1] && long[i + 1].to > x.from) throw new Error(`${clock(long[i + 1].from)} and ${clock(x.from)}: these two parts overlap. Fix one, then the other.`);
  if (long.reduce((n, x) => n - (x.kind === 'cut' ? x.to - x.from : 0), length) < 3) throw new Error('That would leave almost nothing of the video');
  return [...fixes.filter((x) => !LONGER.includes(x.kind)), ...long];
}
export function saveFixes(id, fixes) {
  for (const x of fixes) if (x.audio) { const to = jobFile(id, 'fixes', `${x.audio}.mp3`); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(clipFile(x.audio), to); }
  writeJSON(file(id), [...listFixes(id), ...fixes]);
}
export function undoFixes(id) {
  const all = listFixes(id);
  if (!all.length) throw new Error('There is no fix to undo');
  writeJSON(file(id), all.filter((x) => x.batch !== all.at(-1).batch));
}

// --- changes to the plan, all in frames ----------------------------------------------
/** Shows something else from a to b. A picture that was interrupted goes on afterwards where it would have been. */
export function setPicture(t, a, b, visual, title = '') {
  const out = [];
  for (const s of t.shots) {
    const end = s.from + s.frames;
    if (end <= a || s.from >= b) { out.push(s); continue; }
    if (s.from < a) out.push({ ...s, frames: a - s.from });
    if (end > b) { const skip = b - s.from, v = s.visual; out.push({ ...s, from: b, frames: end - b, cont: true, visual: { ...v, ...(v.offset !== undefined || ['scene', 'stage', 'skill'].includes(v.type) ? { offset: (v.offset ?? 0) + skip } : {}), ...(v.tiles && { tiles: v.tiles.map((x) => ({ ...x, at: Math.max(0, x.at - skip) })) }) } }); }
  }
  const scene = t.shots.findLast((s) => s.from <= a)?.scene ?? 0;
  t.shots = [...out, ...cuts({ from: a, frames: b - a, scene, title, visual })].sort((x, y) => x.from - y.from);
  const src = t.sfx.find((s) => s.name === 'whoosh')?.src;
  t.sfx = t.sfx.filter((s) => s.name === 'chime' || s.at < a - 5 || s.at >= b - 5);
  if (src && a > 0) t.sfx.push({ name: 'whoosh', at: Math.max(0, a - 5), volume: 0.1, src });
}

/** Takes the words between a and b out. A line with words on both sides becomes two lines. */
const dropWords = (t, a, b) => {
  t.captions = t.captions.flatMap((c) => {
    const mid = (w) => (w.from + w.to) / 2, before = c.words.filter((w) => mid(w) < a), after = c.words.filter((w) => mid(w) >= b);
    if (before.length + after.length === c.words.length && !(before.length && after.length)) return [c];
    return [before.length && { from: c.from, to: before.at(-1).to, words: before }, after.length && { from: after[0].from, to: c.to, words: after }].filter(Boolean);
  });
};
/** Puts words (in frames) into the captions between a and b, in place of those that were there. */
export function setWords(t, a, b, words) {
  dropWords(t, a, b);
  const group = pages(words.map((w) => ({ text: w.text, from: w.from / t.fps, to: w.to / t.fps })), t.captionStyle);
  let n = 0;
  const added = group.map((p) => { const mine = words.slice(n, (n += p.length)); return { from: mine[0].from, to: mine.at(-1).to, words: mine }; });
  added.forEach((c, i) => { const next = added[i + 1]?.from ?? Math.min(b, c.to + 6); c.to = next - c.to > 75 ? c.to + 30 : Math.max(c.to, next); });
  t.captions = [...t.captions, ...added].sort((x, y) => x.from - y.from);
  t.captions.forEach((c, i) => { const next = t.captions[i + 1]; if (next && c.to > next.from) c.to = Math.max(c.from + 1, next.from); });
}
/** New text for words already spoken: one for one when the count is the same, else shared out by length. */
export function retime(old, text, a, b) {
  const list = text.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x));
  if (!list.length) return [];
  if (list.length === old.length) return list.map((w, i) => ({ text: w, from: old[i].from, to: old[i].to }));
  const from = old[0]?.from ?? a, to = Math.max(old.at(-1)?.to ?? b, from + list.length), all = list.reduce((n, w) => n + w.length + 1, 0);
  let n = 0;
  return list.map((w) => { const x = Math.round(from + ((to - from) * n) / all); n += w.length + 1; return { text: w, from: x, to: Math.max(x + 1, Math.round(from + ((to - from) * n) / all)) }; });
}
/** Makes the part from a to b last `len` frames (0 removes it) and moves everything after it. */
export function resize(t, a, b, len) {
  const move = (x) => (x <= a ? x : x >= b ? x + len - (b - a) : Math.round(a + ((x - a) * len) / (b - a)));
  dropWords(t, a, b);
  const span = (s) => { const from = move(s.from), frames = move(s.from + s.frames) - from; return { ...s, from, frames, ...(s.visual?.tiles && { visual: { ...s.visual, tiles: s.visual.tiles.map((x) => ({ ...x, at: Math.max(0, move(s.from + x.at) - from) })) } }) }; };
  t.shots = t.shots.map(span).filter((s) => s.frames > 0);
  t.scenes = t.scenes.map(span).filter((s) => s.frames > 0);
  t.captions = t.captions.map((c) => ({ from: move(c.from), to: Math.max(move(c.from) + 1, move(c.to)), words: c.words.map((w) => ({ ...w, from: move(w.from), to: Math.max(move(w.from) + 1, move(w.to)) })) }));
  t.sfx = t.sfx.filter((s) => s.at < a || s.at >= b).map((s) => ({ ...s, at: move(s.at) }));
  t.frames = move(t.frames);
}

// --- sound ---------------------------------------------------------------------------
const level = async (f, from, to) => Number(/mean_volume: (-?[\d.]+) dB/.exec((await run('ffmpeg', ['-hide_banner', '-nostats', ...(to ? ['-ss', String(from), '-to', String(to)] : []), '-i', f, '-af', 'volumedetect', '-f', 'null', '-'])).stderr)?.[1] ?? NaN);
/** The voice without the part from a to b (in seconds of the sound), with the clip there instead if given. */
export async function splice(voice, out, a, b, clip = null) {
  const total = await duration(voice), parts = [], edge = 0.012;
  const args = ['-v', 'error', '-y', '-i', voice];
  const shape = 'aformat=sample_fmts=s16:sample_rates=44100:channel_layouts=mono';
  if (a > 0.02) parts.push(`[0:a]atrim=0:${a},asetpts=PTS-STARTPTS,afade=t=out:st=${Math.max(0, a - edge)}:d=${edge},${shape}`);
  if (clip) {
    args.push('-i', clip.file);
    const [want, is] = [await level(voice), await level(clip.file)], gain = Number.isFinite(want - is) ? Math.max(-15, Math.min(15, want - is)) : 0;
    parts.push(`[1:a]volume=${gain.toFixed(1)}dB,apad=whole_dur=${clip.seconds},atrim=0:${clip.seconds},asetpts=PTS-STARTPTS,${shape}`);
  }
  if (b < total - 0.02) parts.push(`[0:a]atrim=${b},asetpts=PTS-STARTPTS,afade=t=in:d=${edge},${shape}`);
  if (!parts.length) throw new Error('That would leave no sound');
  await run('ffmpeg', [...args, '-filter_complex', `${parts.map((p, i) => `${p}[p${i}]`).join(';')};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=0:a=1[o]`, '-map', '[o]', out]);
}
/** When each word of a new recording is said. */
async function hear(id, fix, clip) {
  const { seconds: len, silences } = await findPauses(clip);
  const vt = voiceText({ language: detectLanguage(fix.text), scenes: [{ narration: fix.text }] });
  const match = await matchVoice(vt.text, detectLanguage(fix.text), clip, jobFile(id), len).catch(() => null);
  return { len, words: sceneWords(vt.scenes[0], match?.how ? match.chars : alignToPauses(vt.text, len, silences)) };
}

/** Finds the pictures the fixes ask for. Returns them all, so their makers are credited. */
export async function fetchFixPictures(job, clips, { list = null } = {}) {
  const all = list ?? listFixes(job.id), out = {};
  let changed = false;
  for (const [i, x] of all.entries()) {
    if (x.kind !== 'picture' || ['scene', 'skill'].includes(x.visual.type)) continue;
    if (x.visual.type === 'own') { out[`fix.${i}`] = { id: `own${x.visual.image}`, own: true, photo: true, file: `broll/own${x.visual.image}.jpg`, ratio: 1.5, title: 'Your own image', by: 'you', license: '', page: '' }; continue; }
    if (!x.clip || !has(job.id, x.clip.file)) { const c = await fetchOne(job, x.visual, { ...clips, ...out }); if (c.missing) { delete x.clip; out[`fix.${i}`] = c; continue; } x.clip = c; changed = true; }
    out[`fix.${i}`] = x.clip;
  }
  if (list) return out; // only a preview: nothing is kept
  if (changed) writeJSON(file(job.id), all);
  if (Object.keys(out).length) writeJSON(jobFile(job.id, 'broll.json'), { ...clips, ...out });
  return out;
}

export async function applyFixes(job, t, found = {}, voiceKey, { list = null, tag = 'fix' } = {}) {
  const all = list ?? listFixes(job.id);
  if (!all.length) return t;
  t.shots.forEach((s, i) => { s.n = i; }); // later pictures keep moving the way they did
  const pub = (name) => jobFile(job.id, '.public', name), copy = (from, name) => { fs.copyFileSync(jobFile(job.id, from), pub(name)); return name; };
  const lead = t.voiceFrom / t.fps;
  let changed = false;
  for (const [i, x] of all.entries()) {
    const when = `${clock(x.from)} to ${clock(x.to)}`;
    if (x.voice !== voiceKey) { t.warnings.push(`The fix at ${when} was left out, because the script or voice changed after it`); continue; }
    const a = Math.max(0, Math.round(x.from * t.fps)), b = Math.min(t.frames, Math.round(x.to * t.fps));
    if (b <= a) continue;
    if (x.kind === 'picture') {
      const c = found[`fix.${i}`];
      let visual = { type: 'scene', ...drawnScene(x.visual.name, x.cast ?? i % 14) };
      if (x.visual.type === 'skill') visual = { ...(await useSkill(x.visual, jobFile(job.id, '.public'), `${tag}${i}.mp4`)), part: b - a, offset: 0 };
      else if (x.visual.type !== 'scene') {
        if (!c || c.missing) { t.warnings.push(`No picture was found for "${x.visual.query ?? x.visual.name}", so ${when} was left as it was`); continue; }
        const soft = softOf(c.file);
        visual = c.photo ? { type: 'photo', src: copy(c.file, `${tag}${i}.jpg`), ratio: c.ratio ?? 1.5, ...(has(job.id, soft) && soft !== c.file && { soft: copy(soft, `${tag}${i}.soft.jpg`) }) }
          : { type: 'app', name: x.visual.name, plain: Boolean(c.plain), src: copy(c.file, `${tag}${i}.jpg`), icon: c.icon ? copy(c.icon, `${tag}${i}.icon.jpg`) : null };
      }
      setPicture(t, a, b, visual, x.label);
    } else if (x.kind === 'caption') setWords(t, a, b, retime(wordsIn(t, a, b), x.text, a, b));
    else {
      const next = `${tag}${i}.wav`, clip = x.kind === 'voice' ? jobFile(job.id, 'fixes', `${x.audio}.mp3`) : null;
      if (clip && !x.heard) { x.heard = await hear(job.id, x, clip); changed = true; }
      const len = clip ? Math.max(1, Math.round((x.heard.len + 0.12) * t.fps)) : 0;
      await splice(pub(t.voice), pub(next), Math.max(0, a / t.fps - lead), Math.max(0, b / t.fps - lead), clip && { file: clip, seconds: len / t.fps });
      const start = Math.max(a, t.voiceFrom); // the voice begins a moment after the picture
      resize(t, a, b, len + (start - a));
      if (clip) setWords(t, a, a + len, x.heard.words.map((w) => { const from = start + Math.round(w.from * t.fps); return { text: w.text, from, to: Math.max(from + 1, start + Math.round(w.to * t.fps)) }; }));
      t.voice = next;
    }
  }
  if (list) return t;
  if (changed) writeJSON(file(job.id), all);
  writeJSON(jobFile(job.id, 'timeline.json'), t);
  return t;
}

// --- a look before the change is made ------------------------------------------------
let turn = Promise.resolve(); // one at a time: each one needs a browser
/** Renders only the changed part, small, into try/<key>.mp4. The video itself is not touched. */
export function tryFix(job, raw, voiceKey) {
  const next = turn.catch(() => {}).then(() => tryNow(job, raw, voiceKey));
  turn = next; return next;
}
async function tryNow(job, raw, voiceKey) {
  const [x] = readFixes(job.id, [raw], voiceKey), stamp = fs.statSync(jobFile(job.id, 'timeline.json')).mtimeMs;
  const { batch, ...same } = x, key = createHash('sha1').update(JSON.stringify([same, stamp])).digest('hex').slice(0, 16), out = jobFile(job.id, 'try', `${key}.mp4`), info = jobFile(job.id, 'try', `${key}.json`);
  if (fs.existsSync(out) && fs.existsSync(info)) return readJSON(info);
  if (!has(job.id, '.public')) throw new Error('The working files of this video are gone. Press Make the video again once, then preview.');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const t = readJSON(jobFile(job.id, 'timeline.json')), tag = `try-${key}-`; t.warnings ??= [];
  if (x.audio) { fs.mkdirSync(jobFile(job.id, 'fixes'), { recursive: true }); fs.copyFileSync(clipFile(x.audio), jobFile(job.id, 'fixes', `${x.audio}.mp3`)); }
  try {
    const found = await fetchFixPictures(job, readJSON(jobFile(job.id, 'broll.json'), {}), { list: [x] }), c = found['fix.0'];
    if (c?.missing) throw new Error(`No picture was found for "${x.visual.query ?? x.visual.name}". ${c.missing}`);
    const before = t.frames; await applyFixes(job, t, found, voiceKey, { list: [x], tag });
    const a = Math.round(x.from * t.fps), b = Math.round(x.to * t.fps) + t.frames - before, side = Math.round(t.fps * (x.kind === 'cut' ? 1.5 : 0.3));
    const from = Math.max(0, a - side), to = Math.min(t.frames - 1, Math.max(from + 15, Math.min(b + side, from + 10 * t.fps)));
    await renderPart(job.id, t, { from, to }, out);
    const said = { file: `${key}.mp4`, seconds: (to - from) / t.fps, ...(c?.photo && /^wc/.test(c.id) && { pick: c.id }), ...(c && { title: c.title, by: c.by, license: c.license }) };
    writeJSON(info, said); return said;
  } finally { for (const f of fs.readdirSync(jobFile(job.id, '.public'))) if (f.startsWith(tag)) fs.rmSync(jobFile(job.id, '.public', f), { force: true }); }
}
/** Previews belong to the video as it was; they go when it is made again. */
export const dropTries = (id) => fs.rmSync(jobFile(id, 'try'), { recursive: true, force: true });
