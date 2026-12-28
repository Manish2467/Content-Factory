// Finds when each word is said in a recording. The computer reads the same text aloud, reporting the exact time of
// every word; the two sounds are then matched moment by moment. Free, and nothing leaves the computer.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, at } from './config.js';
import { run } from './util.js';
import { moveFile, windows } from './platform.js';

const RATE = 16000, HOP = 160, WIN = 400, FFT = 512, MELS = 26, CEPS = 13; // one frame is 10 ms
export const VOICES = { ne: ['Lekha', 'hi-IN'], hi: ['Lekha', 'hi-IN'], en: ['Samantha', 'en-US'] };

const PS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', at('tools/speech-times.ps1')];
const powershell = (...args) => ['powershell', [...PS, ...args]];
/** What the reading helper is called with here. The Windows one takes the language only. */
export const readCall = (bin, [name, language], file, items, p = process.platform) => (windows(p)
  ? [...powershell(language, file), { input: JSON.stringify({ items: items.map(([i, text]) => ({ at: i, text })) }) }]
  : [bin, [name, language, file], { input: JSON.stringify(items) }]);
/** Can this computer read this language aloud and say when each word starts? */
export async function canRead(language) {
  if (windows()) return run(...powershell(VOICES[language][1], 'check'), { timeout: 60_000 }).then(() => true, () => false);
  return Boolean(await tool());
}

/** The small helper is built once from tools/speech-times.swift. Null when this computer cannot. */
let helper;
async function tool() {
  if (helper !== undefined) return helper;
  if (windows()) return (helper = 'powershell');
  if (process.platform !== 'darwin') return (helper = null);
  const src = path.join(ROOT, 'tools/speech-times.swift'), out = at('.cache', `speech-times-${createHash('sha1').update(fs.readFileSync(src)).digest('hex').slice(0, 10)}`);
  try {
    if (!fs.existsSync(out)) { fs.mkdirSync(at('.cache'), { recursive: true }); await run('swiftc', ['-O', src, '-o', `${out}.tmp`]); moveFile(`${out}.tmp`, out); }
    return (helper = out);
  } catch { return (helper = null); }
}

/** Sentences with their place in the text; very long ones are split at a comma or a space. */
export function sentences(text) {
  const out = [];
  for (const m of text.matchAll(/[^।.?!\n]*(?:[।.?!]+(?!\s|$)[^।.?!\n]*)*[।.?!]*["”’)]*\s*/gu)) {
    let i = m.index, s = m[0];
    while (s.length > 180) { const cut = Math.max(s.lastIndexOf(', ', 170) + 1, 0) || s.lastIndexOf(' ', 170); if (cut < 20) break; out.push([i, s.slice(0, cut)]); i += cut; s = s.slice(cut); }
    if (/[\p{L}\p{N}]/u.test(s)) out.push([i, s]);
  }
  return out;
}
/** Reads text with a built-in voice. @returns {[from, length, seconds][]|null} the start of every word */
export async function speakWithTimes(text, voice, file) {
  const bin = await tool();
  if (!bin || !voice) return null;
  let marks;
  try { marks = JSON.parse((await run(...readCall(bin, voice, file, sentences(text)))).stdout); } catch { return null; }
  // Never trust times that jump back or miss words.
  const said = (text.match(/\S*[\p{L}\p{N}]\S*/gu) ?? []).length;
  return marks.length >= said * 0.9 && marks.every((m, k) => !k || (m[2] >= marks[k - 1][2] && m[0] > marks[k - 1][0])) ? marks : null;
}

/** Times for every character from the start (and end) of each word. */
export function fromWords(text, words, end) {
  const out = new Array(text.length);
  let last = words[0]?.from ?? 0, pos = 0;
  words.forEach((w, k) => {
    for (; pos < w.i; pos++) out[pos] = [last, last];
    const stop = words[k + 1]?.i ?? text.length, to = Math.min(w.to, words[k + 1]?.from ?? end);
    const n = Math.max(1, Math.min(w.n, stop - w.i));
    for (let c = 0; c < n; c++) out[pos++] = [w.from + ((to - w.from) * c) / n, w.from + ((to - w.from) * (c + 1)) / n];
    last = to;
  });
  for (; pos < text.length; pos++) out[pos] = [last, last];
  return out;
}

async function samples(file) {
  const tmp = `${file}.${process.pid}.f32`;
  try {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ac', '1', '-ar', String(RATE), '-af', 'highpass=f=80', '-f', 'f32le', tmp]);
    const b = fs.readFileSync(tmp);
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  } finally { fs.rmSync(tmp, { force: true }); }
}

const hz = (m) => 700 * (10 ** (m / 2595) - 1), mel = (f) => 2595 * Math.log10(1 + f / 700);
/** What the sound is like every 10 ms, and how loud. Tone evens out a deeper (below 1) or higher voice. */
export function features(x, tone = 1) {
  const n = Math.max(0, Math.floor((x.length - WIN) / HOP) + 1), D = CEPS * 2;
  const win = Float32Array.from({ length: WIN }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (WIN - 1)));
  const cos = new Float64Array(FFT / 2), sin = new Float64Array(FFT / 2), rev = new Uint16Array(FFT);
  for (let i = 0; i < FFT / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / FFT); sin[i] = Math.sin((2 * Math.PI * i) / FFT); }
  for (let i = 0; i < FFT; i++) rev[i] = (rev[i >> 1] >> 1) | (i & 1 ? FFT / 2 : 0);
  const top = mel(6500), low = mel(120), edge = Array.from({ length: MELS + 2 }, (_, i) => (hz(low + ((top - low) * i) / (MELS + 1)) * FFT * tone) / RATE);
  const c = new Float32Array(n * D), loud = new Float32Array(n), re = new Float64Array(FFT), im = new Float64Array(FFT), bands = new Float64Array(MELS);
  for (let f = 0; f < n; f++) {
    re.fill(0); im.fill(0);
    let e = 0;
    for (let i = 0; i < WIN; i++) { const s = x[f * HOP + i], p = s - 0.97 * (x[f * HOP + i - 1] ?? 0); e += s * s; re[rev[i]] = p * win[i]; }
    loud[f] = 10 * Math.log10(e / WIN + 1e-10);
    for (let size = 2; size <= FFT; size *= 2) for (let a = 0, half = size / 2, step = FFT / size; a < FFT; a += size) for (let k = 0; k < half; k++) {
      const wr = cos[k * step], wi = -sin[k * step], p = a + k, q = p + half, tr = re[q] * wr - im[q] * wi, ti = re[q] * wi + im[q] * wr;
      re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
    }
    for (let b = 0; b < MELS; b++) {
      const [l, m, h] = [edge[b], edge[b + 1], edge[b + 2]];
      let s = 0;
      for (let k = Math.ceil(l); k <= h; k++) s += (re[k] ** 2 + im[k] ** 2) * (k < m ? (k - l) / (m - l) : (h - k) / (h - m));
      bands[b] = Math.log(s + 1e-9);
    }
    for (let k = 0; k < CEPS; k++) { let s = 0; for (let b = 0; b < MELS; b++) s += bands[b] * Math.cos((Math.PI * k * (b + 0.5)) / MELS); c[f * D + k] = s; }
  }
  return { n, D, c, loud };
}

/** Keeps only the frames with speech, evened out so two different voices can be compared. */
function speech({ n, D, c, loud }) {
  const sorted = Float32Array.from(loud).sort(), floor = sorted[Math.floor(n * 0.05)] ?? -90, high = sorted[Math.floor(n * 0.9)] ?? -90;
  const limit = Math.max(floor + 6, high - 32);
  const on = Uint8Array.from(loud, (v) => (v > limit ? 1 : 0));
  // Very short gaps (inside a word) are kept; only real pauses of 120 ms or more are cut.
  for (let i = 0; i < n; ) { let j = i; while (j < n && on[j] === on[i]) j++; if (!on[i] && i > 0 && j < n && j - i < 12) on.fill(1, i, j); i = j; }
  for (let i = 0; i < n; ) { let j = i; while (j < n && on[j] === on[i]) j++; if (on[i] && j - i < 4) on.fill(0, i, j); i = j; }
  const keep = []; for (let i = 0; i < n; i++) if (on[i]) keep.push(i);
  const out = new Float32Array(keep.length * D);
  for (let k = 0; k < CEPS; k++) {
    let m = 0, v = 0;
    for (const i of keep) m += c[i * D + k]; m /= keep.length || 1;
    for (const i of keep) v += (c[i * D + k] - m) ** 2; v = Math.sqrt(v / (keep.length || 1)) || 1;
    const w = k === 0 ? 0.6 : 1;
    keep.forEach((i, a) => { out[a * D + k] = (w * (c[i * D + k] - m)) / v; });
  }
  for (let a = 0; a < keep.length; a++) for (let k = 0; k < CEPS; k++) out[a * D + CEPS + k] = 0.7 * (out[Math.min(keep.length - 1, a + 2) * D + k] - out[Math.max(0, a - 2) * D + k]);
  return { keep, D, v: out, n: keep.length };
}

/** For each frame of a, the matching frame of b. Also says how alike they are (lower is closer). */
function warp(a, b) {
  const N = a.n, M = b.n, D = a.D, slope = M / N, wide = Math.max(400, Math.round(Math.max(N, M) * 0.14)), W = 2 * wide + 1;
  const start = (i) => Math.round(i * slope) - wide;
  let prev = new Float32Array(W).fill(Infinity), prevStart = 0;
  const from = new Uint8Array(N * W);
  const dist = (i, j) => { let s = 0; for (let k = 0, p = i * D, q = j * D; k < D; k++) { const d = a.v[p + k] - b.v[q + k]; s += d * d; } return Math.sqrt(s); };
  for (let i = 0; i < N; i++) {
    const cur = new Float32Array(W).fill(Infinity), s0 = start(i);
    for (let x = 0; x < W; x++) {
      const j = s0 + x;
      if (j < 0 || j >= M) continue;
      const d = dist(i, j), y = j - prevStart;
      if (i === 0) { cur[x] = j === 0 ? d : x ? cur[x - 1] + d : Infinity; from[x] = 1; continue; }
      const diag = y >= 1 && y - 1 < W ? prev[y - 1] : Infinity, up = y >= 0 && y < W ? prev[y] : Infinity, left = x ? cur[x - 1] : Infinity;
      // Standing still in one voice while the other moves on costs a little extra.
      const A = diag + d, B = left + d * 1.05 + 0.25, C = up + d * 1.05 + 0.25;
      if (A <= B && A <= C) { cur[x] = A; from[i * W + x] = 0; } else if (B <= C) { cur[x] = B; from[i * W + x] = 1; } else { cur[x] = C; from[i * W + x] = 2; }
    }
    prev = cur; prevStart = s0;
  }
  const lo = new Int32Array(N).fill(-1), hi = new Int32Array(N);
  let i = N - 1, j = M - 1;
  const total = prev[j - start(i)];
  if (!Number.isFinite(total)) return null;
  for (let steps = 0; steps < N + M; steps++) {
    if (lo[i] < 0) hi[i] = j; lo[i] = j;
    if (!i && !j) break;
    const m = from[i * W + (j - start(i))];
    if (m === 0) { i--; j--; } else if (m === 1) j--; else i--;
    if (i < 0 || j < 0) break;
  }
  // How much closer the matched sounds are than sounds picked at random: about 1 means it is not the same speech.
  let any = 0; const tries = 4000;
  for (let k = 0; k < tries; k++) any += dist((k * 7919) % N, (k * 104729 + 13) % M);
  let same = 0, count = 0;
  for (let k = 0; k < N; k++) if (lo[k] >= 0) { same += dist(k, (lo[k] + hi[k]) >> 1); count++; }
  return { lo, hi, cost: total / Math.max(N, M), fit: same / count / (any / tries) };
}

/** Like warp, but may step over speech that is not in the script, or script that is not spoken. */
function warpGaps(a, b, open = 90, extra = 1.2, miss = 5.2, wide = 0.35) {
  const N = a.n, M = b.n, D = a.D, slope = M / N, half = Math.max(500, Math.round(Math.max(N, M) * wide)), W = 2 * half + 1, start = (i) => Math.round(i * slope) - half;
  const from = new Uint8Array(N * W); // bits 0-1: step within speech, 2-3: where a match began, 4: gap in the recording goes on, 5: gap in the script goes on
  const I = Infinity;
  let m0 = new Float32Array(W).fill(I), x0 = new Float32Array(W).fill(I), y0 = new Float32Array(W).fill(I), s1 = 0;
  const dist = (i, j) => { let s = 0; for (let k = 0, p = i * D, q = j * D; k < D; k++) { const d = a.v[p + k] - b.v[q + k]; s += d * d; } return Math.sqrt(s); };
  for (let i = 0; i < N; i++) {
    const s0 = start(i), m = new Float32Array(W).fill(I), x = new Float32Array(W).fill(I), y = new Float32Array(W).fill(I);
    for (let c = 0; c < W; c++) {
      const j = s0 + c; if (j < 0 || j >= M) continue;
      const p = j - s1, at = (r, q) => (i && q >= 0 && q < W ? r[q] : I), d = dist(i, j);
      let f = 0, best;
      // from the frame before in both: speech, after extra speech, after missing script
      const dm = i ? at(m0, p - 1) : j === 0 ? 0 : I, dx = i ? at(x0, p - 1) : j ? open + extra * j : I, dy = i ? (j ? at(y0, p - 1) : open + miss * i) : I;
      best = dm + d; let kind = 0; if (dx + d < best) { best = dx + d; f = 0; kind = 1; } if (dy + d < best) { best = dy + d; kind = 2; }
      const L = (c ? m[c - 1] : I) + d * 1.05 + 0.25, U = at(m0, p) + d * 1.05 + 0.25;
      if (L < best && L <= U) { best = L; f = 1; kind = 0; } else if (U < best) { best = U; f = 2; kind = 0; }
      m[c] = best;
      const xo = (c ? m[c - 1] : I) + open + extra, xg = (c ? x[c - 1] : I) + extra; x[c] = Math.min(xo, xg);
      const yo = at(m0, p) + open + miss, yg = at(y0, p) + miss; y[c] = Math.min(yo, yg);
      from[i * W + c] = f | (kind << 2) | (xg <= xo ? 16 : 0) | (yg <= yo ? 32 : 0);
    }
    m0 = m; x0 = x; y0 = y; s1 = s0;
  }
  const lo = new Int32Array(N).fill(-1), hi = new Int32Array(N).fill(-1), skipped = [];
  let i = N - 1, j = M - 1; const e = j - start(i);
  if (!Number.isFinite(Math.min(m0[e], x0[e], y0[e]))) return null;
  let st = [m0[e], x0[e], y0[e]].reduce((k, v, n, r) => (v < r[k] ? n : k), 0);
  while (i >= 0 && j >= 0) {
    const f = from[i * W + (j - start(i))];
    if (st === 0) { if (hi[i] < 0) hi[i] = j; lo[i] = j; const k = (f >> 2) & 3; if ((f & 3) === 1) j--; else if ((f & 3) === 2) i--; else { i--; j--; st = k; } }
    else if (st === 1) { const end = j; while (j > 0 && from[i * W + (j - start(i))] & 16) j--; skipped.push([j, end]); j--; st = 0; if (i < 0) break; }
    else { const more = f & 32; i--; if (!more) st = 0; }
  }
  if (j >= 0 && i < 0) skipped.push([0, j]);
  const spoken = Uint8Array.from(lo, (v) => (v >= 0 ? 1 : 0));
  // Script that was not spoken takes no time, right where the speech goes on.
  for (let k = N - 1, next = M - 1; k >= 0; k--) { if (lo[k] < 0) lo[k] = hi[k] = next; next = lo[k]; }
  let any = 0; for (let k = 0; k < 4000; k++) any += dist((k * 7919) % N, (k * 104729 + 13) % M);
  let same = 0, count = 0; for (let k = 0; k < N; k++) if (spoken[k]) { same += dist(k, (lo[k] + hi[k]) >> 1); count++; }
  return { lo, hi, skipped, fit: same / count / (any / 4000), used: count / N };
}

/** @param marks word starts in the read-aloud version @returns {{chars, cost}|null} */
export function matchSounds(text, marks, read, voice, seconds, { gaps: allow = false, tone = 1 } = {}) {
  const a = speech(features(read)), b = speech(features(voice, tone));
  if (a.n < 30 || b.n < 30) return null;
  const path = allow ? warpGaps(a, b) : warp(a, b);
  if (!path) return null;
  const T = (frame) => (frame * HOP + WIN / 2) / RATE;
  const firstAt = (sec) => { let l = 0, h = a.n; while (l < h) { const m = (l + h) >> 1; if (T(a.keep[m]) < sec) l = m + 1; else h = m; } return Math.min(l, a.n - 1); };
  // Where the recording pauses, counted in frames of speech. A word begins after a pause, never just before it.
  const gaps = []; for (let k = 1; k < b.n; k++) if (b.keep[k] - b.keep[k - 1] >= 12) gaps.push(k);
  // A word next to skipped speech belongs to the side where most of it was heard.
  const skips = (path.skipped ?? []).filter(([x, y]) => y - x > 60);
  const place = (k) => {
    const x = firstAt(marks[k][2]), y = Math.max(x + 1, k + 1 < marks.length ? firstAt(marks[k + 1][2]) : a.n);
    for (const [p, q] of skips) if (path.lo[x] <= p && path.hi[y - 1] >= q) { let after = 0; for (let c = x; c < y; c++) if (path.lo[c] >= q) after++; if (after * 2 >= y - x) return Math.min(b.n - 1, q + 1); }
    return path.lo[x];
  };
  const starts = marks.map(([i], k) => {
    const j = place(k), mark = /[।.?!,;:…–—][\s"”’)]*$/.test(text.slice(0, i));
    const g = gaps.reduce((x, y) => (Math.abs(y - j) < Math.abs(x - j) ? y : x), Infinity);
    return k === 0 ? (skips.length ? j : 0) : Math.abs(g - j) <= (mark ? 25 : 9) ? g : j;
  });
  for (let k = 1; k < starts.length; k++) starts[k] = Math.min(b.n - 1, Math.max(starts[k], starts[k - 1] + 3));
  const words = marks.map(([i, n], k) => ({ i, n, from: T(b.keep[starts[k]]) - 0.01, to: T(b.keep[Math.max(starts[k], (starts[k + 1] ?? b.n) - 1)]) + 0.01 }));
  // A word does not stretch over speech that is not in the script.
  const extra = (path.skipped ?? []).map(([x, y]) => [T(b.keep[x]), T(b.keep[y])]).filter(([x, y]) => y - x >= 3).sort((x, y) => x[0] - y[0]);
  for (const w of words) for (const [x] of extra) if (w.from < x && w.to > x) w.to = Math.max(w.from + 0.05, x);
  for (let k = 1; k < words.length; k++) { words[k].from = Math.max(words[k].from, words[k - 1].from + 0.02); words[k].to = Math.max(words[k].to, words[k].from + 0.02); }
  return { chars: fromWords(text, words, seconds), words, cost: path.cost, fit: path.fit, extra, used: path.used ?? 1 };
}

/** Measured on eight recordings: right scripts score up to 0.77, wrong ones from 0.82. */
export const LIKE = 0.81;
const TONES = [0.82, 0.91, 1, 1.1];
const PARTLY = 0.82; // the same, when parts may be skipped; the owner is always told to check these
/** Times every character of the text in a recording, or null when it cannot be done here. */
export async function matchVoice(text, language, file, dir, seconds) {
  const read = path.join(dir, '.read-aloud.caf');
  try {
    const marks = await speakWithTimes(text, VOICES[language] ?? VOICES.en, read);
    if (!marks) return null;
    const a = await samples(read), b = await samples(file), tries = TONES.map((tone) => ({ tone, m: matchSounds(text, marks, a, b, seconds, { tone }) })).filter((t) => t.m).sort((x, y) => x.m.fit - y.m.fit);
    if (!tries.length) return null;
    const { tone, m: whole } = tries[0];
    // Perhaps something was said that is not in the script, or the other way round.
    const parts = matchSounds(text, marks, a, b, seconds, { gaps: true, tone });
    if (parts && parts.fit <= PARTLY && parts.used > 0.7 && (whole.fit > LIKE || (parts.extra.length && parts.fit < whole.fit))) return { ...parts, how: 'partly' };
    return { ...whole, how: whole.fit <= LIKE ? 'matched' : null };
  } finally { fs.rmSync(read, { force: true }); }
}
export { samples };
