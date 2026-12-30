// Free Nepali speech, made on this computer with the Swar voice model. Nothing is sent away.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomInt } from 'node:crypto';
import { spawn } from 'node:child_process';
import { at, env, stateDir } from './config.js';
import { duration, readJSON, run, sleep, writeJSON } from './util.js';
import { findPauses, parseSubtitles } from './align.js';
import { OWN_MAX_CHARS } from './own.js';
import { canListen, hear } from './listen.js';
import { plainEnv, pythonIn, windows } from './platform.js';
import { voiceEnv } from './graphics.js';
import { brief, briefly, direction, feelingAt, NOTE, toneOf } from './tones.js';

const root = () => env('VOICE_DIR', at('.cache/voice'));
const python = () => pythonIn(path.join(root(), 'env'));
/** Written by windows\\Voice.cmd when the last part is in, so a half-finished installation is never used. */
export const voiceReady = () => path.join(root(), 'env', 'all-parts-are-in.txt');
export const canSpeak = () => ['model/podvoices_ema.pt', 'model/vocab.txt', 'src/swar/pipeline/clone.py', 'hf'].every((f) => fs.existsSync(path.join(root(), f))) && fs.existsSync(python()) && (!windows() || fs.existsSync(voiceReady()));

// --- directions in [brackets] ---------------------------------------------------------
/** A recording of that mood or sound is used when there is one; otherwise it is made from the normal recording. */
export const MOODS = { normal: 'Normal', happy: 'Happy', excited: 'Excited', curious: 'Curious', serious: 'Serious', sad: 'Sad', whisper: 'Whisper' };
export const SOUNDS = { laugh: 'Laugh', sigh: 'Sigh' };
export { direction };
/** What the voice says to make a sound that is not a word. Breaths are made without it. */
const UTTER = { laugh: 'हा हा हा हा हा!', giggle: 'हि हि हि हि!', hmm: 'हम्म, हम्म।' };

/** How the whole script is spoken. People lift a question or an exciting line and relax in between, so there are two of
 * each: `high` for a sentence with ? or !, `low` for the others. [wide, up]: how much bigger the rises and falls of the voice are, and semitones higher. */
export const STYLES = {
  plain: { name: 'Plain', speed: 0.88 }, // nothing added: only what is written in [brackets] changes it
  calm: { name: 'Calm', speed: 0.84, high: [1, -0.2], low: [0.9, -0.3] },
  lively: { name: 'Lively', speed: 0.85, high: [1.35, 0.3], low: [1.15, 0.1] },
  excited: { name: 'Excited', speed: 0.85, high: [1.5, 0.4], low: [1.22, 0.1] },
};
export const STYLE = 'plain';
/** A question and an exciting line each get their own melody; plain sentences flow on together. Very short ones stay with the next. */
const sentences = (t) => { const out = []; for (const p of t.split(/(?<=[।॥?!.])\s+/)) { if (out.length && (out.at(-1).length < 14 || !(/[?!]$/.test(out.at(-1)) || /[?!]$/.test(p)))) out[out.length - 1] += ` ${p}`; else out.push(p); } return out; };

const LIMIT = 110; // about ten seconds: longer pieces make the model slur
/** Whole sentences together while they fit, then commas, then words. */
export function chunks(text, limit = LIMIT) {
  const pack = (parts) => { const out = []; for (const p of parts.map((x) => x.trim()).filter(Boolean)) { const last = out.at(-1); if (last && last.length + 1 + p.length <= limit) out[out.length - 1] = `${last} ${p}`; else out.push(p); } return out; };
  const cut = (t, seps) => (t.length <= limit || !seps.length ? [t] : pack(t.split(seps[0]).flatMap((p) => cut(p, seps.slice(1)))));
  return pack(cut(text.trim(), [/(?<=[।॥?!.])\s+/, /(?<=[,;:])\s+/, /\s+/]));
}
const after = (t) => (/[।॥?!.…]["”')]*$/.test(t) ? 0.32 : /[,;:]$/.test(t) ? 0.14 : 0.05);
/** A longer sentence needs a longer breath, and people wait a moment after a question. */
const breath = (t) => Math.round((after(t) + (/[।॥?!.]$/.test(t) ? Math.min(0.16, t.length / 700) + (/\?$/.test(t) ? 0.1 : 0) - 0.06 : 0)) * 100) / 100;
const sayable = (t) => t.replace(/\*\*|__|`/g, '').replace(/^\s*(?:#{1,6}|[*•])\s+/, '').replace(/\s*[—–]\s*/g, ', ').replace(/\.{3,}|…/g, ',').replace(/[^\p{L}\p{M}\p{N}\s.,;:?!।॥%₹$+\-/'’\u200c\u200d]/gu, ' ').replace(/([?!।]),/g, '$1').replace(/\s+/g, ' ').trim();

/** What to say, how, and with how much silence after it. A direction holds until the line ends. An instruction (a long note,
 * or a note on a line of its own) holds for everything below it, until the next one or [normal] on its own line.
 * @returns {{parts, notes}} notes: directions this voice could not follow */
export function planSpeech(text, voice, { any = false, style } = {}) {
  const how = Object.hasOwn(STYLES, style ?? '') ? STYLES[style] : null;
  const cues = parseSubtitles(text), parts = [], notes = new Set(); let used = false;
  const oneLine = (t) => t.replace(new RegExp(NOTE.source, 'g'), (m) => m.replace(/\s+/g, ' ')), lines = (cues ? [cues.map((c) => c.text).join(' ')] : oneLine(String(text ?? '')).split(/\n/));
  let told = null; const under = new Map(); // the instruction in force, and the sentences said under each
  const wait = (s) => { if (parts.length) parts.at(-1).gap = Math.max(parts.at(-1).gap, s); };
  const clipOf = (mood) => voice.clips[mood.split('+').find((m) => voice.clips[m])];
  /** Gives a sentence its recording and its melody. A recording made in that mood is used as it is; without one, the normal recording is bent to the feeling. */
  const shape = (part, now) => {
    const c = part.text, mine = now.mood === 'normal' ? null : clipOf(now.mood), tone = mine ? null : toneOf(now.mood, now.much), acts = voice.trained && how?.high?.[0] > 1 && now.mood === 'normal';
    // A trained voice has real recordings of the person asking and being excited, so those are used instead of bending.
    const own = mine ?? (acts && /[?!]$/.test(c) ? voice.clips[c.endsWith('?') ? 'curious' : 'excited'] : null), clip = own ?? voice.clips.normal, pace = (clip.speed ?? (how?.speed ?? 1) / (voice.trained && how ? STYLES.plain.speed : 1)) * now.speed * (tone?.speed ?? 1);
    const high = /[?!]["”')]*$/.test(c), stir = own ? null : tone ? [tone.wide + (high && tone.wide > 1 ? 0.1 : 0), tone.up] : how ? (high ? how.high : how.low) : null, bend = stir && (stir[0] !== 1 || stir[1] !== 0);
    Object.assign(part, { ref: clip.file, refText: clip.text, speed: Math.round(pace * (!tone && stir && high ? 1.04 : 1) * 100) / 100, db: Math.max(-10, Math.min(6, now.db + (tone?.db ?? (stir && !high ? -1 : 0)))), ...(bend && { lively: stir.map((x) => Math.round(x * 100) / 100) }), ...(tone?.fx && { fx: tone.fx }), ...(voice.model && { model: voice.model }) });
  };
  for (const line of lines) {
    const l = line.replace(/\[[^\]]*\]|\s*(?:\.{3,}|…)/g, (m) => (m.startsWith('[') ? m : ', [pause 0.35s] ')); // three dots: the speaker trails off
    const alone = /^\s*["“”']?\[[^\]]*\]["“”']?\s*$/.test(l);
    if (!l.trim()) { wait(0.6); continue; }
    const plainly = () => ({ speed: told?.speed ?? 1, db: told?.db ?? 0, mood: 'normal', by: told }); let now = plainly();
    l.split(NOTE).forEach((bit, i) => {
      if (i % 2) {
        const d = direction(bit), sets = alone && !d?.normal && ((d && d.pause === undefined && !d.sound) || (bit.trim().split(/\s+/).length > 3 && brief(bit)?.moods.length)), whole = sets || bit.length > 100 || /[.;।]\s+\S/.test(bit);
        if (whole) {
          const b = brief(bit); if (!b) return notes.add(`Nothing in "${bit.slice(0, 60)}${bit.length > 60 ? '…' : ''}" is something this voice can do, so it was left out. It was not spoken.`);
          told = b; now = plainly(); return notes.add(`Your instruction: ${briefly(b)}.`);
        }
        if (alone && d?.normal) { told = null; return; }
        if (!d) return notes.add(`[${bit}] is not a direction this voice knows, so it was left out`);
        if (d.pause !== undefined) { if (parts.length) parts.at(-1).gap += d.pause; else parts.push({ gap: d.pause }); return; }
        if (d.normal) { now = { speed: 1, db: 0, mood: 'normal', by: null }; return; }
        if (d.sound) {
          const rec = voice.clips[d.sound === 'giggle' ? 'laugh' : d.sound === 'exhale' ? 'sigh' : d.sound], c = voice.clips.normal;
          parts.push(rec ? { sound: rec.file, gap: 0.2 } : { make: d.sound, gap: 0.22, ...(UTTER[d.sound] && { say: UTTER[d.sound], ref: c.file, refText: c.text, speed: c.speed ?? 1, ...(voice.model && { model: voice.model }), ...(d.sound !== 'hmm' && { lively: [1.4, 0.8] }) }) });
        }
        if (d.mood) { now.mood = d.mood; now.much = d.much; now.by = null; } // a new feeling takes the place of the last one; [slow] or [loud] stays
        if (d.speed) now.speed = d.speed;
        if (d.db) now.db = d.db;
        return;
      }
      const say = sayable(bit); if (!/[\p{L}\p{N}]/u.test(say)) return;
      if (/[\u0900-\u097f]/.test(say)) used = true;
      const by = now.by, state = { ...now };
      for (const c of how || by || (toneOf(now.mood) && !clipOf(now.mood)) ? sentences(say).flatMap((x) => chunks(x)) : chunks(say)) {
        const part = { text: c }; parts.push(part); part.gap = (how || by ? breath(c) : after(c)) + (by?.rest ? 0.15 : 0);
        if (by) under.set(by, [...(under.get(by) ?? []), [part, state]]); else shape(part, state);
      }
    });
    wait(how ? 0.36 : 0.4);
  }
  for (const [b, list] of under) list.forEach(([part, state], k) => { const f = feelingAt(b, part.text, k, list.length); shape(part, { ...state, mood: f.soft && voice.clips.happy ? f.mood.replace('excited', 'happy') : f.mood, much: f.soft ? 0.6 : b.much }); }); // excited, but like talking: the smiling recording
  const spoken = parts.filter((p) => p.text);
  if (!spoken.length) throw new Error('Write the script first');
  if (!used && !any) throw new Error('The free voice speaks Nepali. Write the script in Nepali letters; English words in between are fine.');
  if (spoken.reduce((n, p) => n + p.text.length, 0) > OWN_MAX_CHARS) throw new Error(`Keep the script under ${OWN_MAX_CHARS} characters (about three minutes)`);
  parts.at(-1).gap = Math.min(parts.at(-1).gap, 0.3);
  return { parts, notes: [...notes] };
}

// --- voices ---------------------------------------------------------------------------
const file = () => path.join(stateDir(), 'voices.json');
const clipPath = (c) => { if (!/^[a-f0-9]{16}$/.test(c ?? '')) throw new Error('Add the recording again'); return path.join(stateDir(), 'voices', `${c}.wav`); };
const READY = [['maya', 'Maya', 'woman'], ['aarav', 'Aarav', 'man']];
const saved = () => readJSON(file(), []), modelPath = (id) => path.join(stateDir(), 'voices', `${id}.pt`);
function ready([id, name, kind]) {
  const p = readJSON(path.join(root(), `model/presets/${id}/voice.json`), null)?.prompts?.[0];
  return p && { id, name, kind, ready: true, clips: { normal: { file: path.join(root(), `model/presets/${id}/pieces`, path.basename(p.wav)), text: p.text, speed: p.speed } } };
}
const allVoices = () => [...READY.map(ready).filter(Boolean), ...saved().map((v) => ({ ...v, ...(v.trained && fs.existsSync(modelPath(v.id)) && { model: modelPath(v.id) }), clips: Object.fromEntries(Object.entries(v.clips).map(([k, c]) => [k, { file: clipPath(c.clip), text: c.text }])) }))];
export const voiceOf = (id) => allVoices().find((v) => v.id === id);
/** For the page: no file paths. */
export const listVoices = () => (canSpeak() ? allVoices().map(({ id, name, kind, ready: r, clips, model }) => ({ id, name, kind: kind ?? (model ? 'trained' : ''), ready: Boolean(r), has: Object.keys(clips) })) : []);

/** Checks a sample, keeps its first clear seconds, and writes down its words. */
export async function receiveSample(source, { listenTo = hear } = {}) {
  const clip = randomBytes(8).toString('hex'), out = clipPath(clip), raw = `${out}.raw.wav`, quiet = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try {
    try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vn', '-map', '0:a:0', '-t', '120', '-af', `${quiet},areverse,${quiet},areverse`, '-ar', '24000', '-ac', '1', raw]); }
    catch { throw new Error('That file has no readable sound. Use M4A, MP3, WAV, or a video with sound.'); }
    const { seconds, silences } = await findPauses(raw);
    if (!(seconds >= 0.3)) throw new Error('No voice was found in that recording');
    const stop = seconds <= 11 ? seconds : silences.map(([a, b]) => Math.min(a + 0.15, b)).filter((t) => t >= 5 && t <= 11).at(-1) ?? 10;
    await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-t', String(stop), '-af', 'loudnorm=I=-20:TP=-2', '-ar', '24000', '-ac', '1', out]);
    const text = stop >= 2 && canListen() ? (await listenTo(out).catch(() => ({ text: '' }))).text.replace(/\s+/g, ' ') : '';
    return { clip, seconds: await duration(out), cut: seconds > 11, text };
  } catch (e) { fs.rmSync(out, { force: true }); throw e; } finally { fs.rmSync(raw, { force: true }); }
}
export async function saveVoice({ id, name, mood = 'normal', clip, text, allowed } = {}) {
  const all = saved(), old = id ? all.find((v) => v.id === id) : null;
  if (id && !old) throw new Error('That voice is no longer there');
  if (allowed !== true) throw new Error('Confirm that this is your own voice, or that the person agreed');
  if (!Object.hasOwn(MOODS, mood) && !Object.hasOwn(SOUNDS, mood)) throw new Error('Choose the kind of recording');
  if (!fs.existsSync(clipPath(clip))) throw new Error('Add the recording again');
  const label = String(name ?? old?.name ?? '').replace(/[\p{Cc}<>]/gu, '').trim().slice(0, 30), words = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!label) throw new Error('Give the voice a name');
  if ([...READY.map(([i, n]) => ({ id: i, name: n })), ...all].some((v) => v !== old && v.name.toLowerCase() === label.toLowerCase())) throw new Error(`There is already a voice called ${label}`);
  if (!old && mood !== 'normal') throw new Error('Start a new voice with a normal recording');
  if (Object.hasOwn(MOODS, mood)) {
    if ((await duration(clipPath(clip))) < 3) throw new Error('Record at least 3 seconds of speech. 6 to 10 is best.');
    if (!/\p{L}/u.test(words)) throw new Error('Write the words that are spoken in the recording');
  }
  const v = { id: old?.id ?? randomBytes(4).toString('hex'), name: label, clips: { ...old?.clips, [mood]: { clip, text: words } } }, gone = old?.clips[mood]?.clip;
  writeJSON(file(), old ? all.map((x) => (x === old ? v : x)) : [...all, v]);
  if (gone && gone !== clip) fs.rmSync(clipPath(gone), { force: true });
  return { id: v.id, name: v.name };
}
export function removeVoice(id) {
  const all = saved(), v = all.find((x) => x.id === id);
  if (!v) throw new Error('That voice is no longer there');
  writeJSON(file(), all.filter((x) => x !== v));
  for (const c of Object.values(v.clips)) fs.rmSync(clipPath(c.clip), { force: true });
  fs.rmSync(modelPath(id), { force: true });
}
/** The voice of a person who read the training lines: a real recording for every feeling, and the trained model when it is wanted.
 * Pressing it again for the same person replaces the earlier one. */
export function keepTrained({ from, name, clips, model }) {
  const all = saved(), old = all.find((v) => v.from === from), id = old?.id ?? randomBytes(4).toString('hex'), taken = (n) => [...READY.map(([, x]) => ({ name: x })), ...all].some((v) => v !== old && v.name.toLowerCase() === n.toLowerCase());
  let label = name; for (let n = 2; taken(label); n++) label = `${name.slice(0, 26)} ${n}`;
  const v = { id, name: label, from, trained: true, clips: {} }; fs.mkdirSync(path.join(stateDir(), 'voices'), { recursive: true });
  for (const [mood, c] of Object.entries(clips)) { const clip = randomBytes(8).toString('hex'); fs.copyFileSync(c.file, clipPath(clip)); v.clips[mood] = { clip, text: c.text }; }
  if (model) { fs.copyFileSync(model, `${modelPath(id)}.new`, fs.constants.COPYFILE_FICLONE); fs.renameSync(`${modelPath(id)}.new`, modelPath(id)); } else fs.rmSync(modelPath(id), { force: true });
  writeJSON(file(), old ? all.map((x) => (x === old ? v : x)) : [...all, v]);
  for (const c of Object.values(old?.clips ?? {})) fs.rmSync(clipPath(c.clip), { force: true });
  return { id, name: label };
}

// --- making it ------------------------------------------------------------------------
let task = null, child = null;
export const speechState = (id) => { if (!task || task.id !== id) throw new Error('That voice is no longer being made. Press Make the voice again.'); return task; };
/** Starts making the speech and returns at once; the page asks speechState() how far it is. */
export function startSpeech({ text, voice: id, style = STYLE } = {}) {
  if (!canSpeak()) throw new Error('The free voice is not installed on this computer');
  if (task && !task.done) throw new Error('Another voice is being made. Wait for it, or stop it.');
  const voice = allVoices().find((v) => v.id === id); if (!voice) throw new Error('Choose a voice');
  return begin(planSpeech(text, voice, { style }));
}
/** Reads the script without speaking it: what was understood in [brackets], and about how long it is. Throws when it cannot be spoken. */
export function checkSpeech({ text, voice: id, style = STYLE } = {}) {
  const voice = allVoices().find((v) => v.id === id); if (!voice) throw new Error('Choose a voice');
  const { parts, notes } = planSpeech(text, voice, { style });
  return { notes, seconds: Math.round(parts.reduce((n, p) => n + (p.gap ?? 0) + (p.text ? p.text.length / 15 / (p.speed ?? 1) : 0), 0)) };
}
/** A story: every line in the voice of the one who says it. The times of the lines come back with the sound. */
export function startStory(lines) {
  if (!canSpeak()) throw new Error('The free voices are not installed on this computer');
  if (task && !task.done) throw new Error('Another voice is being made. Wait for it, or stop it.');
  if (!lines.some((l) => /[\u0900-\u097f]/.test(l.text))) throw new Error('The free voices speak Nepali. Write what is said in Nepali letters, or use your own recording.');
  const all = allVoices(), parts = [], notes = new Set();
  lines.forEach((l, i) => {
    const voice = all.find((v) => v.id === l.voice) ?? all[0], p = planSpeech(l.text, voice, { any: true });
    p.notes.forEach((x) => notes.add(x)); p.parts.at(-1).gap = i < lines.length - 1 ? 0.42 : 0.3; parts.push(...p.parts.map((x) => ({ ...x, line: i, ...(l.pitch && l.pitch !== 1 && x.text && { pitch: l.pitch }) })));
  });
  return begin({ parts, notes: [...notes] });
}
function begin({ parts, notes }) {
  const t = task = { id: randomBytes(8).toString('hex'), done: false, part: 0, parts: parts.length, notes, about: Math.round(12 + parts.reduce((n, p) => n + (p.text ? 2.5 + (p.text.length / 13) * 0.8 : 0), 0)) };
  make(t, parts).then((r) => Object.assign(t, r, { done: true }), (e) => Object.assign(t, { done: true, error: t.stopped ? 'Stopped' : e.message }));
  return t;
}
/** The same, waiting until it is done. Used when many videos are made. */
export async function speakText({ text, voice, style }, onPart = () => {}) {
  while (task && !task.done) await sleep(1000);
  return (await finish(startSpeech({ text, voice, style }), onPart)).audio;
}
/** Speaks a story and tells when each line starts and ends. */
export async function speakStory(lines, onPart = () => {}) {
  while (task && !task.done) await sleep(1000);
  const t = await finish(startStory(lines), onPart);
  return { audio: t.audio, times: lines.map((_, i) => { const mine = t.times.filter((x) => x.line === i); return mine.length ? [mine[0].from, mine.at(-1).to] : null; }) };
}
async function finish(t, onPart) {
  while (!t.done) { onPart(t.part, t.parts); await sleep(500); }
  if (t.error) throw new Error(t.error);
  return t;
}
export function stopSpeech(id) { const t = speechState(id); if (!t.done) { t.stopped = true; child?.kill(); } }
process.on('exit', () => child?.kill());

export const voiceProgram = () => ({ root: root(), python: python() });
/** Speaks the parts into a sound file. `started` gets the running program, so that it can be stopped. */
export function say(parts, wav, { started = () => {}, onPart = () => {}, onChip = () => {}, seed = randomInt(1, 1_000_000) } = {}) {
  return new Promise((ok, no) => {
    let err = '', line = '';
    const c = spawn(python(), [at('speech/speak.py')], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...plainEnv(), ...voiceEnv() }, windowsHide: true }); let late; const wait = () => { clearTimeout(late); late = setTimeout(() => c.kill(), 1_200_000); }; wait(); started(c); // 20 minutes for one part: a computer without a graphics card is slow, but not stuck
    c.stdout.on('data', (d) => { wait(); line += d; for (let e; (e = line.indexOf('\n')) >= 0; line = line.slice(e + 1)) { const chip = /^on (.+)/.exec(line); if (chip) onChip(chip[1].trim()); const m = /^part (\d+)(?: ([\d.]+) ([\d.]+))?/.exec(line); if (m) onPart(Number(m[1]), m[2] && Number(m[2]), m[3] && Number(m[3])); } line = line.slice(-4000); });
    c.stderr.on('data', (d) => (err = (err + d).slice(-3000)));
    c.stdin.on('error', () => {});
    c.on('error', (e) => { clearTimeout(late); no(e); });
    c.on('close', (code) => { clearTimeout(late); if (code === 0) ok(); else no(new Error(`The voice could not be made: ${err.trim().split('\n').at(-1)?.slice(0, 200) || 'it stopped early'}`)); });
    c.stdin.end(JSON.stringify({ root: root(), seed, out: wav, parts: parts.map(({ line, ...p }) => p) }));
  });
}
async function make(t, parts) {
  const dir = at('.cache/uploads'), audio = randomBytes(12).toString('hex'), wav = path.join(dir, `${audio}.wav`), mp3 = path.join(dir, `${audio}.mp3`);
  fs.mkdirSync(dir, { recursive: true });
  try {
    t.times = [];
    await say(parts, wav, { started: (c) => (child = c), onPart: (n, from, to) => { t.part = n; const p = parts[n - 1]; if (from !== undefined && p?.text) t.times.push({ line: p.line ?? 0, from, to }); } }).finally(() => { child = null; });
    await run('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', 'volume=2dB,alimiter=limit=0.89:level=false', '-ar', '44100', '-ac', '1', '-b:a', '192k', mp3]);
    const seconds = await duration(mp3);
    if (!(seconds >= 1)) throw new Error('The voice came out empty. Try again.');
    if (seconds > 180) throw new Error(`The speech is ${Math.round(seconds)} seconds long. Videos can be up to 3 minutes, so shorten the script.`);
    return { audio, seconds };
  } catch (e) { fs.rmSync(mp3, { force: true }); throw e; } finally { fs.rmSync(wav, { force: true }); }
}
