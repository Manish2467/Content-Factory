// Turns a script the owner wrote into scenes. Their words are never changed.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { at, channel } from './config.js';
import { duration, run, writeFile, writeJSON } from './util.js';
import { parseSubtitles } from './align.js';
import { jobFile } from './jobs.js';
import { ask, parseJSON } from './llm.js';
import { saveScript } from './write.js';
import { direct } from './director.js';
import { hiddenEnglish } from './meaning.js';
import { restyle, styleOf } from './animations.js';
import { detectLanguage, displayText } from './normalize.js';
import { schema, validateScript, OWN_MAX_SCENES as MAX } from './script.js';
import { businessOf, memory } from './learn.js';
import { hooksFor } from './hook.js';
import { withoutNotes } from './tones.js';

export const OWN_MAX_CHARS = 3000;
const LABEL = /^\s*(?:scene|दृश्य)\s*[0-9०-९]+\s*[:.)–-]\s*/i;
export const sentences = (t) => t.match(/[^।.?!]+(?:[।?!]+|\.(?=\s|$)|\.)*["”’)]*\s*/g)?.reduce((out, s) => {
  // "रु. 500" and "3.5" are not sentence ends
  if (out.length && (/(?:रु|रू|Rs|डा)\.\s*$/.test(out.at(-1)) || /\d\.$/.test(out.at(-1)) && /^\d/.test(s))) out[out.length - 1] += s; else out.push(s);
  return out;
}, []) ?? [t];

function pack(parts, size) {
  const out = [];
  for (const p of parts) if (out.length && (out.at(-1) + p).length <= size) out[out.length - 1] += p; else out.push(p);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** An empty line starts a new scene. One long block is divided between sentences. */
export function splitScenes(text) {
  const clean = String(text ?? '').replace(/\r\n?/g, '\n').trim();
  if (clean.length < 20) throw new Error('The script is too short. Paste at least a couple of sentences.');
  if (clean.length > OWN_MAX_CHARS) throw new Error(`The script is ${clean.length} characters. Keep it under ${OWN_MAX_CHARS} (about three minutes).`);
  let blocks = clean.split(/\n\s*\n/).map((b) => b.replace(LABEL, '').replace(/\s+/g, ' ').trim()).filter((b) => /[\p{L}\p{N}]/u.test(b));
  if (blocks.length === 1) blocks = pack(sentences(blocks[0]), 150);
  blocks = blocks.flatMap((b) => (b.length > 480 ? pack(sentences(b), 300) : [b]));
  if (blocks.length > MAX) for (let size = 160; blocks.length > MAX; size += 40) blocks = pack(blocks.map((b) => b + ' '), size);
  if (blocks.some((b) => b.length > 500)) throw new Error('One sentence is over 500 characters. Split it with a full stop or "।".');
  return blocks;
}

// Everyday words -> icons, used when no AI picks the visuals.
const ICONS = [
  [/phone|mobile|मोबाइल|फोन/i, 'device-mobile'], [/\bQR\b/i, 'qrcode'], [/wi-?fi|वाइफाइ/i, 'wifi'], [/internet|network|इन्टरनेट/i, 'world'],
  [/password|PIN|OTP|पासवर्ड/i, 'lock'], [/hack|scam|ठग|fraud/i, 'alert-triangle'], [/bank|बैंक/i, 'building-bank'], [/पैसा|रुपैयाँ|रु\.|pay|money/i, 'cash'],
  [/\bAI\b|robot|ChatGPT/i, 'robot'], [/computer|laptop|कम्प्युटर/i, 'device-laptop'], [/battery|charg|ब्याट्री/i, 'battery-charging'], [/photo|camera|फोटो/i, 'camera'],
  [/video|YouTube|भिडियो/i, 'video'], [/cloud|server/i, 'server'], [/map|GPS|नक्सा/i, 'map-pin'], [/app|एप/i, 'apps'], [/message|chat|सन्देश/i, 'message'],
  [/भाषा|शब्द|language|word/i, 'language'], [/किताब|book|पढ/i, 'book'], [/समय|घडी|time/i, 'clock'], [/नेपाल|Nepal/i, 'mountain'], [/follow|subscribe/i, 'user-plus'], [/comment/i, 'message-circle'], [/\?/, 'help-circle'],
];
export const iconFor = (text) => ICONS.find(([re]) => re.test(text))?.[1] ?? 'bulb';
export const cut = (t, max) => { if (t.length <= max) return t; const s = t.slice(0, max + 1); return (s.lastIndexOf(' ') > max / 2 ? s.slice(0, s.lastIndexOf(' ')) : s.slice(0, max)).replace(/[\s,।.:;-]+$/, ''); };
const firstLine = (t) => displayText(t).split(/[।?!,]|(?<!(?:^|\s)(?:रु|रू|Rs|डा|Dr|Mr))\.\s/)[0].trim();
const unquote = (t) => t.replace(/^[\s"“”‘]+|[\s"“”]+$/gu, '') || t;
// Short on-screen text. When cut, it must not end on a dangling small word or number.
const headline = (t) => { const full = unquote(firstLine(t) || t), c = cut(full, 32); return c === full ? c : tidyEnd(c); };
export const tidyEnd = (c) => c.replace(/(?:\s+(?:a|an|the|on|of|to|in|at|by|and|or|that|this|for|with|is|are|it|so|र|को|मा|ले|\d+))+$/i, '');

export const titleFor = (title, scenes) => cut(String(title ?? '').trim() || unquote(displayText(scenes[0])), 100);

function plainScript(title, scenes) {
  const line = cut(displayText(scenes[0]), 300);
  const [best] = hooksFor({ texts: scenes.map(displayText), title, lang: detectLanguage(scenes.join(' ')) }), hook = best ? { ...best, hook: true } : {};
  const tags = channel().hashtags.filter((h) => /^#[^\s#]+$/.test(h));
  return {
    source: 'own', language: detectLanguage(scenes.join(' ')), question: title, take: '', title,
    scenes: scenes.map((narration) => ({ beat: 'own', narration, on_screen: headline(narration), visual: { type: 'icons', names: [iconFor(narration)] } })),
    cover: { title: tidyEnd(cut(title, 40)), subtitle: '', icon: iconFor(title), ...hook },
    captions: { youtube: line, tiktok: line, facebook: line, instagram: line },
    hashtags: tags.length ? tags : ['#Nepal'], facts: [],
  };
}

// The model sees the narration but cannot return one, so it has no way to alter it.
async function dress(job, base) {
  const { visual, on_screen, shots } = schema.properties.scenes.items.properties;
  const p = schema.properties;
  const shape = { type: 'object', required: ['scenes', 'cover', 'captions', 'hashtags'], properties: { scenes: { type: 'array', items: { type: 'object', required: ['on_screen', 'visual'], properties: { on_screen, visual, shots } } }, cover: p.cover, captions: p.captions, hashtags: p.hashtags } };
  const system = `The owner of ${channel().name}, a ${channel().language} channel, wrote a finished video script. Do not change, translate or comment on it. For every scene choose on_screen text (short, two to five words) and what is on screen. The picture must show exactly what is being said at that moment, and change when the subject changes, about every 2 to 4 seconds. Give each scene 1 to 5 shots: "on" is the exact words copied from the narration where the shot starts (leave it out for the first), "label" is one to three words in the language of the script. Visuals: photo (a concrete English search of 2 to 4 words for things a camera can see, no brand names or people's names), photos (2 to 4 at once, for a spoken list), diagram (stack, flow, steps, counter, bars, line, range, levels) or icons (Tabler names). Use a graph whenever the narration gives numbers, and only with numbers it gives. Set visual to the same value as the first shot's visual. Do not use stock, file or screen. Also write the cover, one caption per platform in the language of the script, and hashtags. Add no facts that are not in the script. Return only JSON matching this schema, with exactly ${base.scenes.length} scenes in order:\n${JSON.stringify(shape)}`;
  let feedback = '';
  for (let i = 0; i < 2; i++) {
    const { text } = await ask('write', { system, user: `<script>\n${JSON.stringify(base.scenes.map((s) => s.narration))}\n</script>${feedback}`, json: true }, job.id);
    let bad;
    try {
      const r = parseJSON(text);
      const s = { ...base, cover: r.cover, captions: r.captions, hashtags: r.hashtags, scenes: base.scenes.map((x, k) => ({ ...x, on_screen: r.scenes[k].on_screen, visual: r.scenes[k].visual, ...(r.scenes[k].shots?.length && { shots: r.scenes[k].shots }) })) };
      bad = r.scenes.length === base.scenes.length ? validateScript(s) : [`return exactly ${base.scenes.length} scenes`];
      if (!bad.length) return s;
    } catch (e) { bad = [e.message]; }
    feedback = `\n\nYour last answer was rejected: ${bad.join('; ')}. Return the full corrected JSON.`;
  }
  throw new Error('the AI answer was not usable');
}

export async function makeOwnScript(job) {
  const scenes = splitScenes(fs.readFileSync(jobFile(job.id, 'own.txt'), 'utf8'));
  let script = plainScript(job.question, scenes);
  const problems = ['Your own script: facts were not researched or checked'];
  let dressed = false;
  if (job.dress) {
    try { script = await dress(job, script); dressed = true; }
    catch (e) { problems.push(`AI could not choose the visuals (${e.message}), so they were matched from your words`); }
  }
  script = dressed ? restyle(script, styleOf(job.style)) : await direct(script, { style: styleOf(job.style), means: memory(businessOf(job)).means, english: await hiddenEnglish(job) });
  const bad = validateScript(script);
  if (bad.length) throw new Error(bad.join('; '));
  saveScript(job.id, script, { skipped: 'you wrote this script yourself', problems });
}

/** Reads what was pasted: a plain script, or subtitles whose times are kept for the recording. */
/** Text pasted from a chat or notes app can carry marks for bold and headings. They are not words,
 * and neither are notes for the voice such as [Warm, curious tone] or [Short pause]. */
const plain = (t) => withoutNotes(t).replace(/\*\*|__|`/g, '').replace(/^[ \t]*(?:#{1,6}|[*•])[ \t]+/gm, '').replace(/\n{3,}/g, '\n\n').trim();
export function readOwn(text) {
  const cues = parseSubtitles(text);
  return { cues, text: plain(cues ? cues.map((c) => c.text).join(' ') : String(text ?? '')) };
}
export function saveOwn(id, { text, cues }, audio) {
  writeFile(jobFile(id, 'own.txt'), text);
  if (cues) writeJSON(jobFile(id, 'cues.json'), cues);
  if (audio) fs.copyFileSync(uploadFile(audio), jobFile(id, 'own-audio.mp3'));
}

/** Checks and converts a picture the owner chose for a reel. Returns its name for the own_picture action. */
export async function receiveImage(id, source) {
  const image = randomBytes(8).toString('hex'), out = jobFile(id, 'broll', `own${image}.jpg`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vf', "scale='min(iw,2000)':'min(ih,2000)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuvj420p", '-frames:v', '1', '-update', '1', '-q:v', '3', out]); }
  catch { fs.rmSync(out, { force: true }); throw new Error('That file is not a picture this app can read. Use JPG, PNG or WebP.'); }
  return { image };
}

const uploads = () => at('.cache/uploads');
export function uploadFile(token) {
  const file = path.join(uploads(), `${token}.mp3`);
  if (!/^[a-f0-9]{24}$/.test(token) || !fs.existsSync(file)) throw new Error('Upload the recording again');
  return file;
}
/** A short new recording for one part of a video. The quiet before and after the words is removed. */
export async function receiveClip(source) {
  fs.mkdirSync(uploads(), { recursive: true });
  const token = randomBytes(12).toString('hex'), out = path.join(uploads(), `${token}.mp3`), quiet = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06';
  try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vn', '-map', '0:a:0', '-t', '100', '-af', `${quiet},areverse,${quiet},areverse`, '-ar', '44100', '-ac', '1', '-b:a', '192k', out]); }
  catch { fs.rmSync(out, { force: true }); throw new Error('That file has no readable sound. Use MP3, M4A, WAV, or a video with sound.'); }
  const seconds = await duration(out).catch(() => 0);
  if (!(seconds >= 0.4 && seconds <= 90)) { fs.rmSync(out, { force: true }); throw new Error('The new recording must hold between half a second and 90 seconds of speech'); }
  return { audio: token, seconds };
}
export const clipFile = (token) => uploadFile(String(token ?? ''));
/** Checks and converts a recording (any audio or video file). Returns a token to start a reel with. */
export async function receiveAudio(source) {
  fs.mkdirSync(uploads(), { recursive: true });
  for (const f of fs.readdirSync(uploads())) if (Date.now() - fs.statSync(path.join(uploads(), f)).mtimeMs > 864e5) fs.rmSync(path.join(uploads(), f));
  const token = randomBytes(12).toString('hex'), out = path.join(uploads(), `${token}.mp3`);
  try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vn', '-map', '0:a:0', '-t', '200', '-ar', '44100', '-ac', '1', '-b:a', '192k', out]); }
  catch { fs.rmSync(out, { force: true }); throw new Error('That file has no readable sound. Use MP3, M4A, WAV, or a video with sound.'); }
  const seconds = await duration(out);
  if (!(seconds >= 3 && seconds <= 180)) { fs.rmSync(out); throw new Error('The recording must be between 3 seconds and 3 minutes long'); }
  return { audio: token, seconds };
}
