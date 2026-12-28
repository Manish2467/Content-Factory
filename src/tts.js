// Voice, plus the time of every spoken character.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { env, need } from './config.js';
import { http, run, duration, readJSON, writeFile, writeJSON } from './util.js';
import { jobFile, has } from './jobs.js';
import { detectLanguage, loadTerms, speak } from './normalize.js';
import { alignToPauses, alignToSubtitles, findPauses } from './align.js';
import { fromWords, matchVoice, speakWithTimes, VOICES } from './voicematch.js';
import { assertBudget, record, voiceCost } from './usage.js';

const GAP = '\n\n';
const TIMING = 5; // raised when timing improves, so free voices and recordings are timed again (a paid voice never is)

const languageOf = (script) => script.language ?? detectLanguage(script.scenes.map((s) => s.narration).join(' '));
export function voiceText(script, { plain = false } = {}) {
  const lang = plain ? 'raw' : languageOf(script);
  let text = '';
  const scenes = script.scenes.map((s) => {
    const { display, spoken, pieces } = speak(s.narration, loadTerms(), lang);
    if (text) text += GAP;
    const start = text.length;
    text += spoken;
    return { display, pieces, start, end: text.length };
  });
  return { text, scenes };
}

/** ElevenLabs returns times per character; line them up with our own string. */
export function charTimes(text, a) {
  const out = new Array(text.length);
  let pos = 0;
  a.characters.forEach((ch, i) => {
    const t = [a.character_start_times_seconds[i], a.character_end_times_seconds[i]];
    let at = text.startsWith(ch, pos) ? pos : text.indexOf(ch, pos);
    if (at < 0 || at - pos > 12) return; // a character the service added
    for (let k = pos; k < at; k++) out[k] = [t[0], t[0]];
    for (let k = at; k < at + ch.length; k++) out[k] = t;
    pos = at + ch.length;
  });
  if (pos < text.length * 0.95) throw new Error('The voice timings do not match the script text');
  const end = a.character_end_times_seconds.at(-1);
  for (let k = pos; k < text.length; k++) out[k] = [end, end];
  return out;
}

const spread = (n, from, to) => Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]);

async function elevenlabs(job, text, language) {
  const voice = need('ELEVENLABS_VOICE_ID', 'the voice');
  const key = need('ELEVENLABS_API_KEY', 'the voice');
  const model = env('ELEVENLABS_MODEL_ID', 'eleven_v4');
  const usd = voiceCost(text.length);
  assertBudget(usd, 'the voice');
  const res = await http(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST', label: 'ElevenLabs', timeout: 300_000, retries: 1,
    headers: { 'content-type': 'application/json', 'xi-api-key': key },
    body: JSON.stringify({ text, model_id: model, language_code: language }),
  });
  const r = await res.json();
  record(job.id, 'voice', usd, `${text.length} characters, ${model}`);
  if (!r.audio_base64 || !r.alignment) throw new Error('ElevenLabs returned no audio or no timings');
  writeFile(jobFile(job.id, 'voice.mp3'), Buffer.from(r.audio_base64, 'base64'));
  // Keep the raw answer: it was paid for.
  writeJSON(jobFile(job.id, 'voice.alignment.json'), r.alignment);
  return { chars: charTimes(text, r.alignment), kind: 'elevenlabs' };
}

/** The Mac voice with the exact time of every word. Null when this computer cannot report them. */
async function timedStandIn(job, { text }, language) {
  const caf = jobFile(job.id, '.voice.caf');
  try {
    const marks = await speakWithTimes(text, VOICES[language] ?? VOICES.en, caf);
    if (!marks) return null;
    const { seconds, silences } = await findPauses(caf);
    const words = marks.map(([i, n, from], k) => { const next = marks[k + 1]?.[2] ?? seconds; return { i, n, from, to: silences.find(([a]) => a > from + 0.05 && a < next)?.[0] ?? next }; });
    await run('ffmpeg', ['-v', 'error', '-y', '-i', caf, '-ar', '44100', '-ac', '1', '-b:a', '160k', jobFile(job.id, 'voice.mp3')]);
    return { chars: fromWords(text, words, seconds), kind: 'mac', timing: 'exact' };
  } finally { fs.rmSync(caf, { force: true }); }
}
// Free stand-in: the Mac's Hindi voice reads Devanagari, or silence. Without exact times, these are estimates.
async function standIn(job, { text, scenes }, silent, language) {
  const timed = silent ? null : await timedStandIn(job, { text }, language);
  if (timed) return timed;
  const dir = jobFile(job.id, '.voice');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const name = language === 'en' ? 'Samantha' : 'Lekha';
  const spoken = !silent && process.platform === 'darwin' && (await run('say', ['-v', '?'])).stdout.includes(name);
  const files = [], chars = new Array(text.length);
  let t = 0;
  for (const [i, s] of scenes.entries()) {
    const wav = path.join(dir, `${i}.wav`);
    const line = text.slice(s.start, s.end);
    if (spoken) {
      const aiff = path.join(dir, `${i}.aiff`);
      await run('say', ['-v', name, '-r', '185', '-o', aiff], { input: line });
      await run('ffmpeg', ['-v', 'error', '-y', '-i', aiff, '-af', 'apad=pad_dur=0.25', '-ar', '44100', '-ac', '1', wav]);
    } else {
      await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(line.length / 13), wav]);
    }
    const len = await duration(wav);
    if (!(len > 0.3)) throw new Error('The stand-in voice produced no audio');
    spread(s.end - s.start, t, t + len - (spoken ? 0.25 : 0)).forEach((v, k) => (chars[s.start + k] = v));
    t += len;
    for (let k = s.end; k < (scenes[i + 1]?.start ?? text.length); k++) chars[k] = [t, t];
    files.push(`file '${i}.wav'`);
  }
  writeFile(path.join(dir, 'list.txt'), files.join('\n'));
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', path.join(dir, 'list.txt'), '-b:a', '160k', jobFile(job.id, 'voice.mp3')]);
  fs.rmSync(dir, { recursive: true, force: true });
  return { chars, kind: spoken ? 'mac' : 'silent' };
}

/** Character times that keep to the known start and end of every line. */
export function lineTimes({ text, scenes }, cues, heard) {
  const out = new Array(text.length);
  scenes.forEach((s, i) => {
    const { from, to } = cues[i], mine = heard?.slice(s.start, s.end), a = mine?.[0]?.[0], b = mine?.at(-1)?.[1], fits = mine && b > a && Math.abs(a - from) < 0.6 && Math.abs(b - to) < 0.6;
    const list = fits ? mine.map((t) => t.map((x) => Math.max(from, Math.min(to, from + ((x - a) * (to - from)) / (b - a))))) : spread(s.end - s.start, from, to);
    list.forEach((v, k) => (out[s.start + k] = v)); for (let k = s.end; k < (scenes[i + 1]?.start ?? text.length); k++) out[k] = [to, to];
  });
  return out;
}

// The owner's recording. Words are timed from pasted subtitles, by matching the voice to the same text read
// aloud, or, where that is not possible, from the pauses.
async function recording(job, script) {
  const file = jobFile(job.id, 'own-audio.mp3');
  const { seconds, silences } = await findPauses(file);
  const cues = readJSON(jobFile(job.id, 'cues.json'), null);
  let vt = voiceText(script, { plain: true });
  let chars = cues && alignToSubtitles(vt.text, cues);
  let timing = chars ? 'subtitles' : 'pauses';
  if (chars && cues.at(-1).to > seconds + 1) throw new Error(`The subtitles run to ${cues.at(-1).to.toFixed(0)} s but the recording is ${seconds.toFixed(0)} s long`);
  let extra = [];
  if (chars && cues.every((c) => c.line) && cues.length === script.scenes.length) {
    // A story: when each line starts and ends is known exactly. The words inside a line are found by listening.
    vt = voiceText(script); const match = await matchVoice(vt.text, languageOf(script), file, jobFile(job.id), seconds).catch(() => null);
    chars = lineTimes(vt, cues, match?.how ? match.chars : null); timing = 'exact';
  }
  if (!chars) {
    vt = voiceText(script);
    const match = await matchVoice(vt.text, languageOf(script), file, jobFile(job.id), seconds).catch(() => null);
    if (match?.how) { chars = match.chars; timing = match.how; extra = match.extra; } else { chars = alignToPauses(vt.text, seconds, silences); if (match) timing = 'unsure'; }
  }
  fs.copyFileSync(file, jobFile(job.id, 'voice.mp3'));
  return { ...vt, chars, kind: 'own', timing, ...(extra.length && { extra }), rate: vt.text.length / seconds };
}

/** @param mode 'real' | 'mac' | 'silent' | 'own' */
export async function makeVoice(job, script, { mode = 'real', force = false } = {}) {
  const language = languageOf(script);
  const vt = voiceText(script);
  const key = createHash('sha256').update(JSON.stringify([vt.text, language, mode, ...(mode === 'real' ? [] : [TIMING]), mode === 'real' && [env('ELEVENLABS_VOICE_ID'), env('ELEVENLABS_MODEL_ID')]])).digest('hex');
  const old = readJSON(jobFile(job.id, 'voice.json'), null);
  if (!force && old?.key === key && has(job.id, 'voice.mp3')) return old; // already made, do not pay twice
  const made = mode === 'own' ? await recording(job, script) : mode === 'real' ? await elevenlabs(job, vt.text, language) : await standIn(job, vt, mode === 'silent', language);
  const voice = { key, duration: await duration(jobFile(job.id, 'voice.mp3')), ...vt, ...made };
  writeJSON(jobFile(job.id, 'voice.json'), voice);
  return voice;
}

export async function voiceCredits() {
  const res = await http('https://api.elevenlabs.io/v1/user/subscription', { label: 'ElevenLabs', headers: { 'xi-api-key': need('ELEVENLABS_API_KEY', 'the voice') } });
  const r = await res.json();
  return { used: r.character_count, limit: r.character_limit };
}
