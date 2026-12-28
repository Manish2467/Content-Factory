// Finds when each word of a transcript is said in a recording, without any online service.
// Punctuation in the text is matched to pauses in the audio; between pauses, time is shared
// out by how long each piece takes to say. Pasted subtitles (SRT/VTT) give exact times instead.
import { run, duration } from './util.js';

const time = (s) => { const [h, m, sec] = s.replace(',', '.').split(':').length === 3 ? s.replace(',', '.').split(':') : ['0', ...s.replace(',', '.').split(':')]; return +h * 3600 + +m * 60 + +sec; };

/** @returns {{from:number,to:number,text:string}[]|null} null when the text is not subtitles */
export function parseSubtitles(text) {
  const T = String.raw`(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})`;
  const re = new RegExp(`^\\s*${T}\\s*-->\\s*${T}[^\\n]*$`);
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const cues = [];
  lines.forEach((l, i) => {
    const m = re.exec(l);
    if (m) cues.push({ from: time(m[1]), to: time(m[2]), lines: [] });
    else if (cues.length && l.trim() && !(/^\d+$/.test(l.trim()) && re.test(lines[i + 1] ?? ''))) cues.at(-1).lines.push(l.trim());
  });
  const out = cues.map((c) => ({ from: c.from, to: c.to, text: c.lines.join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() })).filter((c) => c.text);
  if (!out.length) return null;
  if (out.some((c, i) => c.to <= c.from || (i && c.from < out[i - 1].from))) throw new Error('The subtitle times are out of order');
  return out;
}

/** Rough speaking length of one character. */
const weight = (ch) => /[\u0904-\u0939\u0958-\u0961]/.test(ch) ? 1 : /\u094d/.test(ch) ? -0.35 : /[\u0900-\u0903\u093a-\u094f]/.test(ch) ? 0.4 : /\d/.test(ch) ? 2 : /[A-Za-z]/.test(ch) ? 0.62 : 0;

/** Times for text whose characters fill known stretches of audio. spans: [{from,to,a,b}] with a,b text indexes. */
function fill(text, spans) {
  const out = new Array(text.length);
  for (const { a, b, active } of spans) {
    const w = [...text.slice(a, b)].map((c) => Math.max(0.02, weight(c)));
    const total = w.reduce((x, y) => x + y, 0), len = active.reduce((n, [f, t]) => n + t - f, 0);
    const place = (s) => { for (const [f, t] of active) { if (s <= t - f + 1e-9) return f + s; s -= t - f; } return active.at(-1)[1]; };
    let c = 0;
    w.forEach((x, i) => { const s = (c / total) * len; c += x; out[a + i] = [place(s), place((c / total) * len)]; });
  }
  return out;
}

/** @param silences [[from,to]] pauses in seconds */
export function alignToPauses(text, seconds, silences) {
  const inner = silences.filter(([f, t]) => f > 0.05 && t < seconds - 0.05);
  const start = silences.find(([f]) => f <= 0.05)?.[1] ?? 0;
  const end = silences.findLast(([, t]) => t >= seconds - 0.05)?.[0] ?? seconds;
  if (!(end - start > 0.5)) throw new Error('No speech was found in the audio');

  // Speech-only clock: where each pause sits when pauses are cut out.
  let cut = 0;
  const pauses = [{ at: 0, from: start, to: start, len: 9 }, ...inner.map(([f, t]) => { const p = { at: f - start - cut, from: f, to: t, len: t - f }; cut += t - f; return p; })];
  pauses.push({ at: end - start - cut, from: end, to: end, len: 9 });
  const speech = pauses.at(-1).at;

  // Places in the text where a speaker may pause.
  const marks = [{ i: 0, w: 0, strong: 1 }];
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += weight(text[i]);
    if (/\s/.test(text[i]) && /\S/.test(text[i - 1] ?? '')) {
      const before = text.slice(Math.max(0, i - 4), i);
      const strong = /(?:^|\s)(?:रु|रू|Rs|Dr|Mr|डा)\.$/.test(before) ? 0 : /[।.?!]["”’)]?$/.test(before) ? 1 : /[,;:–—-]["”’)]?$/.test(before) ? 0.45 : 0;
      marks.push({ i: i + 1, w, strong });
    }
  }
  marks.push({ i: text.length, w, strong: 1 });
  const rate = speech / Math.max(w, 1);

  // Best pairing of marks with pauses: steady speaking speed, sentence ends on real pauses.
  const N = marks.length, M = pauses.length, best = Array.from({ length: N }, () => new Float64Array(M).fill(Infinity)), prev = Array.from({ length: N }, () => new Array(M));
  best[0][0] = 0;
  const skipMark = [0], skipPause = [0];
  marks.forEach((m) => skipMark.push(skipMark.at(-1) + (m.strong === 1 ? 0.7 : m.strong * 0.35)));
  pauses.forEach((p) => skipPause.push(skipPause.at(-1) + Math.min(1.6, p.len * 1.8)));
  for (let n = 1; n < N; n++) for (let m = 1; m < M; m++) {
    if ((n === N - 1) !== (m === M - 1)) continue;
    const landing = marks[n].strong === 1 ? 0 : marks[n].strong ? 0.12 : 0.4 + Math.min(1.2, pauses[m].len); // a long pause rarely falls mid-sentence
    const drift = Math.abs(pauses[m].at - marks[n].w * rate) / speech;
    if (drift > 0.3 && n < N - 1) continue;
    for (let a = n - 1; a >= 0 && n - a <= 60; a--) for (let b = m - 1; b >= 0 && m - b <= 14; b--) {
      if (best[a][b] === Infinity) continue;
      const said = pauses[m].at - pauses[b].at, due = (marks[n].w - marks[a].w) * rate;
      if (due <= 0 || said <= 0) continue;
      const off = Math.log(said / due);
      const cost = best[a][b] + landing + off * off * 5 * Math.min(2.5, Math.sqrt(due)) + skipMark[n] - skipMark[a + 1] + skipPause[m] - skipPause[b + 1];
      if (cost < best[n][m]) { best[n][m] = cost; prev[n][m] = [a, b]; }
    }
  }
  let pair = [N - 1, M - 1];
  const path = [pair];
  if (best[N - 1][M - 1] < Infinity) while (pair[0] || pair[1]) path.unshift((pair = prev[pair[0]][pair[1]])); else path.unshift([0, 0]);

  const spans = path.slice(1).map(([n, m], k) => {
    const [a, b] = path[k];
    const active = [];
    for (let p = b; p < m; p++) active.push([pauses[p].to, pauses[p + 1].from]);
    return { a: marks[a].i, b: marks[n].i, active };
  });
  return fill(text, spans);
}

/** Exact cue times, shared out inside each cue. Returns null if the text no longer matches the subtitles. */
export function alignToSubtitles(text, cues) {
  const squash = (s) => s.replace(/\s+/g, '');
  if (squash(text) !== squash(cues.map((c) => c.text).join(''))) return null;
  const spans = [];
  let i = 0;
  for (const c of cues) {
    const a = i;
    for (let left = squash(c.text).length; left > 0; i++) if (/\S/.test(text[i])) left--;
    while (i < text.length && /\s/.test(text[i])) i++;
    spans.push({ a, b: i, active: [[c.from, c.to]] });
  }
  return fill(text, spans);
}

export async function findPauses(file) {
  const seconds = await duration(file);
  const { stderr: v } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  const mean = Number(/mean_volume: (-?[\d.]+)/.exec(v)?.[1]);
  if (!(mean > -60)) throw new Error('The recording is silent');
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `highpass=f=90,silencedetect=n=${Math.max(-52, mean - 15).toFixed(1)}dB:d=0.13`, '-f', 'null', '-']);
  const from = [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, +m[1])), to = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  return { seconds, silences: from.map((f, i) => [f, to[i] ?? seconds]) };
}
