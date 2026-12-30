// Trains the free voice on one person's own recordings, on this computer. They read short lines with feeling
// (reading-lines.js); the recordings are matched to the lines, and speech/train.py teaches the voice model from them.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { at, outputDir, stateDir } from './config.js';
import { readJSON, run, writeJSON } from './util.js';
import { findPauses } from './align.js';
import { canListen, far, read, sound } from './listen.js';
import { plainEnv } from './platform.js';
import { voiceEnv } from './graphics.js';
import { canSpeak, keepTrained, listVoices, planSpeech, say, voiceProgram } from './speech.js';
import { LINES } from './reading-lines.js';

const RATE = 24000, PART = 20;
export const ENOUGH = 300; // seconds of speech before training makes sense
const root = () => path.join(stateDir(), 'training'), file = () => path.join(root(), 'people.json');
const people = () => readJSON(file(), []);
const dirOf = (id) => { if (!/^[a-f0-9]{8}$/.test(id ?? '')) throw new Error('That voice is no longer there'); return path.join(root(), id); };
function person(id) { dirOf(id); const p = people().find((x) => x.id === id); if (!p) throw new Error('That voice is no longer there'); return p; }
function change(id, set) { writeJSON(file(), people().map((x) => (x.id === id ? { ...x, ...(typeof set === 'function' ? set(x) : set) } : x))); }
const lineId = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const clipFile = (id, line) => { if (!/^[a-f0-9]{16}$/.test(line ?? '')) throw new Error('That line is not there'); return path.join(dirOf(id), `${line}.wav`); };

// --- the lines ------------------------------------------------------------------------
const FIRST = LINES.map((p) => p.map((l) => ({ ...l, id: lineId(l.text) })));
/** After the first four parts: sentences from the owner's own scripts, so the voice practises the words it will need. */
export function fromScripts(texts, skip = new Set(FIRST.flat().map((l) => l.text))) {
  const out = [];
  for (const t of texts) {
    let held = '';
    for (const s of t.replace(/\[[^\]]*\]/g, ' ').split(/(?<=[।?!])\s*|\n+/).map((x) => x.replace(/["“”*_#]/g, '').replace(/\s+/g, ' ').trim())) {
      if (!s || !/[।?!]$/.test(s) || /[A-Za-z0-9०-९%@/:;()\p{Extended_Pictographic}]/u.test(s)) { held = ''; continue; }
      const line = held ? `${held} ${s}` : s; held = '';
      if (line.length < 50) { held = line; continue; }
      if (line.length > 125 || skip.has(line)) continue;
      skip.add(line); out.push({ mood: line.endsWith('?') ? 'curious' : line.endsWith('!') ? 'excited' : 'normal', text: line, id: lineId(line) });
    }
  }
  return out;
}
function scripts() {
  const dir = outputDir(), out = [];
  for (const id of (fs.existsSync(dir) ? fs.readdirSync(dir) : []).sort()) { const f = path.join(dir, id, 'own.txt'); if (/^r_[\w-]+$/.test(id) && fs.existsSync(f)) out.push(fs.readFileSync(f, 'utf8')); }
  return out;
}
/** Every part this person can read. Lines from scripts are written down the first time, so they stay the same when scripts change. */
function partsOf(p) {
  const more = p.more ?? [];
  return [...FIRST, ...Array.from({ length: Math.ceil(more.length / PART) }, (_, i) => more.slice(i * PART, (i + 1) * PART))];
}

export function addPerson({ name, allowed } = {}) {
  const label = String(name ?? '').replace(/[\p{Cc}<>]/gu, '').trim().slice(0, 30);
  if (!label) throw new Error('Write a name for the voice');
  if (allowed !== true) throw new Error('Tick the box: this is your own voice, or the person agreed, and it was not made by ElevenLabs or another voice service');
  if (people().some((x) => x.name.toLowerCase() === label.toLowerCase())) throw new Error(`${label} is already here`);
  const p = { id: randomBytes(4).toString('hex'), name: label, at: new Date().toISOString(), lines: {} };
  fs.mkdirSync(dirOf(p.id), { recursive: true }); writeJSON(file(), [...people(), p]);
  return trainingOf(p.id);
}
export function removePerson(id) { person(id); if (work?.id === id && !work.over) throw new Error('Stop the training first'); fs.rmSync(dirOf(id), { recursive: true, force: true }); writeJSON(file(), people().filter((x) => x.id !== id)); }
export function moreLines(id) {
  const p = person(id), known = new Set([...FIRST.flat(), ...(p.more ?? [])].map((l) => l.text)), list = fromScripts(scripts(), known).slice(0, 240 - (p.more?.length ?? 0));
  if (list.length < 5) throw new Error('Your scripts have no more lines to read. Lines with numbers or English letters are left out.');
  change(id, { more: [...(p.more ?? []), ...list] }); return trainingOf(id);
}

// --- recordings -----------------------------------------------------------------------
const DIGIT = ['शून्य', 'एक', 'दुई', 'तीन', 'चार', 'पाँच', 'छ', 'सात', 'आठ', 'नौ'];
const heardAs = (t) => sound(t.replace(/[0-9०-९]/g, (d) => DIGIT['०१२३४५६७८९'.includes(d) ? '०१२३४५६७८९'.indexOf(d) : +d]).replace(/[^\p{L}\p{M}]/gu, ''));
/** 0 is the same, 1 is nothing alike. Two different lines are never under 0.45; a line heard right is under 0.2. */
export const unlike = (said, line) => { const a = heardAs(said), b = heardAs(line); return b ? Math.min(1, far(a, b) / b.length) : 1; };
/** Words left out or added would teach the voice something wrong. */
const whole = (said, line) => { const n = heardAs(said).length / Math.max(1, heardAs(line).length); return n > 0.8 && n < 1.25; };
const GOOD = 0.3, LOOSE = 0.4;
/** Which pieces of a recording belong to which line. Lines are read in order, but some may be missing, read twice or read badly.
 * @param pieces [{ from, to, text }] @returns Map of line index → { from, to, off } */
export function matchLines(pieces, lines, limit = GOOD) {
  const n = lines.length, m = pieces.length, best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null)); best[0][0] = { cost: 0 };
  const put = (i, j, cost, prev, take) => { if (!best[i][j] || cost < best[i][j].cost) best[i][j] = { cost, prev, take }; };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const here = best[i][j]; if (!here) continue;
    if (j < m) put(i, j + 1, here.cost + 0.002, [i, j]);
    if (i >= n) continue;
    put(i + 1, j, here.cost + limit, [i, j]);
    let text = '';
    for (let k = 1; k <= 8 && j + k <= m && pieces[j + k - 1].to - pieces[j].from <= 22; k++) {
      text += ` ${pieces[j + k - 1].text}`; const off = unlike(text, lines[i].text);
      if (off < limit && whole(text, lines[i].text)) put(i + 1, j + k, here.cost + off, [i, j], { line: i, from: pieces[j].from, to: pieces[j + k - 1].to, off });
    }
  }
  const out = new Map(); for (let at = [n, m]; at; at = best[at[0]][at[1]].prev) { const { take } = best[at[0]][at[1]]; if (take) out.set(take.line, take); }
  return out;
}
/** Stretches of speech between real pauses. Very short ones join the next, because one word alone is misheard. */
export function stretches(seconds, silences, gap = 0.34) {
  const out = []; let from = 0;
  for (const [a, b] of [...silences.filter(([a, b]) => b - a >= gap || a <= 0.05 || b >= seconds - 0.05), [seconds, seconds]]) { if (a - from > 0.15) out.push({ from, to: a }); from = b; }
  for (let i = 0; i < out.length - 1; i++) if (out[i].to - out[i].from < 0.9 && out[i + 1].from - out[i].to < 0.8) { out.splice(i, 2, { from: out[i].from, to: out[i + 1].to }); i--; }
  return out;
}
const db = (x) => 20 * Math.log10(Math.max(1e-6, x));
/** How loud the speech is, how far the room's noise is below it, and whether it was too loud for the microphone. */
export function soundness(pcm) {
  const size = RATE / 50, levels = []; let top = 0;
  for (let i = 0; i + size <= pcm.length; i += size) { let sum = 0, peak = 0; for (let k = i; k < i + size; k++) { sum += pcm[k] * pcm[k]; peak = Math.max(peak, Math.abs(pcm[k])); } levels.push(Math.sqrt(sum / size)); if (peak > 32600) top++; }
  if (!levels.length) return { speech: 0, clear: 0, tooLoud: false };
  levels.sort((a, b) => a - b); const p = (q) => levels[Math.floor(q * (levels.length - 1))];
  return { speech: p(0.8) / 32768, clear: Math.round(db(p(0.8)) - db(Math.max(1, p(0.05)))), tooLoud: top > Math.max(3, levels.length * 0.01) };
}
function wav(pcm) {
  const b = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40);
  return Buffer.concat([h, b]);
}
/** Every clip gets the same loudness by one plain gain, so its own rises and falls stay. */
function levelled(pcm) {
  const { speech } = soundness(pcm); let peak = 1; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  const gain = Math.min(12, 0.11 / Math.max(1e-4, speech), 31000 / peak); return Int16Array.from(pcm, (x) => Math.round(x * gain));
}

/** Takes one recording of a whole part, or of a single line, and keeps the lines that were read well. */
export async function takeRecording(id, source, { part, line, sure = false } = {}, { listenTo = (f, cuts) => read(f, ['-l', 'ne'], cuts), able = canListen } = {}) {
  const p = person(id), parts = partsOf(p), one = line !== undefined && line !== null;
  if (work?.id === id && !work.over) throw new Error('Stop the training before you add recordings');
  const lines = one ? parts.flat().filter((l) => l.id === line) : parts[Number(part)] ?? [];
  if (!lines.length) throw new Error('That line is not there');
  if (!one && !able()) throw new Error('Matching a long recording needs the Whisper model. Record the lines one at a time instead.');
  const dir = dirOf(id), raw = path.join(dir, `.in-${randomBytes(6).toString('hex')}`), full = `${raw}.wav`, bytes = `${raw}.pcm`;
  try {
    try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vn', '-map', '0:a:0', '-t', '1200', '-ar', String(RATE), '-ac', '1', full, '-map', '0:a:0', '-t', '1200', '-ar', String(RATE), '-ac', '1', '-f', 's16le', bytes]); }
    catch { throw new Error('That file has no readable sound. Use M4A, MP3, WAV, or a video with sound.'); }
    const { seconds, silences } = await findPauses(full), buf = fs.readFileSync(bytes), pcm = new Int16Array(buf.buffer, buf.byteOffset, buf.length >> 1), pieces = stretches(seconds, silences);
    if (!pieces.length || seconds < 1) throw new Error('No voice was found in that recording');
    const quality = soundness(pcm), notes = []; let found;
    if (one) {
      const all = { from: pieces[0].from, to: pieces.at(-1).to, off: 0 };
      if (all.to - all.from < 1.5) throw new Error('That was too short. Read the whole line.');
      if (all.to - all.from > 25) throw new Error('That is too long for one line. To use a longer recording, upload it for the whole part.');
      if (able() && !sure) { const [h] = await listenTo(full, [[all.from, Math.min(seconds, all.to + 0.1)]]); if (unlike(h?.text ?? '', lines[0].text) > LOOSE || !whole(h?.text ?? '', lines[0].text)) throw Object.assign(new Error('That did not sound like the line. Read it again, or keep it if you said every word.'), { ask: 'keep' }); }
      found = new Map([[0, all]]);
    } else {
      const heard = await listenTo(full, pieces.map((x) => [Math.max(0, x.from - 0.08), Math.min(seconds, x.to + 0.12)]));
      found = matchLines(pieces.map((x, i) => ({ ...x, text: heard[i]?.text ?? '' })), lines);
      if (!found.size) throw new Error('None of the lines of this part were found in that recording. Is it the right part?');
    }
    const got = {};
    for (const [i, m] of [...found].sort((a, b) => a[0] - b[0])) {
      const before = pieces.filter((x) => x.to <= m.from + 0.01).at(-1)?.to ?? 0, next = pieces.find((x) => x.from >= m.to - 0.01)?.from ?? seconds;
      const from = Math.max(m.from - 0.12, (before + m.from) / 2, 0), to = Math.min(m.to + 0.2, (m.to + next) / 2 + 0.05, seconds), cut = levelled(pcm.subarray(Math.floor(from * RATE), Math.floor(to * RATE)));
      fs.writeFileSync(clipFile(id, lines[i].id), wav(cut)); got[lines[i].id] = { seconds: Math.round((cut.length / RATE) * 10) / 10, off: Math.round(m.off * 100) / 100, at: Date.now() };
    }
    change(id, (x) => ({ lines: { ...x.lines, ...got } }));
    if (quality.tooLoud) notes.push('It is too loud in places. Move a little away from the microphone.');
    if (quality.clear < 22) notes.push('There is noise behind your voice. The trained voice would copy it, so try a quieter room.');
    return { ...trainingOf(id), found: Object.keys(got), missed: lines.filter((l) => !got[l.id]).map((l) => l.id), notes };
  } finally { for (const f of [full, bytes]) fs.rmSync(f, { force: true }); }
}
export function dropLine(id, line) { person(id); fs.rmSync(clipFile(id, line), { force: true }); change(id, (x) => { const { [line]: _, ...lines } = x.lines; return { lines }; }); return trainingOf(id); }

// --- training -------------------------------------------------------------------------
let work = null;
const recorded = (p) => partsOf(p).flat().filter((l) => p.lines[l.id] && fs.existsSync(clipFile(p.id, l.id))).map((l) => ({ ...l, ...p.lines[l.id], file: clipFile(p.id, l.id) }));
/** A few lines are kept out of the training: they show whether the voice really got better or only learned its lines by heart. */
export function holdOut(list) { const n = Math.max(3, Math.min(12, Math.round(list.length / 12))), out = new Set([...list].filter((l) => l.mood !== 'whisper').sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, n).map((l) => l.id)); return list.map((l) => ({ ...l, held: out.has(l.id) })); }
/** For every feeling, the clip the voice copies: long enough to show it, and read most clearly. */
export function samplesOf(list) {
  const out = {}, score = (l) => l.off * 4 + Math.abs(Math.min(0, l.seconds - 6)) * 0.3 + Math.max(0, l.seconds - 10) * 0.5;
  for (const l of [...list].sort((a, b) => score(a) - score(b))) if (l.seconds >= 3 && l.seconds <= 12) out[l.mood] ??= { file: l.file, text: l.text };
  return out;
}
export function trainingOf(id) {
  const p = person(id), done = recorded(p), running = work?.id === id && !work.over;
  const t = p.training && { ...p.training, ...(p.training.state === 'running' && !running && { state: 'stopped' }), ...(running && work.now) };
  return { id, name: p.name, parts: partsOf(p).map((ls) => ls.map((l) => ({ id: l.id, mood: l.mood, text: l.text, ...(p.lines[l.id] && { seconds: p.lines[l.id].seconds, at: p.lines[l.id].at }) }))), first: FIRST.length, seconds: Math.round(done.reduce((n, l) => n + l.seconds, 0)), read: done.length, enough: ENOUGH, training: t ?? null, changed: Boolean(t?.state === 'done' && t.used !== usedKey(done)), voice: p.voice && listVoices().some((v) => v.id === p.voice.id) ? p.voice : null };
}
export const trainings = () => ({ can: canSpeak(), listens: canListen(), busy: work && !work.over ? work.id : null, people: people().map((p) => { const x = trainingOf(p.id); return { id: p.id, name: p.name, seconds: x.seconds, state: x.training?.state ?? null }; }) });
const usedKey = (list) => createHash('sha256').update(JSON.stringify(list.map((l) => [l.id, l.at]).sort())).digest('hex').slice(0, 16);

export function startTraining(id) {
  const p = person(id), list = recorded(p), seconds = list.reduce((n, l) => n + l.seconds, 0);
  if (!canSpeak()) throw new Error('The free voice is not installed on this computer');
  if (work && !work.over) throw new Error(work.id === id ? 'This voice is already being trained' : 'Another voice is being trained. Wait for it, or stop it.');
  if (seconds < ENOUGH) throw new Error(`Read more lines first: ${Math.floor(seconds / 60)} minutes of the ${ENOUGH / 60} needed are recorded`);
  if (!samplesOf(list).normal) throw new Error('Read at least one normal line that is 3 to 12 seconds long');
  const used = usedKey(list), on = p.training?.used === used && p.training.state !== 'done', dir = dirOf(id), w = work = { id, over: false, stopped: false, child: null, now: { state: 'running', stage: 'start', step: 0 } };
  if (!on) for (const f of ['resume.pt', 'model.pt', 'old.mp3', 'new.mp3']) fs.rmSync(path.join(dir, f), { force: true });
  change(id, { training: { state: 'running', used, seconds: Math.round(seconds), ...(on && p.training.taught && { taught: p.training.taught }) } });
  if (process.platform === 'darwin') { const a = spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }); a.on('error', () => {}); w.awake = a; }
  teach(w, dir, holdOut(list)).then((end) => { change(id, (x) => ({ training: { ...x.training, ...end } })); }, (e) => { console.error(`training: ${e.message}`); change(id, (x) => ({ training: { ...x.training, state: w.stopped ? 'stopped' : 'failed', ...(!w.stopped && { error: e.message }) } })); })
    .finally(() => { w.over = true; w.awake?.kill(); });
  return trainingOf(id);
}
/** Asks the trainer to save and stop. It goes on from the same place next time. */
export function stopTraining(id) { person(id); if (work?.id !== id || work.over) return trainingOf(id); work.stopped = true; if (work.now.stage === 'compare') work.child?.kill(); else work.child?.stdin.write('stop\n'); work.now = { ...work.now, stage: 'saving' }; return trainingOf(id); }

function trainer(w, dir, clips) {
  const { root: voice, python } = voiceProgram();
  return new Promise((ok, no) => {
    let err = '', line = '', last = null; const c = w.child = spawn(python, [at('speech/train.py')], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...plainEnv(), ...voiceEnv() }, windowsHide: true });
    c.stdout.on('data', (d) => { line += d; for (let e; (e = line.indexOf('\n')) >= 0; line = line.slice(e + 1)) { let m; try { m = JSON.parse(line.slice(0, e)); } catch { continue; } if (m.end) last = m; else if (!w.stopped) w.now = { ...w.now, stage: 'train', ...m }; } });
    c.stderr.on('data', (d) => (err = (err + d).slice(-3000))); c.stdin.on('error', () => {}); c.on('error', no);
    c.on('close', (code) => { w.child = null; if (last) ok(last); else no(new Error(/out of memory/i.test(err) ? 'The computer ran out of memory. Close other programs, then press Continue.' : `The training stopped: ${err.trim().split('\n').at(-1)?.slice(0, 200) || 'the program closed'}`)); });
    c.stdin.write(`${JSON.stringify({ root: voice, dir, clips: clips.map(({ file: f, text, held }) => ({ file: f, text, held })) })}\n`);
  });
}
/** New sentences, never read by the person, to hear the difference on. */
const HEAR = [['normal', 'आज हामी एउटा यस्तो विषयमा कुरा गर्छौँ, जुन तपाईंको दैनिक जीवनसँग सिधै जोडिएको छ।'], ['curious', 'तपाईंले कहिल्यै सोच्नुभएको छ, सबै काम सकेर पनि मन किन शान्त हुँदैन?'], ['excited', 'अब कुरा गरौँ सबैभन्दा राम्रो भागको! यो थाहा पाएपछि तपाईंको सोच्ने तरिका नै बदलिनेछ!']];
async function teach(w, dir, clips) {
  const before = person(w.id).training.taught, end = before ?? await trainer(w, dir, clips);
  if (end.end === 'stopped') return { state: 'stopped', step: end.step, steps: end.steps };
  if (!before) change(w.id, (x) => ({ training: { ...x.training, taught: { base: end.base, best: end.best } } })); // if the comparison fails, the training is not lost
  w.now = { state: 'running', stage: 'compare' };
  const samples = samplesOf(clips), held = clips.filter((l) => l.held).slice(0, 6), tests = [...HEAR, ...held.map((l) => [l.mood, l.text])], result = {}, mine = await moves(held.map((l) => [l.file, 0, null]));
  for (const [name, model] of [['old', null], ['new', path.join(dir, 'model.pt')]]) {
    if (name === 'new' && !fs.existsSync(model)) break;
    const out = path.join(dir, `${name}.wav`), times = [], parts = [], owner = [], voice = { trained: true, clips: samples, ...(model && { model }) };
    tests.forEach(([mood, text], i) => {
      const tag = !samples[mood] || mood === 'normal' ? '' : `[${mood === 'whisper' ? 'whispers' : mood}] `, mine = planSpeech(tag + text, voice, { style: 'plain' }).parts.filter((x) => x.text);
      mine.at(-1).gap = 0.6; parts.push(...mine); owner.push(...mine.map(() => i));
    });
    await say(parts, out, { seed: 7, started: (c) => (w.child = c), onPart: (n, from, to) => { if (from !== undefined) times.push({ of: owner[n - 1], from, to }); } });
    if (w.stopped) throw new Error('Stopped');
    const span = (i) => { const mine = times.filter((t) => t.of === i); return [mine[0].from, mine.at(-1).to]; }, spans = tests.map((_, i) => span(i));
    const heard = canListen() ? await read(out, ['-l', 'ne'], spans) : null, off = heard && heard.map((h, i) => unlike(h.text, tests[i][1]));
    result[name] = { ...(off && { clear: Math.round(100 * (1 - off.reduce((a, b) => a + b, 0) / off.length)) }), tone: apart(mine, await moves(spans.slice(HEAR.length).map(([a, b]) => [out, a, b]))) };
    await run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-t', String(spans[HEAR.length - 1][1] + 0.3), '-af', 'volume=2dB,alimiter=limit=0.89:level=false', '-ar', '44100', '-ac', '1', '-b:a', '192k', path.join(dir, `${name}.mp3`)]); fs.rmSync(out, { force: true });
  }
  fs.rmSync(path.join(dir, 'resume.pt'), { force: true });
  return { state: 'done', closer: end.base ? Math.round(100 * (1 - end.best / end.base)) : 0, better: fs.existsSync(path.join(dir, 'model.pt')), result, taught: undefined, finished: new Date().toISOString(), error: undefined };
}
/** How much the voice rises and falls in each piece, in semitones: what people hear as expression. */
async function moves(list) {
  const { python } = voiceProgram(), out = await run(python, [at('speech/moves.py')], { input: JSON.stringify(list), env: plainEnv(), timeout: 180_000 });
  return JSON.parse(out.stdout).moves;
}
/** How far the tone is from the person's own reading of the same lines, on average. */
export function apart(real, made) { const d = real.map((x, i) => (x === null || made[i] === null || made[i] === undefined ? null : Math.abs(x - made[i]))).filter((x) => x !== null); return d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 10) / 10 : null; }
export const trainingSound = (id, name) => path.join(dirOf(id), /^(?:old|new)\.mp3$/.test(name) ? name : path.basename(clipFile(id, String(name).replace(/\.wav$/, ''))));

/** Puts the voice with the others. `trained: false` keeps only the recordings of each feeling, without the training. */
export function useVoice(id, { trained = true } = {}) {
  const p = person(id), list = recorded(p), samples = samplesOf(list), model = path.join(dirOf(id), 'model.pt');
  if (!samples.normal) throw new Error('Read at least one normal line first');
  if (trained && !(p.training?.state === 'done' && fs.existsSync(model))) throw new Error('Train the voice first');
  const v = keepTrained({ from: id, name: p.name, clips: samples, model: trained ? model : null });
  change(id, { voice: { ...v, trained } }); return trainingOf(id);
}
