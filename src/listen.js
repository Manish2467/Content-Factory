// Writes down what a recording says, on this computer. Nothing is uploaded and it costs nothing.
// Nepali comes out with rough spelling, so known words are put right afterwards. The owner still checks the result.
import fs from 'node:fs';
import path from 'node:path';
import { at, env, outputDir } from './config.js';
import { readJSON, run } from './util.js';
import { findProgram } from './platform.js';
import { findPauses } from './align.js';
import { uploadFile } from './own.js';
import { CONCEPTS } from './lexicon.js';
import { listProfiles } from './profiles.js';
import { COMMON } from './nepali-words.js';

export const modelFile = () => env('WHISPER_MODEL', at('.cache/whisper/ggml-large-v3-q5_0.bin'));
const program = () => { const own = env('WHISPER_BIN'); return own && fs.existsSync(own) ? own : findProgram('whisper-cli'); };
export const canListen = () => Boolean(fs.existsSync(modelFile()) && program());

/** Pieces that start and end in silence: long ones make the model skip or repeat sentences. */
export function pieces(seconds, pauses, want = 11, max = 24) {
  const mids = pauses.map(([a, b]) => ({ at: (a + b) / 2, len: b - a })).filter((p) => p.at > 0.5 && p.at < seconds - 0.5), out = [];
  let from = 0;
  while (seconds - from > want * 1.35) {
    const near = mids.filter((p) => p.at > from + want * 0.45 && p.at < from + max).sort((a, b) => (Math.abs(a.at - from - want) - a.len * 8) - (Math.abs(b.at - from - want) - b.len * 8))[0];
    const to = near?.at ?? Math.min(from + max, seconds);
    out.push([from, to]); from = to;
  }
  if (seconds - from > 0.05) out.push([from, seconds]);
  return out;
}

// --- spelling -----------------------------------------------------------------------
const SOUND = { क: 'k', ख: 'k', ग: 'g', घ: 'g', ङ: 'n', च: 'c', छ: 'c', ज: 'j', झ: 'j', ञ: 'n', ट: 't', ठ: 't', ड: 'd', ढ: 'd', ण: 'n', त: 't', थ: 't', द: 'd', ध: 'd', न: 'n', प: 'p', फ: 'p', ब: 'b', भ: 'b', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'b', श: 's', ष: 's', स: 's', ह: 'h',
  अ: 'a', आ: 'a', 'ा': 'a', इ: 'i', ई: 'i', 'ि': 'i', 'ी': 'i', उ: 'u', ऊ: 'u', 'ु': 'u', 'ू': 'u', ए: 'e', ऐ: 'e', 'े': 'e', 'ै': 'e', ओ: 'o', औ: 'o', 'ो': 'o', 'ौ': 'o', ऑ: 'o', 'ॉ': 'o', 'ृ': 'r', ऋ: 'r' };
/** How a word sounds, the same for both scripts. */
export const sound = (w) => (/[\u0900-\u097f]/.test(w)
  ? [...w.normalize('NFD').replace(/़/g, '')].map((c) => SOUND[c] ?? '').join('')
  : w.toLowerCase().replace(/[^a-z]/g, '').replace(/sh|ch(?=s)/g, 's').replace(/ph/g, 'p').replace(/([kgcjtdpb])h/g, '$1').replace(/[vw]/g, 'b').replace(/f/g, 'p').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks')).replace(/(.)\1+/g, '$1');
const VOWEL = /[aeiou]/, WEAK = /[aeiouhyn]/;
const swap = (a, b) => (a === b ? 0 : VOWEL.test(a) && VOWEL.test(b) ? 0.45 : /[yie]/.test(a) && /[yie]/.test(b) ? 0.3 : 1.1);
const drop = (a) => (WEAK.test(a) ? 0.5 : 1);
export function far(a, b, limit = Infinity) {
  let row = [0]; for (const [j, c] of [...b].entries()) row.push(row[j] + drop(c));
  for (const x of a) {
    const next = [row[0] + drop(x)]; let low = next[0];
    for (let j = 1; j <= b.length; j++) { next.push(Math.min(row[j - 1] + swap(x, b[j - 1]), row[j] + drop(x), next[j - 1] + drop(b[j - 1]))); low = Math.min(low, next[j]); }
    if (low > limit) return Infinity;
    row = next;
  }
  return row.at(-1);
}
const strip = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');

/** Every word the app knows how to spell: common ones, those it has pictures for, and the owner's own scripts. */
export function knownWords(skip = () => false) {
  const words = new Map(), add = (w, n) => { w = strip(w).normalize('NFC'); if (/^[\p{L}\p{M}'-]{2,}$/u.test(w)) words.set(w, (words.get(w) ?? 0) + n); };
  COMMON.forEach((w) => add(w, 2));
  for (const c of Object.values(CONCEPTS ?? {})) if (/[\u0900-\u097f]/.test(c?.ne ?? '')) c.ne.split(' ').forEach((w) => add(w, 1));
  for (const p of listProfiles()) p.name.split(/[\s@_.]+/).forEach((w) => add(w, 3));
  const pairs = new Map(), dir = outputDir();
  for (const id of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const file = path.join(dir, id, 'own.txt');
    if (skip(id) || !fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split(/[\n।.?!,]+/)) {
      const ws = line.split(/\s+/).map(strip).filter(Boolean); ws.forEach((w) => add(w, 3));
      ws.slice(1).forEach((w, i) => { if (/[\u0900-\u097f]/.test(ws[i] + w)) pairs.set(`${ws[i]} ${w}`, 1); });
    }
  }
  const byStart = new Map(), exact = new Set([...words.keys()]);
  for (const [text, n] of [...words, ...pairs]) { const s = sound(text); if (s.length < 2) continue; const k = s.length; if (!byStart.has(k)) byStart.set(k, []); byStart.get(k).push({ text, s, n, two: text.includes(' '), latin: /[a-z]/i.test(text) }); }
  return { exact, byLength: byStart };
}

// Ways the model writes very common Nepali words, and endings that belong to the word before them.
const SAME = { रा: 'र', योटा: 'एउटा', योटै: 'एउटै', सक्स: 'सक्छ', सक्सा: 'सक्छ', सक्छा: 'सक्छ', हुन्छा: 'हुन्छ', छा: 'छ', हैं: 'है', क्ये: 'के', की: 'कि', ता: 'त', नी: 'नि', तेसेले: 'त्यसैले', तेसैले: 'त्यसैले', कैसेले: 'त्यसैले', किसैले: 'त्यसैले', तेस: 'त्यस', तेसपछि: 'त्यसपछि', यी: 'यी' };
const D = '[\\u0900-\\u0963]', gap = (re) => new RegExp(`(?<=${D})(?<!(?:^|\\s)(?:यो|त्यो|र|कि|के|नि|त|पनि|अनि)) ${re}(?!${D})`, 'gu');
const ENDS = gap('(को|का|मा|ले|लाई|बाट|सम्म|बारे|बारेमा|हरू|हरु|हरूको|हरूले|हरूलाई|सँगै)');
function tidy(t) {
  return t.replace(ENDS, '$1').replace(/हरु/g, 'हरू')
    .replace(/नु (होस्?|हुन्छ|हुन्न|भयो|भएन|भएको|पर्छ|अघि|हुनेछ)(?![\u0900-\u0963])/gu, (_, x) => `नु${x === 'होस' ? 'होस्' : x}`)
    .replace(/(?<=[\u0900-\u0963])(?:ने|नु) (?=(?:सक्छ|सक्छन्|सक्नु|सकिन्छ|सक्दैन|लाग्छ|लाग्यो|थाल्|मद्दत|दिनुहोस्))/gu, 'न ');
}

/** Puts known spellings in place of words that sound almost the same. Words may have been split or joined. */
export function respell(text, known = knownWords()) {
  const tokens = text.split(/\s+/).filter(Boolean).map((t) => { const w = strip(t).normalize('NFC'); return Object.hasOwn(SAME, w) ? t.normalize('NFC').replace(w, SAME[w]) : t; }), best = [{ cost: 0, out: [] }], memo = new Map();
  const find = (s, joined) => {
    const key = `${joined}${s}`; if (memo.has(key)) return memo.get(key);
    // Short words sound like many others, so they must match closely.
    const limit = s.length <= 2 ? 0 : s.length <= 4 ? 0.5 : s.length * 0.2 + 0.1;
    let hit = null;
    for (let k = s.length - 2; k <= s.length + 2; k++) for (const w of known.byLength.get(k) ?? []) {
      if (w.two && s.length < 6) continue;
      if (w.latin && s.length < 5) continue; // a short English word would match by chance
      const d = far(s, w.s, limit); if (d > (w.latin ? limit / 2 : limit)) continue;
      const cost = d + (w.two ? 0.25 : 0) - Math.min(w.n, 6) * 0.01;
      if (!hit || cost < hit.cost) hit = { cost, text: w.text };
    }
    memo.set(key, hit); return hit;
  };
  for (let i = 0; i < tokens.length; i++) {
    const at = best[i]; if (!at) continue;
    const put = (n, cost, word) => { const c = at.cost + cost; if (!best[i + n] || c < best[i + n].cost) best[i + n] = { cost: c, out: [...at.out, word] }; };
    const one = strip(tokens[i]).normalize('NFC');
    put(1, known.exact.has(one) || !/[\u0900-\u097f]/.test(one) ? 0 : 0.12 * sound(one).length + 0.75, tokens[i]);
    for (let n = 1; n <= 4 && i + n <= tokens.length; n++) {
      const group = tokens.slice(i, i + n);
      if (group.some((t) => !/[\u0900-\u097f]/.test(t)) || group.slice(0, -1).some((t) => /[।?!,.]$/.test(t))) break;
      const hit = find(sound(group.map(strip).join('')), n);
      if (hit) put(n, hit.cost + (n - 1) * 0.12, `${/^[“"(]/.exec(group[0])?.[0] ?? ''}${hit.text}${/[।?!,."”)]+$/.exec(group.at(-1))?.[0] ?? ''}`);
    }
  }
  return tidy(best.at(-1).out.join(' '));
}

/** Words the app has never seen: the likeliest mistakes. */
export function doubtful(text, known) {
  const base = (w) => w.replace(/(?:को|का|मा|ले|लाई|बाट|सम्म|बारे|हरू|सँगै)$/u, '');
  return [...new Set(text.split(/\s+/).map(strip).filter((w) => /[\u0900-\u097f]/.test(w) && w.length > 1 && !known.exact.has(w) && !known.exact.has(base(w))))].slice(0, 40);
}

/** The model sometimes says the last sentence twice, or invents a line in silence. */
const once = (list) => list.map((s) => s.trim()).filter((s, i, a) => s && /[\p{L}\p{N}]/u.test(s) && s !== a[i - 1]);

/** @returns {{text}} what is said, with an empty line between parts */
export async function listen(token, { language = 'ne', known } = {}) {
  if (!canListen()) throw new Error('Speech recognition is not installed on this computer. Paste the words instead.');
  return hear(uploadFile(String(token ?? '')), { language: language === 'en' ? 'en' : 'ne', known });
}
/** Listens to a recording in short pieces, or in the given ones ([from, to] in seconds). @returns [{ from, to, text }] in seconds */
export async function read(file, options, parts) {
  fs.mkdirSync(at('.cache/uploads'), { recursive: true }); const dir = fs.mkdtempSync(at('.cache/uploads/listen-'));
  try {
    if (!parts) { const { seconds, silences } = await findPauses(file); parts = pieces(seconds, silences); }
    const files = parts.map((_, i) => path.join(dir, `${i}.wav`));
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-filter_complex', `[0:a]aresample=16000,asplit=${parts.length}${parts.map((_, i) => `[s${i}]`).join('')};${parts.map(([a, b], i) => `[s${i}]atrim=${a}:${b},asetpts=PTS-STARTPTS[o${i}]`).join(';')}`, ...files.flatMap((f, i) => ['-map', `[o${i}]`, '-ac', '1', f])]);
    await run(program(), ['-m', modelFile(), ...options, '-np', '-nt', '-oj', ...files], { timeout: 900_000 });
    return files.map((f, i) => ({ from: parts[i][0], to: parts[i][1], text: once((readJSON(`${f}.json`, null) ?? readJSON(f.replace(/\.wav$/, '.json'))).transcription.map((x) => x.text)).join(' ') }));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
/** What a Nepali recording means, in rough English. It is never shown: it only helps to choose pictures (see meaning.js). */
export const inEnglish = (file) => read(file, ['-l', 'ne', '-tr']);
export async function hear(file, { language = 'ne', known } = {}) {
  const lines = once((await read(file, ['-l', language])).map((x) => x.text));
  if (!lines.length) throw new Error('No speech was found in that recording');
  const text = lines.join('\n\n').replace(/\ufffd/g, '');
  if (language !== 'ne') return { text, rough: text, doubt: [] };
  known ??= knownWords();
  const fixed = text.split('\n\n').map((l) => respell(l, known)).join('\n\n');
  return { text: fixed, rough: text, doubt: doubtful(fixed, known) };
}
