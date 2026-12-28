// The owner's own pictures: a folder that is sorted on this computer, with no internet, and used before anything from the web.
// Three things say what a picture shows, in this order: its name or folder (or words typed in the dashboard),
// writing inside it, and what the Mac recognises. The files themselves are never moved, changed or deleted.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, at, env, stateDir } from './config.js';
import { readJSON, run, writeJSON } from './util.js';
import { CONCEPTS, LOCAL, bare, conceptFor, norm, queryFor } from './lexicon.js';
import { appsIn } from './apps.js';
import { moveFile, slash } from './platform.js';
import { soften, softOf } from './photos.js';
import { GIVEN, SURNAMES } from './context.js';

export const picturesDir = () => env('CF_PICTURES_DIR', env('CF_STATE_DIR') ? path.join(stateDir(), 'pictures') : at('pictures'));
const indexFile = () => path.join(stateDir(), 'pictures.json');
const copies = () => path.join(stateDir(), 'picture-copies');
const KINDS = /\.(jpe?g|png|webp|heic|heif|gif|tiff?|bmp|avif)$/i;
const MAX = 5000, BATCH = 10;
// Sexual pictures are never put in a video.
export const NEVER = /\b(?:porn\w*|xxx|nsfw|nudes?|nudity|naked|sex|sexy|erotic\w*|hentai|onlyfans|topless)\b|नग्न|अश्लील|यौन/iu;

// What the Mac recognises -> the English label of a topic in lexicon.js. The most telling first.
const SEES = Object.fromEntries(`Baby:baby diaper crib|Children:child|Hospital:hospital stretcher|Doctor:stethoscope lab_coat|Medicine:medicine syringe|Fever:thermometer|Clean hands:washbasin bathroom_faucet|Bath:bath jacuzzi|Clothes:clothesline closet jacket jeans|Sleep:bed bedding|Himalayas:mountain|Mountains:mountain canyon|Hills:hill|Forest:forest|Farming:farm agriculture rice_field orchard tractor|Terai:rice_field|Food:food rice curry vegetable fruit|Kitchen:kitchen kitchen_room cookware pot_cooking|Water:drinking_glass river waterfall lake|Tea:tea_drink teapot coffee|Phone:phone|Computer:laptop computer computer_monitor|IT:circuit_board computer|Camera:camera|Video:tripod camera|Internet:computer_tower computer|Servers:circuit_board|Solar:solar_panel|Electricity:pylon light_bulb|Construction:crane_construction hardhat|Engineer:hardhat|Industry:smokestack forklift|Training:toolbox hammer|Skills:toolbox hammer|Automobile:garage tire|Cars:car automobile|Road:road street traffic_light crosswalk|Bus:bus|Train:train train_real train_station railroad|Flight:airplane aircraft|Airport:airport|Abroad:airport airplane|Passport:passport|Travel:hiking luggage backpack suitcase|Money:money currency coin|Bank:atm|Savings:piggybank coin|Company:cubicle skyscraper desk office_supplies|School:classroom chalkboard|Teacher:classroom chalkboard|Studying:library book|Books:book bookshelf library|Certificate:graduation|Application:document receipt|Home:house_single|Room:living_room bedroom interior_room|Market:storefront interior_shop shopping_cart|Sport:soccer sport|Cricket:cricket_sport|Music:music musical_instrument guitar singer|Rain:umbrella storm|Winter:snow blizzard snowman|Time:clock timepiece|Culture:dancing ceremony rangoli|First step:stairs`.split('|').map((r) => { const [k, v] = r.split(':'); return [k, v.split(' ')]; }));
// Broad groups for pictures that fit no topic.
const BROAD = [['Animals', ['animal', 'mammal', 'bird', 'insect', 'fish']], ['People', ['people', 'adult', 'teen', 'crowd']], ['Papers and screens', ['document', 'printed_page', 'screenshot', 'diagram', 'chart', 'illustrations']], ['Places', ['outdoor', 'land', 'building', 'structure', 'interior_room']], ['Things', ['machine', 'tool', 'furniture', 'container', 'consumer_electronics', 'material']]];
// Words in a file name that say nothing about the picture.
const NOISE = new Set('img image images dsc dscn dcim pxl photo photos pic picture pictures screenshot screen shot whatsapp wa mvimg copy final new edited edit untitled download downloads snapchat messenger received fb jpg jpeg png webp heic the and for with from at of on in my am pm raw reference references ref फोटो तस्बिर'.split(' '));

const conceptByQuery = new Map([...CONCEPTS.map((c) => [c.query, c]), ...CONCEPTS.filter((c) => LOCAL[c.en]).map((c) => [queryFor(c, true), c])]);
const parts = (text) => String(text ?? '').match(/[\p{L}\p{M}]+/gu) ?? [];
export const wordsOf = (text) => [...new Set(parts(text).filter((w) => w.length > 1 && !NOISE.has(w.toLowerCase())))];
// A name in English letters matches the Nepali word it sounds like: momo is मोमो, aama is आमा, chatpate is चटपटे.
const LETTER = Object.fromEntries('क k ख k ग g घ g ङ n च c छ c ज j झ j ञ n ट t ठ t ड d ढ d ण n त t थ t द d ध d न n प p फ f ब b भ b म m य y र r ल l व b श s ष s स s ह h'.split(' ').reduce((o, x, i, a) => (i % 2 ? o : [...o, [x, a[i + 1]]]), []));
const VOWEL = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri', 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ं': 'n', 'ँ': 'n', '्': '' };
const isNepali = (w) => /[\u0900-\u097f]/.test(w);
function sound(w) {
  if (!isNepali(w)) return w.toLowerCase().replace(/chh?/g, 'c').replace(/sh/g, 's').replace(/ph/g, 'f').replace(/([kgjtdb])h/g, '$1').replace(/[wv]/g, 'b').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1');
  const c = [...w.normalize('NFC')];
  return c.map((x, i) => (LETTER[x] ? LETTER[x] + (i === c.length - 1 || VOWEL[c[i + 1]] !== undefined && !/[अ-औ]/.test(c[i + 1]) && !/[ंँ]/.test(c[i + 1]) ? '' : 'a') : VOWEL[x] ?? '')).join('').replace(/(.)\1+/g, '$1');
}
function soundsSame(a, b) {
  if (isNepali(a) === isNepali(b)) return false;
  const [x, y] = [sound(a), sound(b)], [p, q] = [x, y].map((s) => s.replace(/a/g, ''));
  return (x === y && (x.length > 3 || x.replace(/[^aeiou]/g, '').length > 1)) || (p === q && p.length > 3);
}
const same = (a, b) => a === b || (a.length > 3 && /^[a-z]+$/.test(a) && a.replace(/e?s$/, '') === b.replace(/e?s$/, '')) || soundsSame(a, b);
/** The words of a picture, with the app or brand they name: इसेवा is also eSewa. */
const known = (words) => [...new Set([...words, ...appsIn(words.join(' ')).map((a) => a.name)].map(bare))];

let helper;
/** Built once from tools/look.swift. Null when this computer cannot; names and folders still work then. */
async function tool() {
  if (helper !== undefined) return helper;
  if (process.platform !== 'darwin') return (helper = null);
  const src = path.join(ROOT, 'tools/look.swift'), out = at('.cache', `look-${createHash('sha1').update(fs.readFileSync(src)).digest('hex').slice(0, 10)}`);
  try {
    if (!fs.existsSync(out)) { fs.mkdirSync(at('.cache'), { recursive: true }); const tmp = `${out}.${process.pid}.tmp`; await run('swiftc', ['-O', src, '-o', tmp]); moveFile(tmp, out); }
    return (helper = out);
  } catch { return (helper = null); }
}

function files(dir, base = dir, out = []) {
  for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
    if (e.name.startsWith('.') || out.length >= MAX) continue; // links are not followed
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files(full, base, out); else if (e.isFile() && KINDS.test(e.name)) out.push(slash(path.relative(base, full)));
  }
  return out;
}

const load = () => ({ files: {}, pictures: {}, edits: {}, ...readJSON(indexFile(), {}) });
export const progress = { busy: false, done: 0, of: 0 };
let running = null;
/** Looks at new and changed pictures. Those seen before are not looked at again. */
export function sortPictures() { return (running ??= sort().finally(() => { running = null; progress.busy = false; })); }

async function sort() {
  const dir = picturesDir(), all = files(dir), index = load(), stamp = (f) => { const s = fs.statSync(path.join(dir, f)); return `${s.size}-${Math.round(s.mtimeMs)}`; };
  const now = {}, todo = [], first = new Map();
  for (const f of all) {
    const s = stamp(f), old = index.files[f];
    if (old?.stamp === s && index.pictures[old.id]) { now[f] = old; continue; }
    const id = createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 16);
    now[f] = { id, stamp: s };
    if (!index.pictures[id] && !first.has(id)) { first.set(id, f); todo.push({ f, id }); }
  }
  const save = () => {
    const used = new Set(Object.values(now).map((x) => x.id));
    for (const id of Object.keys(index.pictures)) if (!used.has(id)) { delete index.pictures[id]; for (const c of [copyOf(id), softOf(copyOf(id))]) fs.rmSync(c, { force: true }); }
    index.files = Object.fromEntries(Object.entries(now).filter(([, x]) => index.pictures[x.id]));
    const { edits } = load(); // words typed meanwhile are kept
    writeJSON(indexFile(), { ...index, edits });
  };
  if (!todo.length) { if (Object.keys(now).length !== Object.keys(index.files).length) save(); return; }
  Object.assign(progress, { busy: true, done: 0, of: todo.length });
  fs.mkdirSync(copies(), { recursive: true });
  const bin = await tool(), groups = [];
  for (let i = 0; i < todo.length; i += BATCH) groups.push(todo.slice(i, i + BATCH));
  const worker = async () => { for (let g; (g = groups.shift());) { await look(bin, dir, g, index); progress.done += g.length; save(); } };
  await Promise.all([worker(), worker()]);
}
const copyOf = (id) => path.join(copies(), `${id}.jpg`);

async function look(bin, dir, group, index) {
  const tmp = fs.mkdtempSync(path.join(copies(), 'new-')), seen = [];
  try {
    if (bin) try { for (const line of (await run(bin, [tmp, ...group.map((x) => path.join(dir, x.f))])).stdout.split('\n').filter(Boolean)) { const r = JSON.parse(line); seen[r.n] = r; } } catch { /* tried one by one below */ }
    for (const [n, { f, id }] of group.entries()) {
      const out = path.join(tmp, `${n}.jpg`);
      let r = seen[n];
      if (!r || r.error) try {
        await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', path.join(dir, f), '-map_metadata', '-1', '-vf', "scale='min(iw,2000)':'min(ih,2000)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuvj420p", '-frames:v', '1', '-update', '1', '-q:v', '3', out]);
        const [w, h] = (await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out])).stdout.trim().split(',').map(Number);
        r = { w, h, tags: [], text: '' };
      } catch { index.pictures[id] = { error: /\.hei[cf]$/i.test(f) ? 'This iPhone picture could not be opened here. Save it as JPG and add it again.' : 'This picture could not be opened' }; continue; }
      if (r.w >= r.h * 0.95) await soften(out, softOf(copyOf(id)));
      moveFile(out, copyOf(id));
      index.pictures[id] = { w: r.w, h: r.h, tags: r.tags, text: r.text };
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

const topicOfWords = (words) => words.map(conceptFor).filter(Boolean).sort((a, b) => b.weight - a.weight)[0] ?? null;
const sureOf = (tags, en) => Math.max(0, ...(SEES[en] ?? []).map((id, n) => (tags.find((t) => t[0] === id)?.[1] ?? 0) * (n ? 0.9 : 1)));

/** Every picture with its words and the group it was sorted into. */
export function listPictures() {
  const index = load(), names = new Map();
  for (const [f, { id }] of Object.entries(index.files)) names.set(id, [...(names.get(id) ?? []), f]);
  return [...names].map(([id, where]) => {
    const p = index.pictures[id], edit = index.edits[id] ?? {}, named = where.map((f) => f.replace(/\.\w+$/, '')).join(' ');
    const words = edit.words ?? wordsOf(named), tags = p.tags ?? [], never = NEVER.test(named.replace(/[_\d-]/g, ' ')) || NEVER.test(words.join(' '));
    let topic = topicOfWords(words), sure = topic ? 1 : 0;
    if (!topic) for (const c of CONCEPTS) { const s = sureOf(tags, c.en); if (s >= 0.4 && s > sure) { sure = s; topic = c; } }
    const group = topic?.en ?? BROAD.find(([, ids]) => tags.some((t) => ids.includes(t[0]) && t[1] >= 0.4))?.[0] ?? 'Not sorted yet';
    return { id, file: where[0], words, told: Boolean(edit.words), tags, text: p.text ?? '', group, topic, w: p.w, h: p.h, error: p.error ?? null, never, off: Boolean(edit.off) || never || Boolean(p.error) };
  }).sort((a, b) => a.file.localeCompare(b.file));
}

const isName = (p, w) => GIVEN.has(w.toLowerCase()) || SURNAMES.has(w.toLowerCase()) || (!conceptFor(w) && !appsIn(w).length && p.tags.some((t) => t[0] === 'people' && t[1] >= 0.5));
/**
 * May this picture be used in this script? A picture of someone called Anita is not every Anita. When a person's name
 * is all it has in common with the script, its owner must say more: another word in its name, or words typed in the dashboard.
 */
export function belongs(p, script) {
  if (!script || p.told) return true;
  const names = p.words.filter((w) => isName(p, w)), here = (w) => script.said.has(bare(w)) || (conceptFor(w) && script.topics.has(conceptFor(w))) || [...script.said].some((x) => same(x, bare(w)));
  return !names.length || p.words.some((w) => !names.includes(w) && here(w)) || p.words.filter(here).length > 1; // a full name counts
}
/** How well a picture shows what is asked for. 0 means it does not. @param script the whole script, read by study() */
export function suits(p, query, label = '', script = null) {
  if (p.off || !belongs(p, script)) return 0;
  const topic = conceptByQuery.get(query) ?? topicOfWords(parts(label)) ?? topicOfWords(parts(query));
  const asked = [...new Set([...parts(label), ...(conceptByQuery.has(query) ? [] : parts(query))].map(bare))].filter((w) => w.length > 1);
  const own = known(p.words), hits = asked.filter((w) => own.some((o) => same(o, w))).length;
  if (hits) return 4 + Math.min(hits, 3) / 4;
  if (topic && p.words.some((w) => conceptFor(w) === topic)) return 3.5;
  // Its owner said what it shows, and it is something else.
  if (topic && topicOfWords(p.words)) return 0;
  const written = parts(p.text).map(norm);
  if (asked.some((w) => w.length > 3 && !conceptFor(w) && written.includes(w))) return 2.5;
  const direct = Math.max(0, ...p.tags.filter((t) => t[1] >= 0.5 && asked.some((w) => same(t[0].split('_')[0], w))).map((t) => t[1]));
  const sure = Math.max(direct, topic ? sureOf(p.tags, topic.en) : 0);
  return sure >= 0.4 ? 1 + sure : 0;
}

/** The best picture for this, or null. @param skip ids that may not be used */
export const pickPicture = (query, label, skip = new Set(), list = listPictures(), script = null) =>
  list.map((p) => ({ p, s: skip.has(`own${p.id}`) ? 0 : suits(p, query, label, script) })).filter((x) => x.s).sort((a, b) => b.s - a.s)[0]?.p ?? null;

/** Puts a copy next to the video's other pictures. */
export function usePicture(p, dir) {
  const id = `own${p.id}`, to = path.join(dir, `${id}.jpg`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [a, b] of [[copyOf(p.id), to], [softOf(copyOf(p.id)), softOf(to)]]) if (fs.existsSync(a)) fs.copyFileSync(a, b);
  return { id, photo: true, mine: true, file: path.posix.join('broll', `${id}.jpg`), ratio: p.w / p.h, title: path.basename(p.file) };
}

/** Is a picture named after this word? Such a word gets its picture even when it is in no word list. */
export function namedAfter(list = listPictures(), script = null) {
  const words = new Set(list.filter((p) => !p.off && belongs(p, script)).flatMap((p) => known(p.words)).filter((w) => w.length > 2 || /[\u0900-\u097f]{2}/.test(w)));
  return (word) => { const w = bare(word); return words.has(w) || (w.length > 1 && [...words].some((x) => same(x, w))); };
}

export function pictureFile(id) { const f = /^[a-f0-9]{16}$/.test(id) ? copyOf(id) : ''; if (!f || !fs.existsSync(f)) throw new Error('No such picture'); return f; }

/** Changes what a picture is known for, or stops using it. */
export function editPicture(id, { words, off }) {
  const index = load();
  if (!index.pictures[id]) throw new Error('No such picture');
  const edit = { ...index.edits[id] };
  if (words !== undefined) { const w = wordsOf(String(words).slice(0, 200)); if (w.length) edit.words = w; else delete edit.words; }
  if (off !== undefined) edit.off = off === true;
  index.edits[id] = edit;
  writeJSON(indexFile(), index);
}

/** Saves an uploaded picture in the folder under its own name. */
export function receivePicture(source, name) {
  const clean = path.basename(String(name ?? '').replaceAll('\\', '/')).normalize('NFC').replace(/[\u0000-\u001f:*?"<>|]/g, '').replace(/^\.+/, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)(?=\.)/i, '$1 picture').slice(-120);
  if (!KINDS.test(clean) || clean.length < 5) throw new Error('Use pictures: JPG, PNG, WebP, HEIC, GIF or TIFF');
  const { name: base, ext } = path.parse(clean), dir = picturesDir();
  fs.mkdirSync(dir, { recursive: true });
  const same = (f) => fs.existsSync(f) && fs.readFileSync(f).equals(fs.readFileSync(source));
  for (let n = 1; ; n++) {
    const to = path.join(dir, n === 1 ? clean : `${base} ${n}${ext}`);
    if (same(to)) return { file: path.basename(to), again: true };
    if (!fs.existsSync(to)) { fs.copyFileSync(source, to, fs.constants.COPYFILE_EXCL); return { file: path.basename(to) }; }
  }
}
