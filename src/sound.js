// Original music beds and sound effects, synthesised here so there is nothing to license.
// Drop your own .mp3 or .wav files into brand/music/ and they join the rotation.
import fs from 'node:fs';
import path from 'node:path';
import { at } from './config.js';
import { writeFile } from './util.js';

const RATE = 44100;
function wav(samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2));
  return b;
}
const make = (sec, f) => Array.from({ length: Math.round(sec * RATE) }, (_, i) => f(i / RATE, i));
const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function whoosh() {
  let low = 0;
  return make(0.45, (t) => { const p = t / 0.45; low += (Math.random() * 2 - 1 - low) * (0.03 + 0.25 * Math.sin(Math.PI * p)); return low * Math.sin(Math.PI * p) ** 2 * 0.9; });
}
const pop = () => make(0.14, (t) => sine(420 + 500 * Math.exp(-t * 40), t) * Math.exp(-t * 38) * 0.7);
const tick = () => make(0.06, (t) => sine(1900, t) * Math.exp(-t * 90) * 0.5);
// The sounds of the styles: a camera snap, breaking blocks, paper, a marker on a board, and so on.
const noise = () => Math.random() * 2 - 1, square = (f, t) => Math.sign(sine(f, t));
const soft = (sec, f, k) => { let low = 0; return make(sec, (t, i) => { low += (f(t, i) - low) * (typeof k === 'function' ? k(t) : k); return low; }); };
const snap = () => soft(0.32, (t) => noise() * Math.exp(-t * 16) * 1.6 + sine(150 * Math.exp(-t * 9) + 60, t) * Math.exp(-t * 15) * 0.7, 0.4);
const boom = () => soft(0.9, (t) => sine(42 + 90 * Math.exp(-t * 16), t) * Math.exp(-t * 4.6) + noise() * Math.exp(-t * 26) * 0.7, 0.3);
const deep = () => soft(1.2, (t) => (sine(55, t) + 0.5 * sine(82.4, t)) * Math.exp(-t * 3) * Math.min(1, t * 60) * 0.8, 0.5);
const block = () => soft(0.26, (t) => { const k = t % 0.075; return noise() * Math.exp(-k * 60) * (1 - t / 0.26) * 2.2 + sine(170 - k * 500, t) * Math.exp(-k * 45) * 0.3; }, 0.16);
const coin = () => make(0.42, (t) => square(t < 0.07 ? 988 : 1319, t) * Math.exp(-Math.max(0, t - 0.07) * 11) * 0.22);
const jump = () => { let p = 0; return make(0.24, (t) => { p += (260 + 1500 * t) / RATE; return Math.sign(Math.sin(2 * Math.PI * p)) * (1 - t / 0.24) * 0.2; }); };
const wood = () => soft(0.3, (t) => (sine(330, t) + 0.6 * sine(655, t) + 0.3 * sine(1210, t)) * Math.exp(-t * 34) * 0.9 + noise() * Math.exp(-t * 120) * 0.5, 0.5);
const select = () => make(0.26, (t) => (sine(t < 0.08 ? 660 : 990, t) + 0.25 * sine(t < 0.08 ? 1320 : 1980, t)) * Math.exp(-(t < 0.08 ? t : t - 0.08) * 16) * 0.4);
const page = () => { let low = 0, high = 0; return make(0.42, (t) => { const n = noise(), p = t / 0.42; low += (n - low) * (0.12 + 0.5 * p); high += (low - high) * 0.06; return (low - high) * Math.sin(Math.PI * p) ** 1.4 * (0.7 + 0.3 * Math.sin(t * 190)) * 0.9; }); };
const paper = () => soft(0.24, (t) => noise() * (Math.exp(-t * 55) * 1.8 + Math.exp(-Math.abs(t - 0.07) * 60) * 0.5) + sine(115, t) * Math.exp(-t * 34) * 0.8, 0.34);
const marker = () => { let low = 0, high = 0; return make(0.75, (t) => { const n = noise(), on = Math.max(0, Math.sin(t * 27)) ** 0.6 * (1 - t / 0.75); low += (n - low) * 0.42; high += (low - high) * 0.2; return ((low - high) * 0.5 + sine(1450 + 260 * Math.sin(t * 27), t) * 0.05) * on; }); };
const glide = () => { let low = 0; return make(0.95, (t) => { const p = t / 0.95; low += (noise() - low) * (0.012 + 0.07 * Math.sin(Math.PI * p)); return (low * 2.1 + sine(hz(64) * (1 + p * 0.5), t) * 0.09 + sine(hz(71) * (1 + p * 0.5), t) * 0.06) * Math.sin(Math.PI * p) ** 1.6; }); };
const chime = () => make(1.1, (t) => (sine(hz(76), t) + 0.6 * sine(hz(83), t) * (t > 0.09)) * Math.exp(-t * 4.5) * 0.35);

// Four chords, a soft pad and a plucked pattern. Loops cleanly because every note decays inside its slot.
function bed({ bpm, chords, pattern, voice = (n, t) => sine(hz(n), t) + 0.3 * sine(hz(n + 12), t) }) {
  const beat = 60 / bpm, bar = beat * 4, out = new Float32Array(Math.round(bar * chords.length * 2 * RATE));
  const add = (start, len, f) => { const s = Math.round(start * RATE); for (let i = 0; i < len * RATE && s + i < out.length; i++) out[s + i] += f(i / RATE); };
  for (let b = 0; b < chords.length * 2; b++) {
    const c = chords[b % chords.length];
    for (const n of c) add(b * bar, bar, (t) => sine(hz(n), t) * 0.05 * Math.sin((Math.PI * t) / bar) ** 0.7);
    add(b * bar, bar, (t) => sine(hz(c[0] - 12), t) * 0.12 * Math.exp(-t * 1.2) * Math.min(1, t * 80));
    pattern.forEach((k, i) => {
      if (k === null) return;
      add(b * bar + (i * beat) / 2, beat, (t) => voice(c[k % c.length] + 12, t) * 0.09 * Math.exp(-t * 7) * Math.min(1, t * 200));
    });
  }
  return Array.from(out);
}
const BEDS = {
  'bed-curious': { bpm: 92, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 60], [55, 59, 62, 65]], pattern: [0, null, 2, 1, null, 3, 2, null] },
  'bed-bright': { bpm: 104, chords: [[48, 52, 55, 59], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]], pattern: [0, 2, null, 3, 1, null, 2, 3] },
  'bed-blocks': { bpm: 112, chords: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]], pattern: [0, 2, 1, 3, 2, null, 3, 1], voice: (n, t) => Math.sign(sine(hz(n), t)) * 0.16 + sine(hz(n), t) * 0.3 },
  'bed-space': { bpm: 70, chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]], pattern: [3, null, null, 1, null, null, 2, null], voice: (n, t) => sine(hz(n), t) + 0.5 * sine(hz(n) * 1.003, t) + 0.15 * sine(hz(n + 19), t) },
  'bed-night': { bpm: 78, chords: [[50, 53, 57, 60], [46, 50, 53, 57], [53, 57, 60, 64], [48, 52, 55, 58]], pattern: [0, null, null, 2, null, 3, null, 1] },
};

export function ensureSounds() {
  const once = (file, build) => { if (!fs.existsSync(file)) writeFile(file, wav(build())); };
  for (const [name, f] of Object.entries({ whoosh, pop, tick, chime, snap, boom, deep, block, coin, jump, wood, select, page, paper, marker, glide })) once(at('brand/sfx', `${name}.wav`), f);
  for (const [name, b] of Object.entries(BEDS)) once(at('brand/music', `${name}.wav`), () => bed(b));
}
export const musicTracks = () => fs.readdirSync(at('brand/music')).filter((f) => /\.(mp3|wav|m4a)$/i.test(f)).sort().map((f) => path.join('brand/music', f));
