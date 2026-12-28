// From a written story to a video script, with a copy of its characters kept beside the video.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { channel } from './config.js';
import { jobFile } from './jobs.js';
import { readJSON, writeFile, writeJSON } from './util.js';
import { EXAMPLE, readStory, spokenAs } from './story.js';
import { SIZES, is3D, listCharacters, listPlaces, lookFile, placeFile } from './characters.js';
import { listVoices } from './speech.js';
import { cut, tidyEnd } from './own.js';
import { detectLanguage } from './normalize.js';
import { validateScript } from './script.js';

export const storyText = (id) => { const f = jobFile(id, 'story.txt'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
export const saveStory = (id, text) => writeFile(jobFile(id, 'story.txt'), text);

/** Everyone who can be in it: those saved now, and those this video already has a copy of. */
function people(id) {
  const now = listCharacters(), kept = id ? Object.values(readJSON(jobFile(id, 'cast.json'), {})) : [];
  return [...now, ...kept.filter((k) => !now.some((c) => c.id === k.id || c.name === k.name)).map((k) => ({ ...k, looks: k.tags.map((tag, i) => ({ id: k.looks[i], tag })) }))];
}
/** Reads the story (throwing what is wrong with it) and copies the characters and places it uses to the video. */
export function castFor(id, text) {
  if (text.length > 12_000) throw new Error('The story is too long for one video');
  const all = people(id), story = readStory(text, all, listPlaces());
  if (id) {
    const used = new Set(story.lines.flatMap((l) => l.actors.map((a) => a.who).concat(l.who ?? []))), cast = readJSON(jobFile(id, 'cast.json'), {}), copy = (from, name) => { const to = jobFile(id, 'cast', name); if (fs.existsSync(from)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); } };
    for (const c of all.filter((x) => used.has(x.id))) {
      if (!listCharacters().some((x) => x.id === c.id)) continue; // its copy is all there is
      cast[c.id] = { id: c.id, name: c.name, size: SIZES[c.size] ?? 1, voice: c.voice, looks: c.looks.map((l) => l.id), tags: c.looks.map((l) => l.tag) };
      for (const l of c.looks) for (const x of is3D(l.id) ? ['png', 'json', 'glb'] : ['png', 'json']) copy(lookFile(l.id, x), `${l.id}.${x}`);
    }
    for (const b of new Set(story.lines.map((l) => l.back).filter(Boolean))) copy(placeFile(b), `${b}.jpg`);
    writeJSON(jobFile(id, 'cast.json'), cast);
  }
  return { ...story, people: all, first: story.lines[0].say };
}
export function checkStory(text) {
  const all = listCharacters(); if (!text.trim()) return { lines: [], notes: [], example: EXAMPLE(all.map((c) => c.name)) };
  const { lines, notes, people: who } = castFor(null, text);
  const looks = (a) => who.find((c) => c.id === a.who);
  for (const c of who) if (c.looks.some((l) => l.three) && lines.some((l) => l.actors.some((a) => a.who === c.id && a.wear))) notes.push(`${c.name} is a 3D character, so the colour of the clothes stays as it is`);
  // Enough to act each line out on the page, the same way the video will.
  return { notes, seconds: Math.round(lines.reduce((n, l) => n + l.say.length / 13 + 0.5, 0)), lines: lines.map((l) => ({ name: l.name || 'Narrator', say: l.say, title: l.title, place: l.back ?? l.place, count: l.count || 1, cam: l.cam, actors: l.actors.map(({ look, ...a }) => ({ ...a, name: looks(a).name, puppet: { look: look ?? looks(a).looks[0].id, size: SIZES[looks(a).size] ?? 1, ...(a.wear && { wear: a.wear }) } })) })) };
}

export function makeStory(job) {
  const { lines, notes, people: who } = castFor(job.id, storyText(job.id)), voices = listVoices();
  // Someone without a chosen voice gets one that is not taken yet, always the same one.
  const taken = new Set(who.map((c) => c.voice).filter(Boolean)), given = new Map(), free = () => voices.find((v) => !taken.has(v.id)) ?? voices[given.size % Math.max(1, voices.length)];
  const voiceOf = (l) => { const c = who.find((x) => x.id === l.who), k = c?.id ?? ''; const set = c ? c.voice : job.narrator; if (set && voices.some((v) => v.id === set)) return set; if (!given.has(k)) { const v = free(); if (v) { taken.add(v.id); given.set(k, v.id); } } return given.get(k) ?? voices[0]?.id ?? ''; };
  // Children sound higher, and two people with the same ready-made voice do not sound alike. A voice of your own stays as it is.
  // The one who tells the story comes last, so the characters keep their natural voice.
  const sharing = new Map(), pitchOf = (l) => {
    const v = voices.find((x) => x.id === voiceOf(l)); if (!v?.ready) return 1;
    const c = who.find((x) => x.id === l.who), size = c?.size ?? 'adult', k = `${v.id} ${size}`, list = sharing.get(k) ?? []; if (!list.includes(l.who)) list.push(l.who); sharing.set(k, list);
    return Number((({ baby: 1.32, child: 1.2, teen: 1.08 }[size] ?? 1) * [1, 0.93, 1.07, 0.88][list.indexOf(l.who) % 4]).toFixed(3));
  };
  const title = job.question, tags = channel().hashtags.filter((h) => /^#[^\s#]+$/.test(h)), about = cut(`${title}: ${lines.slice(0, 3).map((l) => l.say).join(' ')}`, 300);
  const script = {
    source: 'own', story: true, language: detectLanguage(lines.map((l) => l.say).join(' ')), question: title, take: '', title,
    scenes: lines.map((l) => ({ beat: 'own', narration: l.say, on_screen: cut(l.name ? `${l.name}, ${l.title}` : l.title, 40), visual: { type: 'stage', place: l.place, ...(l.back && { back: l.back }), count: l.count || 1, cam: l.cam, ...(l.same && { same: true }), actors: l.actors } })),
    cover: { title: tidyEnd(cut(title, 40)), subtitle: '', icon: 'mask' }, captions: { youtube: about.replace(/[<>]/g, ''), tiktok: about, facebook: about, instagram: about }, hashtags: tags.length ? tags : ['#Nepal'], facts: [],
  };
  const bad = validateScript(script); if (bad.length) throw new Error(bad.join('; '));
  for (const l of [...lines].sort((a, b) => !a.who - !b.who)) pitchOf(l);
  return { script, notes, lines: lines.map((l) => ({ voice: voiceOf(l), text: spokenAs(l), pitch: pitchOf(l) })) };
}

/** How far the mouth is open at every frame, 0 to 9, from how loud the voice is. */
export async function mouths(job, t) {
  if (!t.shots?.some((s) => s.visual.type === 'stage')) return t;
  const rate = 12_000, pcm = await new Promise((ok, no) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', jobFile(job.id, '.public', t.voice), '-af', 'highpass=f=120', '-f', 's16le', '-ac', '1', '-ar', String(rate), '-'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }), out = [];
    p.stdout.on('data', (d) => out.push(d)); p.on('error', no); p.on('close', (c) => (c === 0 ? ok(Buffer.concat(out)) : no(new Error('The voice could not be read'))));
  });
  const step = rate / t.fps, level = Array.from({ length: Math.ceil(pcm.length / 2 / step) }, (_, i) => { let s = 0, n = 0; for (let k = Math.floor(i * step); k < (i + 1) * step && k * 2 + 1 < pcm.length; k++) { s += pcm.readInt16LE(k * 2) ** 2; n++; } return n ? Math.sqrt(s / n) : 0; });
  const loud = [...level].sort((a, b) => a - b)[Math.floor(level.length * 0.93)] || 1;
  const at = (i) => { const x = level[i] ?? 0; return Math.max(0, Math.min(1, (x / loud - 0.07) / 0.8)) ** 0.75; };
  t.loud = Array.from({ length: t.frames }, (_, f) => { const i = f - t.voiceFrom; return Math.round(9 * (at(i) * 0.65 + at(i + 1) * 0.25 + at(i - 1) * 0.1)); }).join('');
  writeJSON(jobFile(job.id, 'timeline.json'), t); return t;
}
