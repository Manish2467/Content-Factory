// The animation skills: short ready-made scenes whose words and colours can be changed. Everything runs on this computer.
// The scenes are the unchanged files in skills/animation-skills. A copy is filled in here, given Nepali letters, and played frame by frame.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { at, env } from './config.js';
import { SKILLS } from './skill-list.js';
import { duration, readJSON, writeFile, writeJSON } from './util.js';

export { SKILLS };
const FPS = 30, HOLD = 5;
const HOME = () => at('skills/animation-skills'), LIB = () => at('skills/animation-lib');
export const clipsDir = () => at('.cache/skill-clips');
const KEY = /^[a-f0-9]{16}$/;
const letters = (s) => [...new Intl.Segmenter('ne', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
const digits = (v) => String(v ?? '').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
const own = (o, k) => Object.hasOwn(o, k);
export const skillOf = (id) => { if (!own(SKILLS, id)) throw new Error('Choose a skill from the list'); return SKILLS[id]; };

const read = (spec, key) => key.split('.').reduce((x, k) => x?.[k], spec);
const put = (spec, key, v) => { const all = key.split('.'), last = all.pop(); all.reduce((x, k) => x[k], spec)[last] = v; };

/** What the boxes on the page start with. */
export const startValues = (id) => Object.fromEntries((skillOf(id).fields ?? []).map((f) => [f.key, f.key === 'commas' ? 'np' : read(SKILLS[id].spec, f.key)]));

/** Checks what was typed and turns it into the scene's own settings. Boxes left out keep their first words. */
export function readSkill(id, values = {}, hold = 0) {
  const skill = skillOf(id);
  if (skill.finished) throw new Error(`${skill.name} is a finished video. Its words cannot be changed.`);
  const spec = structuredClone(skill.spec), extra = Number(digits(hold));
  if (!(extra >= 0 && extra <= HOLD)) throw new Error(`Hold the last picture for 0 to ${HOLD} seconds`);
  for (const f of skill.fields) {
    if (!own(values, f.key)) { if (f.key === 'commas') spec.commas = 'np'; continue; }
    const raw = values[f.key], bad = (why) => { throw new Error(`${f.label}: ${why}`); };
    const line = (v, max) => {
      const x = String(v ?? '').normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' '), y = f.trim === false ? x : x.replace(/\s+/g, ' ').trim();
      if (letters(y).length > max) bad(`use ${max} letters or fewer`);
      if (f.letters === 'plain' && !/^[A-Za-z0-9 .!?+=-]*$/.test(y)) bad('this sign can only draw English letters and digits');
      return y;
    };
    const many = (v) => (Array.isArray(v) ? v : String(v ?? '').split(/[,\n]/)).map((x) => String(x).trim()).filter(Boolean);
    const count = (v) => { const x = digits(v).replace(/(?<=\d),(?=\d)/g, '').trim(); return x === '' ? NaN : Number(x); };
    let v;
    if (f.type === 'check') v = raw === true;
    else if (f.type === 'color') { v = String(raw); if (!/^#[0-9a-f]{6}$/i.test(v)) bad('choose a colour'); }
    else if (f.type === 'choice') { v = String(raw); if (!own(f.options, v)) bad('choose one from the list'); }
    else if (f.type === 'number') { v = count(raw); if (!(v >= f.min && v <= f.most) || (f.whole && !Number.isInteger(v))) bad(`write a ${f.whole ? 'whole ' : ''}number from ${f.min.toLocaleString('en-IN')} to ${f.most.toLocaleString('en-IN')}`); }
    else if (f.type === 'numbers') { v = many(raw).map(count); if (v.length < f.min || v.length > f.most) bad(`write ${f.min} to ${f.most} numbers, with a comma after each`); if (!v.every((x) => x >= 0 && Number.isFinite(x)) || !Math.max(...v)) bad('use numbers of 0 or more, and at least one above 0'); if (!v.at(-1)) bad('the last number must be above 0'); }
    else if (f.type === 'words') { v = many(raw).map((x) => line(x, f.max)); if (v.length > f.most) bad(`at most ${f.most}`); }
    else if (f.type === 'several') { v = [...new Set(many(raw))]; if (!v.every((x) => own(f.options, x)) || v.length < f.min) bad(`choose at least ${f.min}`); }
    else { v = line(raw, f.max); if (!v && !f.empty) bad('write something here'); }
    if (f.key === 'commas') spec.commas = v; else put(spec, f.key, v);
  }
  for (const k of ['lines', 'title', 'board']) if (Array.isArray(spec[k])) while (spec[k].length > 1 && !spec[k].at(-1)) spec[k].pop(); // an empty last line is no line
  if (id === 'graph') { if (spec.labels.length && spec.labels.length !== spec.values.length) throw new Error(`Words under the line: write one for each number (${spec.values.length}), or leave the box empty`); if (!Number.isInteger(spec.final)) spec.decimals = 1; }
  if (id === 'vox' && spec.highlight && !spec.title.some((x) => x.includes(spec.highlight))) throw new Error('Word to mark: write it exactly as in the headline, or leave the box empty');
  if (id === 'ps2' && (spec.prompt.match(/[✕○□△]/g) ?? []).length > 1) throw new Error('Button line: use only one of ✕ ○ □ △');
  if (id === 'anthropic' && spec.worlds.at(-1) === 'ice') throw new Error('Worlds: the last one holds your title, and Ice is too pale for it. End on another world.');
  return { spec, seconds: skill.seconds(spec) + extra };
}

// --- the scene as a page ---------------------------------------------------------------
const FONTS = { Inter: [500, 600, 700], 'Inter Tight': [700], JB: [500], Poppins: [400, 500, 600], Newsreader: [500], 'Archivo Black': [400], Pixelify: [700], Montserrat: [800] };
const near = (w, name) => (name === 'Archivo Black' ? 800 : w <= 400 ? 400 : w < 700 ? 600 : 800); // the Mukta that looks closest
const muktaDir = () => path.join(path.dirname(createRequire(import.meta.url).resolve('@fontsource/mukta/package.json')), 'files');
/** The scenes' own fonts have no Nepali letters. Mukta joins each of them, for those letters only. */
const nepali = () => Object.entries(FONTS).flatMap(([name, list]) => list.map((w) => `@font-face{font-family:'${name}';font-weight:${w};src:url(fonts/mukta-devanagari-${near(w, name)}-normal.woff2) format('woff2');unicode-range:U+0900-097F,U+200C-200D,U+20B9,U+25CC,U+A8E0-A8FF}`)).join('\n');

// Says when the scene is ready, and moves it to a moment. Fonts come first, because some scenes measure or paint their words once.
const DRIVER = `<script>
(() => {
  const add = window.addEventListener; let ready = false, tls;
  window.addEventListener = function (type, ...x) { if (type === 'hf-seek') setTimeout(() => { ready = true; }); return add.call(this, type, ...x); };
  Object.defineProperty(window, '__timelines', { configurable: true, get: () => tls, set: (v) => { tls = v; setTimeout(() => { ready = true; }); } });
  window.cfFonts = () => Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  window.cfReady = () => ready;
  window.cfSeek = (time) => { for (const t of Object.values(tls ?? {})) { t.pause(); t.totalTime(time, false); } window.dispatchEvent(new CustomEvent('hf-seek', { detail: { time } })); };
  const broke = (m) => { window.cfError = String(m); if (parent !== window) parent.postMessage({ skill: 'error' }, location.origin); };
  window.onerror = broke; add.call(window, 'unhandledrejection', (e) => broke(e.reason?.message ?? e.reason));
  if (!location.search.includes('play')) return;
  const go = () => { if (!ready) return setTimeout(go, 50); parent.postMessage({ skill: 'ready' }, location.origin); const long = Number(document.getElementById('root').dataset.duration), from = performance.now(); let last = -1;
    const step = (now) => { const f = Math.floor((((now - from) / 1000) % (long + 0.8)) * ${FPS}); const g = Math.min(f, Math.round(long * ${FPS}) - 1); if (g !== last) window.cfSeek((last = g) / ${FPS}); requestAnimationFrame(step); }; requestAnimationFrame(step); };
  go();
})();
</script>`;

/** The filled-in page. The scene itself is changed only where its letters or commas would come out wrong. */
export function scenePage(id, { spec, seconds, lifted }) {
  let html = fs.readFileSync(path.join(HOME(), 'skills', id, 'template.html'), 'utf8');
  const swap = (from, to) => { if (!html.includes(from)) throw new Error(`The ${SKILLS[id].name} skill has changed and needs a check`); html = html.replace(from, () => to); };
  const { commas, ...own } = spec, world = SKILLS[id].world && { world: readJSON(path.join(HOME(), 'skills', id, SKILLS[id].world)) };
  if (commas === 'np') swap("toLocaleString('en-US'", "toLocaleString('en-IN'");
  const [moved, ...changes] = (lifted && SKILLS[id].lift) || ['']; for (const x of changes) swap(...x); // inside a video its own words make room for the captions
  if (id === 'minecraft') swap('for (const ch of CAP1)', "for (const { segment: ch } of new Intl.Segmenter('ne', { granularity: 'grapheme' }).segment(CAP1))"); // letters drop in one by one: a Nepali letter keeps its signs
  html = html.replace(/<script type="module">/g, () => '<script type="module">await window.cfFonts();\n').replace(/<script>(?=\s*(?:\(|const|\/\*[^]*?const SPEC))/g, () => '<script type="module">await window.cfFonts();\n');
  html = html.replace('</style>', () => `${nepali()}\n${moved}\n</style>\n${DRIVER}`);
  return html.replace('__SPEC__', () => JSON.stringify({ ...own, ...world }).replace(/</g, '\\u003c')).replaceAll('__DURATION__', seconds.toFixed(3));
}

const link = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); try { fs.linkSync(from, to); } catch { if (!fs.existsSync(to)) fs.copyFileSync(from, to); } };
const VERSION = 2; // goes up when the page around the scenes changes
/** Every change of a word makes a new folder of links. Only the newest are kept. */
function tidy(now) {
  const home = path.join(clipsDir(), 'scenes'), old = fs.readdirSync(home).filter((k) => k !== now && !making.has(k)).map((k) => [k, fs.statSync(path.join(home, k)).mtimeMs]).sort((a, b) => b[1] - a[1]).slice(40);
  for (const [k] of old) fs.rmSync(path.join(home, k), { recursive: true, force: true });
}
/** Writes the page and what it needs into a folder of its own, named after its settings. */
export function prepareSkill(id, values, hold, lifted = false) {
  const made = { ...readSkill(id, values, hold), ...(lifted && SKILLS[id].lift && { lifted }) }, key = createHash('sha1').update(JSON.stringify([VERSION, id, made, lifted ? SKILLS[id].lift : null])).digest('hex').slice(0, 16), dir = path.join(clipsDir(), 'scenes', key, 'scene');
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    for (const f of fs.readdirSync(path.join(HOME(), 'kit/fonts'))) if (f.endsWith('.woff2')) link(path.join(HOME(), 'kit/fonts', f), path.join(dir, 'fonts', f));
    for (const w of [400, 600, 800]) link(path.join(muktaDir(), `mukta-devanagari-${w}-normal.woff2`), path.join(dir, 'fonts', `mukta-devanagari-${w}-normal.woff2`));
    if (SKILLS[id].three) { link(path.join(LIB(), 'three.module.js'), path.join(dir, 'vendor/three/three.module.js')); for (const f of ['environments/RoomEnvironment.js', 'geometries/RoundedBoxGeometry.js', 'utils/BufferGeometryUtils.js']) link(path.join(LIB(), 'addons', f), path.join(dir, 'vendor/three/addons', f)); }
    else link(path.join(LIB(), 'gsap.min.js'), path.join(dir, 'vendor/gsap.min.js'));
    writeFile(path.join(dir, 'index.html'), scenePage(id, made));
  }
  tidy(key);
  return { key, id, ...made };
}
/** A file of a prepared scene, for the live look on the page. */
export function sceneFile(key, parts) {
  if (!KEY.test(key) || !parts.length || !parts.every((x) => /^[\w-][\w.-]*$/.test(x))) throw new Error('No such file');
  return path.join(clipsDir(), 'scenes', key, 'scene', ...parts);
}

// --- making the clip -------------------------------------------------------------------
async function open(key, seconds) {
  const serveUrl = await bundle({ entryPoint: at('render/skill.jsx'), publicDir: path.join(clipsDir(), 'scenes', key), onProgress: () => {} });
  const base = { serveUrl, inputProps: { frames: Math.round(seconds * FPS) }, browserExecutable: env('BROWSER_EXECUTABLE') || null, logLevel: 'error', chromiumOptions: { gl: 'angle' }, timeoutInMilliseconds: 90_000 };
  return { base, composition: await selectComposition({ ...base, id: 'Skill' }), close: () => fs.rmSync(serveUrl, { recursive: true, force: true }) };
}
export async function renderSkill({ key, seconds }, out, { onProgress = () => {}, crf = 16, scale = 1 } = {}) {
  const { base, composition, close } = await open(key, seconds), part = `${out}.part.mp4`;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try { let last = -1; await renderMedia({ ...base, composition, codec: 'h264', outputLocation: part, crf, scale, concurrency: 3, muted: true, imageFormat: 'jpeg', jpegQuality: 95, pixelFormat: 'yuv420p', overwrite: true, onProgress: ({ progress }) => { const p = Math.floor(progress * 100); if (p !== last) onProgress((last = p)); } }); fs.renameSync(part, out); }
  finally { fs.rmSync(part, { force: true }); close(); }
  return out;
}
export async function skillStills({ key, seconds }, times, out) {
  const { base, composition, close } = await open(key, seconds);
  try { for (const t of times) await renderStill({ ...base, composition, frame: Math.min(Math.round(t * FPS), composition.durationInFrames - 1), output: out(t), imageFormat: 'jpeg', jpegQuality: 92, overwrite: true }); } finally { close(); }
}

// --- clips the owner made ----------------------------------------------------------------
const clipAt = (key, end) => { if (!KEY.test(key)) throw new Error('No such clip'); return path.join(clipsDir(), 'clips', `${key}.${end}`); };
export const skillClip = (key) => { const f = clipAt(key, 'mp4'); if (!fs.existsSync(f)) throw new Error('That clip is no longer there'); return f; };
const making = new Map(); // key -> { name, progress, error, work }
let turn = Promise.resolve(); // one at a time: each one needs a browser
/** Makes the clip in full quality, or gives the one made before from the same words. */
export function makeSkill(id, values, hold, { onProgress = () => {}, render = renderSkill, lifted = false } = {}) {
  const p = prepareSkill(id, values, hold, lifted), out = clipAt(p.key, 'mp4'), now = making.get(p.key);
  if (fs.existsSync(out) && fs.existsSync(clipAt(p.key, 'json'))) return { key: p.key, seconds: p.seconds, work: Promise.resolve(out) };
  if (now && !now.error) return { key: p.key, seconds: p.seconds, work: now.work };
  const mine = { name: SKILLS[id].name, progress: 0, error: null };
  mine.work = turn.catch(() => {}).then(async () => {
    try { await render(p, out, { onProgress: (n) => { mine.progress = n; onProgress(n); } }); writeJSON(clipAt(p.key, 'json'), { id, values, hold: Number(hold) || 0, ...(lifted && { inside: true }), seconds: p.seconds, made: new Date().toISOString() }); making.delete(p.key); return out; }
    catch (e) { console.error(`skill ${id}: ${e.message}`); mine.error = 'The clip could not be made. Try again.'; throw e; }
  });
  turn = mine.work; mine.work.catch(() => {});
  making.set(p.key, mine);
  return { key: p.key, seconds: p.seconds, work: mine.work };
}
export function removeSkillClip(key) { skillClip(key); fs.rmSync(clipAt(key, 'mp4')); fs.rmSync(clipAt(key, 'json'), { force: true }); }
export function skillClips() {
  const dir = path.join(clipsDir(), 'clips'), list = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[a-f0-9]{16}\.json$/.test(f)).map((f) => ({ key: f.slice(0, 16), ...readJSON(path.join(dir, f), {}) })).filter((x) => own(SKILLS, x.id) && !x.inside && fs.existsSync(clipAt(x.key, 'mp4'))) : [];
  return { clips: list.sort((a, b) => b.made.localeCompare(a.made)).map((x) => ({ ...x, name: SKILLS[x.id].name })), making: [...making].map(([key, x]) => ({ key, name: x.name, progress: x.progress, error: x.error })) };
}
export const previewFile = (id) => { skillOf(id); return at('skills/previews', `${id}.mp4`); };
/** Everything the page needs to draw the list. */
export const skillList = () => Object.entries(SKILLS).map(([id, { name, group, about, finished, fields, seconds, spec, unseen }]) => ({ id, name, group, about, ...(unseen && { unseen }), ...(finished ? { finished } : { fields, start: startValues(id), seconds: seconds(spec) }) }));

// --- inside a video ------------------------------------------------------------------------
/** What a video keeps about its opening clip: checked, and small enough to save. */
export function readUse(raw) {
  if (!raw?.skill) return null;
  const values = raw.values && typeof raw.values === 'object' ? raw.values : {}; readSkill(raw.skill, values, raw.hold);
  const keys = new Set(SKILLS[raw.skill].fields.map((f) => f.key));
  return { skill: raw.skill, values: Object.fromEntries(Object.entries(values).filter(([k]) => keys.has(k))), hold: Number(digits(raw.hold)) || 0 };
}
/** Where an opening clip ends: at a change of picture near its length, so no picture is cut to a scrap. */
export function openingEnd(shots, frames, length) {
  const ends = shots.map((s) => s.from).filter((x) => x >= frames * 0.8 && x <= frames * 1.4);
  return Math.min(length, ends.length ? ends.reduce((a, b) => (Math.abs(b - frames) < Math.abs(a - frames) ? b : a)) : frames);
}
/** The clip as a file of this video, ready to be shown. */
export async function useSkill(use, folder, name, options) {
  const made = makeSkill(use.skill, use.values, use.hold, { ...options, lifted: true });
  await made.work.catch(() => { throw new Error(`The ${SKILLS[use.skill].name} clip could not be made. Try again, or take it out.`); });
  fs.mkdirSync(folder, { recursive: true }); fs.copyFileSync(skillClip(made.key), path.join(folder, name));
  return { type: 'skill', src: name, name: SKILLS[use.skill].name, seconds: await duration(skillClip(made.key)), light: Boolean(SKILLS[use.skill].light?.(readSkill(use.skill, use.values, use.hold).spec)) };
}
