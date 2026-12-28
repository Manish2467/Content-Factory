// Turns script + voice + clips into the exact frame-by-frame plan the renderer draws.
import { refsLine } from './refs.js';
import { isThree, restyle, skinOf } from './animations.js';
import { captionLook } from './captionlooks.js';
import { drawnScene } from './library.js';
import { markOf as iconMark, mixOf, musicFor, soundsOf } from './formats.js';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, at, channel } from './config.js';
import { readJSON, writeJSON } from './util.js';
import { jobFile, listJobs } from './jobs.js';
import { shotsOf } from './script.js';
import { softOf } from './photos.js';
import { coverArt, hooksOf, isDanger, markOf, plainCover } from './hook.js';
import { spokenRange } from './normalize.js';
import { ensureSounds, musicTracks } from './sound.js';

export const FPS = 30;
const LEAD = 0.15, TAIL = 0.9; // seconds before and after the voice
const iconDir = path.join(path.dirname(createRequire(import.meta.url).resolve('@tabler/icons/package.json')), 'icons/outline');

export function icon(name, warnings = []) {
  const safe = String(name).toLowerCase().replace(/[^a-z0-9-]/g, '');
  const file = path.join(iconDir, `${safe}.svg`);
  if (!safe || !fs.existsSync(file)) {
    warnings.push(`Unknown icon "${name}", used a light bulb`);
    return icon('bulb');
  }
  return fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].trim();
}

/** Every displayed word of a scene with its start and end time in seconds. Lone emoji and dashes are left out. */
export function sceneWords(scene, chars) {
  return [...scene.display.matchAll(/\S+/g)].filter((m) => /[\p{L}\p{N}]/u.test(m[0])).map((m) => {
    const [a, b] = spokenRange(scene.pieces, m.index, m.index + m[0].length);
    const from = scene.start + a, to = Math.max(scene.start + a, scene.start + b - 1);
    return { text: m[0], from: chars[from][0], to: chars[to][1] };
  });
}

/** Groups words into caption pages, breaking at punctuation. */
export function pages(words, style = 'normal') {
  const [maxChars, maxWords] = style === 'compact' ? [34, 7] : [22, 4];
  const out = [];
  let page = [];
  const flush = () => { if (page.length) out.push(page); page = []; };
  for (const w of words) {
    if (page.length && (w.from - page.at(-1).to > 2.5 || page.length >= maxWords || [...page, w].map((x) => x.text).join(' ').length > maxChars)) flush();
    page.push(w);
    if (/[।.?!,:]["”)]?$/.test(w.text) && !/^(रु|Rs|डा)\.$/.test(w.text)) flush();
  }
  flush();
  return out;
}

/** Only files inside assets/ or this reel's folder may be shown. */
export function safeAsset(id, rel) {
  const file = path.resolve(ROOT, rel);
  if (!fs.existsSync(file)) throw new Error(`Visual not found: ${rel}`);
  const real = fs.realpathSync(file);
  const inside = [at('assets'), jobFile(id)].some((d) => fs.existsSync(d) && real.startsWith(fs.realpathSync(d) + path.sep));
  if (!inside || !/\.(png|jpe?g|webp|mp4|mov|webm)$/i.test(real)) throw new Error(`Visual files must be images or videos inside assets/: ${rel}`);
  return real;
}

/** The look used longest ago. */
function nextLook(id) {
  const last = new Map();
  listJobs().filter((j) => j.id !== id && Number.isInteger(j.look)).forEach((j, i) => { if (!last.has(j.look)) last.set(j.look, i); });
  return [0, 1, 2, 3, 4, 5].sort((a, b) => (last.get(b) ?? 1e9) - (last.get(a) ?? 1e9) || a - b)[0];
}

export function sceneSeconds(voice) {
  const starts = voice.scenes.map((s, i) => (i ? LEAD + voice.chars[s.start][0] - 0.08 : 0));
  return starts.map((s, i) => (starts[i + 1] ?? voice.duration + LEAD + TAIL) - s);
}

/** Pictures change with the words. Only one that would stay very long gets a new camera angle. */
const HOLD = 8 * FPS;
export function cuts(shot) {
  if (!['photo', 'scene', 'app', 'stage'].includes(shot.visual.type) || shot.frames <= HOLD) return [shot];
  const n = Math.ceil(shot.frames / HOLD);
  return Array.from({ length: n }, (_, k) => { const a = Math.round((shot.frames * k) / n), b = Math.round((shot.frames * (k + 1)) / n); return { ...shot, from: shot.from + a, frames: b - a, ...(k && { cont: true }), visual: { ...shot.visual, cut: k, offset: a, ...(shot.visual.type === 'stage' && k % 2 && { cam: shot.visual.cam === 'near' ? 'wide' : 'near' }) } }; });
}

export function buildTimeline(job, script, voice, clips = {}) {
  const warnings = [];
  const pub = jobFile(job.id, '.public');
  fs.rmSync(pub, { recursive: true, force: true });
  fs.mkdirSync(pub, { recursive: true });
  let n = 0;
  const publish = (file) => { const name = `${n++}${path.extname(file).toLowerCase()}`; fs.copyFileSync(file, path.join(pub, name)); return name; };

  ensureSounds();
  const lens = sceneSeconds(voice);
  const starts = lens.reduce((a, l) => [...a, a.at(-1) + l], [0]).map((s) => Math.round(s * FPS));
  const f = (sec) => Math.round((sec + LEAD) * FPS);

  const picture = (key, what, i) => {
    const c = clips[key];
    if (c && !c.missing) return c;
    warnings.push(`Scene ${i + 1} has no picture for "${what.split(';')[0]}": ${c?.missing ?? 'not fetched'}`);
    return null;
  };
  const still = (c) => { const file = jobFile(job.id, c.file), soft = softOf(file); return { src: publish(file), ratio: c.ratio ?? 1.5, ...(fs.existsSync(soft) && { soft: publish(soft) }) }; };
  // No real picture: a drawn scene about the same thing, never an empty frame.
  const instead = (query, i) => { const v = restyle({ scenes: [{ narration: script.scenes[i].narration, visual: { type: 'photo', query } }] }, 'animation').scenes[0].visual; return { type: 'scene', ...drawnScene(v.name, i % 14) }; };
  const cast = new Map(); // each picture of a character is copied once
  const person = ({ who, look, ...a }) => { const all = readJSON(jobFile(job.id, 'cast.json'), {}), c = all[who]; if (!c) throw new Error('A character of this story is missing. Write the story again.'); const id = look && c.looks.includes(look) ? look : c.looks[0]; if (!cast.has(id)) cast.set(id, { src: publish(jobFile(job.id, 'cast', `${id}.png`)), info: readJSON(jobFile(job.id, 'cast', `${id}.json`)), ...(fs.existsSync(jobFile(job.id, 'cast', `${id}.glb`)) && { id, model: publish(jobFile(job.id, 'cast', `${id}.glb`)) }) }); const { posed, wear, ...rest } = a; return { ...rest, ...(posed && { act: a.say ? 'talk' : 'idle' }), name: c.name, puppet: { ...cast.get(id), size: c.size, ...(wear && { wear }) } }; };
  const backs = new Map(), backdrop = (id) => { if (!backs.has(id)) backs.set(id, publish(jobFile(job.id, 'cast', `${id}.jpg`))); return backs.get(id); };
  const resolve = (visual, key, i, from, when) => {
    if (visual.type === 'stage') return { ...visual, ...(visual.back && { back: backdrop(visual.back) }), actors: visual.actors.map(person), clock: from / FPS };
    if (visual.type === 'photos') {
      const tiles = visual.items.map((t, m) => ({ c: picture(`${key}.${m}`, t.query, i), label: t.label ?? '', at: Math.max(0, (t.on ? when(t.on) ?? from : from) - from) })).filter((t) => t.c);
      if (tiles.length) tiles[0].at = 0; // the first is there from the start: never an empty screen
      return tiles.length ? { type: 'grid', tiles: tiles.map(({ c, ...t }) => ({ ...t, ...still(c), ...(c.plain && { plain: true }) })) } : instead(visual.items[0].query, i);
    }
    if (visual.type === 'app') {
      const c = picture(key, visual.name, i);
      if (!c) return instead(visual.name, i);
      if (c.photo) return { type: 'photo', ...still(c) };
      return { type: 'app', name: visual.name, plain: Boolean(c.plain), src: publish(jobFile(job.id, c.file)), icon: c.icon ? publish(jobFile(job.id, c.icon)) : null };
    }
    if (visual.type === 'scene') return { type: 'scene', ...drawnScene(visual.name, visual.cast ?? 0) };
    if (visual.type === 'scenes') return { type: 'grid', tiles: visual.items.map((t, m) => ({ label: t.label ?? '', at: m === 0 ? 0 : Math.max(0, (t.on ? when(t.on) ?? from : from) - from), scene: drawnScene(t.name, t.cast ?? 0) })) };
    if (visual.type === 'stock' || visual.type === 'photo') {
      const c = picture(key, visual.query, i);
      if (!c) visual = instead(visual.query, i);
      else if (c.photo) visual = { type: 'photo', ...still(c) };
      else visual = { type: 'video', src: publish(jobFile(job.id, c.file)), seconds: c.seconds };
    } else if (visual.type === 'file' || visual.type === 'screen') {
      const src = safeAsset(job.id, visual.path);
      const movie = /\.(mp4|mov|webm)$/i.test(src);
      visual = { ...visual, type: visual.type === 'screen' ? 'screen' : movie ? 'video' : 'image', src: publish(src) };
    } else if (visual.type === 'icons') {
      visual = { ...visual, svgs: visual.names.map((x) => icon(x, warnings)) };
    }
    return visual;
  };

  // A shot starts just before its words are spoken. Very short ones are skipped.
  const shots = [];
  const scenes = script.scenes.map((s, i) => {
    const said = voice.scenes[i], end = starts[i + 1];
    const when = (words) => {
      const n = said.display.indexOf(words);
      if (n < 0) return null;
      const [a] = spokenRange(said.pieces, n, n + 1);
      return f(voice.chars[said.start + a][0]) - 4;
    };
    const list = shotsOf(s), mine = [];
    list.forEach((x, k) => {
      const at = k ? when(x.on ?? '\u0000') ?? Math.round(starts[i] + ((end - starts[i]) * k) / list.length) : starts[i];
      const early = mine.length && at - mine.at(-1).from < 24;
      if (k && (early || end - at < 24)) return;
      mine.push({ from: at, scene: i, title: x.label || s.on_screen, x, key: s.shots?.length ? `${i}.${k}` : `${i}` });
    });
    mine.forEach((m, k) => { m.frames = (mine[k + 1]?.from ?? end) - m.from; });
    const first = shots.length;
    for (const { x, key, ...m } of mine) shots.push(...cuts({ ...m, key, visual: { ...resolve(x.visual, key, i, m.from, when), ...(x.visual.type === 'stage' && { length: m.frames }) } }));
    return { n: i, from: starts[i], frames: end - starts[i], beat: s.beat, title: s.on_screen, visual: shots[first].visual };
  });

  const captions = voice.scenes.flatMap((s, i) => {
    const group = pages(sceneWords(s, voice.chars), script.caption_style);
    return group.map((p, k) => ({
      from: f(p[0].from),
      // Words leave a second after they are said when nothing follows soon.
      to: k + 1 < group.length ? (group[k + 1][0].from - p.at(-1).to > 2.5 ? f(p.at(-1).to + 1) : f(group[k + 1][0].from)) : Math.min(f(p.at(-1).to) + 6, starts[i + 1]),
      words: p.map((w) => ({ text: w.text, from: f(w.from), to: Math.max(f(w.to), f(w.from) + 1) })),
    }));
  });

  // Each style films the story in its own way; the mix gives every line a style of its own.
  const skin = skinOf(job.style), format = Boolean(skin);
  if (format) {
    const mix = skin === 'combine' ? mixOf(scenes.map((s) => ({ ...s, more: shots.filter((x) => x.scene === s.n).slice(1).map((x) => x.visual) })), FPS) : null;
    for (const s of shots) { s.mark = iconMark(s.visual); if (mix) s.skin = mix[s.scene]; }
  }
  const sfx = format ? soundsOf(shots, scenes, (s) => s.skin ?? skin) : shots.slice(1).filter((s) => !s.cont && !s.visual.same).map((s) => ({ name: 'whoosh', at: Math.max(0, s.from - 5), volume: scenes.some((x) => x.from === s.from) ? 0.2 : 0.1 }));
  if (!format) for (const s of shots) for (const t of s.visual.tiles ?? []) sfx.push({ name: 'pop', at: s.from + t.at + 4, volume: 0.2 });
  if (!format) for (const s of shots) if (s.visual.type === 'icons' || s.visual.items) (s.visual.names ?? s.visual.items).slice(0, 5).forEach((_, k) => sfx.push({ name: 'pop', at: s.from + 8 + k * 14, volume: 0.2 }));
  sfx.push({ name: 'chime', at: scenes.at(-1).from + 6, volume: 0.25 });
  const sounds = Object.fromEntries([...new Set(sfx.map((s) => s.name))].map((name) => [name, publish(at('brand/sfx', `${name}.wav`))]));

  const tracks = musicTracks(), usual = tracks.filter((f) => !/bed-(?:blocks|space)/.test(f)); // those two belong to styles of their own
  const music = job.music && tracks.includes(job.music) ? job.music : musicFor(shots.find((x) => x.skin)?.skin ?? skin, tracks) ?? usual[listJobs().filter((j) => j.id !== job.id).length % usual.length];
  const photos = fs.existsSync(at('brand/photos')) ? fs.readdirSync(at('brand/photos')).filter((x) => /\.(png|webp)$/i.test(x)).sort() : [];
  const cover = { style: 0, photo: 0, ...script.cover, ...(plainCover(script) && hooksOf(script)[0]), ...job.cover };
  const { name, tagline, ...own } = channel(), handle = job.brand ?? own.handle;


  const timeline = {
    fps: FPS, frames: starts.at(-1), look: script.look ?? job.look ?? nextLook(job.id), demo: job.demo, ...((isThree(job.style) || [...cast.values()].some((c) => c.model)) && { three: true }), ...(format && { skin, format: 1 }),
    channel: { name, handle, tagline }, scenes, shots, captions, captionStyle: script.caption_style ?? 'normal', ...(captionLook(job.captionLook) && { captionLook: job.captionLook }),
    ...(job.refs?.length && { refs: refsLine(job.refs, script.language) }),
    voice: publish(jobFile(job.id, 'voice.mp3')), voiceFrom: Math.round(LEAD * FPS),
    music: { src: publish(at(music)), volume: 0.13 }, musicFile: music,
    sfx: sfx.map((s) => ({ ...s, src: sounds[s.name] })),
    cover: {
      title: cover.title, subtitle: cover.subtitle, style: cover.style % 3, svg: icon(cover.icon ?? 'bulb', warnings),
      mark: markOf(cover.title), danger: isDanger(cover.subtitle ?? ''),
      back: null, scene: null,
      photo: photos.length ? publish(at('brand/photos', photos[cover.photo % photos.length])) : null,
      logo: cover.logo ? publish(safeAsset(job.id, cover.logo)) : null,
    },
    warnings,
  };
  coverArt(timeline, job.cover?.pic);
  writeJSON(jobFile(job.id, 'timeline.json'), timeline);
  return timeline;
}
