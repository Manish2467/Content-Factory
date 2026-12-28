// The owner's own story characters: a picture is cut out, measured once, and then moved by render/puppet.js.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { ROOT, at, stateDir } from './config.js';
import { moveFile } from './platform.js';
import { readJSON, run, writeJSON } from './util.js';
import { box, clearBack, study } from './figure.js';
import { ACTS, FEELINGS } from '../render/puppet.js';
import { listVoices } from './speech.js';
import { NEVER } from './pictures.js';

const file = () => path.join(stateDir(), 'characters.json'), dir = () => path.join(stateDir(), 'characters');
const TOKEN = /^[a-f0-9]{16}$/;
export const lookFile = (look, ext = 'png') => { if (!TOKEN.test(look ?? '')) throw new Error('Add the picture again'); return path.join(dir(), `${look}.${ext}`); };
export const listCharacters = () => readJSON(file(), []);
export const lookInfo = (look) => { const i = readJSON(lookFile(look, 'json'), null); if (!i) throw new Error('That picture is no longer there'); return i; };

let helper;
/** Built once from tools/figure.swift. Null when this computer cannot: a plain background is then removed by its colour. */
async function tool() {
  if (helper !== undefined) return helper;
  if (process.platform !== 'darwin') return (helper = null);
  const src = path.join(ROOT, 'tools/figure.swift'), out = at('.cache', `figure-${createHash('sha1').update(fs.readFileSync(src)).digest('hex').slice(0, 10)}`);
  try {
    if (!fs.existsSync(out)) { fs.mkdirSync(at('.cache'), { recursive: true }); const tmp = `${out}.${process.pid}.tmp`; await run('swiftc', ['-O', src, '-o', tmp]); moveFile(tmp, out); }
    return (helper = out);
  } catch { return (helper = null); }
}

const ff = (args, input) => new Promise((ok, no) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }), out = []; let err = '';
  const late = setTimeout(() => p.kill('SIGKILL'), 60_000);
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => (err += d)); p.stdin.on('error', () => {});
  p.on('error', (e) => { clearTimeout(late); no(e); }); p.on('close', (c) => { clearTimeout(late); if (c === 0) ok(Buffer.concat(out)); else no(new Error(err.slice(-300))); });
  p.stdin.end(input);
});
const raw = ({ w, h }) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-'];

/** True when a camera wrote its maker into the file. Works on every computer. */
export function fromCamera(buf) {
  const i = buf.subarray(0, 200_000).indexOf('Exif\0\0', 0, 'latin1'); if (i < 0) return false;
  const b = buf.subarray(i + 6), le = b.toString('latin1', 0, 2) === 'II', u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  try { const at0 = u32(4), n = Math.min(200, u16(at0)); for (let k = 0; k < n; k++) if (u16(at0 + 2 + k * 12) === 0x010f) return true; } catch { /* a cut-off header says nothing */ }
  return false;
}
/** Vision's words for a picture tell a photo of a person from a drawn or 3D-made one. */
export function looksReal({ camera, face = 0, kind = {} }) {
  const made = Math.max(0, ...['doll', 'toy', 'figurine', 'illustrations', 'cartoon', 'puppet', 'sculpture', 'art'].map((k) => kind[k] ?? 0));
  return Boolean(camera) || (face > 0.7 && Math.max(kind.people ?? 0, kind.adult ?? 0, kind.child ?? 0) >= 0.6 && made < 0.15);
}
const REAL = 'This is a photo from a camera, so it shows a real person. Real people are never made to do or say things here. Use a picture of a made-up person.';
const SEEMS = 'This looks like a photo of a person.';

/** Pictures that were added more than a day ago and never saved go away. */
function tidy() {
  fs.mkdirSync(dir(), { recursive: true });
  for (const f of fs.readdirSync(dir())) { const id = f.split('.')[0]; if (Date.now() - fs.statSync(path.join(dir(), f)).mtimeMs > 864e5 && !listCharacters().some((c) => c.looks.some((l) => l.id === id)) && !listPlaces().some((p) => p.id === id)) fs.rmSync(path.join(dir(), f)); }
}

/** Cuts the character out and measures it. Returns a token to save it with. */
/** madeUp: the owner said that this lifelike person does not exist. A photo from a camera is refused all the same. */
export async function receiveCharacter(source, { madeUp = false } = {}) {
  if (fromCamera(fs.readFileSync(source))) throw new Error(REAL);
  tidy();
  const look = randomBytes(8).toString('hex'), flat = path.join(dir(), `${look}.in.png`), mask = path.join(dir(), `${look}.mask.png`);
  try {
    try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vf', "scale='min(iw,2000)':'min(ih,2000)':force_original_aspect_ratio=decrease,format=rgba", '-frames:v', '1', '-update', '1', flat]); }
    catch { throw new Error('That file is not a picture this app can read. Use PNG, JPG or WebP.'); }
    const [w, h] = (await run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', flat])).stdout.trim().split(',').map(Number);
    if (Math.min(w, h) < 200) throw new Error('That picture is very small. Use one at least 600 pixels high.');
    const bin = await tool(); let seen = {};
    if (bin) { seen = JSON.parse((await run(bin, [flat, mask], { timeout: 60_000 }).catch(() => ({ stdout: '{}' }))).stdout || '{}'); if (looksReal(seen) && !madeUp) throw Object.assign(new Error(SEEMS), { ask: 'madeup' }); }
    const cut = clearBack({ w, h, data: await ff(['-i', flat, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']) }, seen.mask ? await ff(['-i', mask, '-vf', `scale=${w}:${h}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']) : null);
    const [x0, y0, x1, y1] = box(cut), bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bh < bw * 0.9) throw new Error('Use a picture of the whole character, standing, from head to feet.');
    const H = 1000, W = Math.max(80, Math.round((bw / bh) * H)), img = { w: W, h: H, data: new Uint8ClampedArray(await ff([...raw(cut), '-vf', `crop=${bw}:${bh}:${x0}:${y0},scale=${W}:${H}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], Buffer.from(cut.data.buffer))) };
    const info = JSON.parse(JSON.stringify(study(img)));
    await ff([...raw(img), '-frames:v', '1', '-update', '1', lookFile(look)], Buffer.from(img.data.buffer));
    writeJSON(lookFile(look, 'json'), info);
    return { look, info, notes: [...(info.face ? info.face.sure?.eyes === false ? ['face'] : [] : ['face']), ...info.notes] };
  } catch (e) { dropLook(look); throw e; }
  finally { fs.rmSync(flat, { force: true }); fs.rmSync(mask, { force: true }); }
}

export const is3D = (look) => fs.existsSync(lookFile(look, 'glb'));
/** The parts of a .glb file this app relies on. Anything that points outside the file is refused. */
export function checkModel(b) {
  const bad = (why) => { throw new Error(`This 3D file cannot be used: ${why}`); };
  if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length || b.toString('latin1', 16, 20) !== 'JSON') bad('it is damaged');
  let j; try { j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); } catch { bad('it is damaged'); }
  if ([...(j.buffers ?? []), ...(j.images ?? [])].some((x) => x.uri !== undefined)) bad('some of its parts are in other files');
  if (!j.skins?.length) bad('it has no bones');
  if ([...(j.materials ?? []), ...(j.meshes ?? []), ...(j.nodes ?? [])].some((x) => NEVER.test(String(x.name ?? '').replace(/[_\W\d]+/g, ' ')))) bad('sexual characters are not used here');
  return j;
}
/** A 3D person the page has already made ready: the length of its picture, the picture, then the .glb. */
export async function receiveModel(source) {
  if (fs.statSync(source).size > 90e6) throw new Error('This 3D character is too big. Choose a simpler version.');
  const b = fs.readFileSync(source), n = b.length > 4 ? b.readUInt32LE(0) : 0; if (!(n > 100 && n < 20e6 && n + 4 < b.length)) throw new Error('Add the 3D file again');
  const face = b.subarray(4, 4 + n), glb = b.subarray(4 + n); checkModel(glb); tidy(); const look = randomBytes(8).toString('hex');
  try {
    await ff(['-f', 'png_pipe', '-i', '-', '-frames:v', '1', '-update', '1', '-vf', 'scale=560:1080,format=rgba', lookFile(look)], face).catch(() => { throw new Error('Add the 3D file again'); });
    const info = { three: true, w: 560, h: 1080 }; writeJSON(lookFile(look, 'json'), info); fs.writeFileSync(lookFile(look, 'glb'), glb); return { look, info, notes: [] };
  } catch (e) { dropLook(look); throw e; }
}

const POINTS = ['shoulder', 'elbow', 'hand', 'hip', 'knee', 'foot'];
/** Takes over the dots the owner moved. */
export function adjust(look, { joints = {}, eyes, mouth } = {}) {
  const info = lookInfo(look); if (info.three) throw new Error('A 3D character has no dots to move'); const spot = (p) => { if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) throw new Error('Move the dots again'); return [Math.max(0, Math.min(info.w - 1, Math.round(p[0]))), Math.max(0, Math.min(info.h - 1, Math.round(p[1])))]; };
  for (const k of POINTS) if (joints[k]) info.joints[k] = [0, 1].map((i) => spot(joints[k][i]));
  if (joints.chin) { info.joints.chin = spot(joints.chin); info.joints.neck = [info.joints.chin[0], Math.min(info.h - 1, info.joints.chin[1] + 12)]; info.head[3] = info.joints.chin[1]; }
  if (info.face && Array.isArray(eyes)) info.face.eyes.forEach((e, i) => { const [x, y] = spot(eyes[i]), b = info.face.brows?.[i]; if (b) { b.x += x - e.x; b.y += y - e.y; } e.x = x; e.y = y; });
  if (info.face && mouth) [info.face.mouth.x, info.face.mouth.y] = spot(mouth);
  writeJSON(lookFile(look, 'json'), info); return info;
}

export const SIZES = { baby: 0.45, child: 0.68, teen: 0.86, adult: 1 };
export const cleanName = (v) => String(v ?? '').replace(/[\p{Cc}<>:()[\]]/gu, '').replace(/\s+/g, ' ').trim();
const same = (a, b) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();
export function saveCharacter({ id, name, size, voice, looks, allowed } = {}) {
  const all = listCharacters(), old = id ? all.find((c) => c.id === id) : null; if (id && !old) throw new Error('That character is no longer there');
  const label = cleanName(name ?? old?.name); if (!label) throw new Error('Give the character a name'); if (NEVER.test(label)) throw new Error('Sexual characters are not used here'); if (label.length > 24) throw new Error('Keep the name under 24 letters');
  if (all.some((c) => c !== old && same(c.name, label))) throw new Error(`There is already a character called ${label}`);
  if (!old && allowed !== true) throw new Error('Confirm that this is a made-up character that you may use');
  if (!old && all.length >= 40) throw new Error('There is room for 40 characters');
  const list = (looks ?? old?.looks ?? []).slice(0, 12).map((l, i) => { if (!fs.existsSync(lookFile(l.id))) throw new Error('Add the picture again'); return { id: l.id, ...(is3D(l.id) && { three: true }), tag: i ? String(l.tag ?? '').replace(/[\p{Cc}<>()[\],]/gu, '').trim().slice(0, 30) : '' }; });
  if (!list.length) throw new Error('Add a picture of the character'); if (list.some((l, i) => i && !l.tag)) throw new Error('Say what the extra picture shows');
  const v = voice ?? old?.voice ?? '', c = { id: old?.id ?? randomBytes(4).toString('hex'), name: label, size: Object.hasOwn(SIZES, size) ? size : old?.size ?? 'adult', voice: v && listVoices().some((x) => x.id === v) ? v : '', looks: list };
  writeJSON(file(), old ? all.map((x) => (x === old ? c : x)) : [...all, c]);
  for (const l of old?.looks ?? []) if (!list.some((x) => x.id === l.id)) dropLook(l.id);
  return c;
}
const dropLook = (id) => { for (const x of ['png', 'json', 'glb']) fs.rmSync(lookFile(id, x), { force: true }); };
export function removeCharacter(id) {
  const all = listCharacters(), c = all.find((x) => x.id === id); if (!c) throw new Error('That character is no longer there');
  writeJSON(file(), all.filter((x) => x !== c)); c.looks.forEach((l) => dropLook(l.id));
}

// --- the owner's own places -------------------------------------------------------------
const placesFile = () => path.join(stateDir(), 'places.json');
export const listPlaces = () => readJSON(placesFile(), []);
export const placeFile = (id) => lookFile(id, 'jpg');
export async function receivePlace(source, name) {
  const label = cleanName(name).slice(0, 24), all = listPlaces(); if (!label) throw new Error('Give the place a name first');
  if (all.some((p) => same(p.name, label))) throw new Error(`There is already a place called ${label}`); if (all.length >= 40) throw new Error('There is room for 40 places');
  const id = randomBytes(8).toString('hex'), out = placeFile(id); fs.mkdirSync(dir(), { recursive: true });
  try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,format=yuvj420p', '-frames:v', '1', '-update', '1', '-q:v', '3', out]); }
  catch { fs.rmSync(out, { force: true }); throw new Error('That file is not a picture this app can read. Use PNG, JPG or WebP.'); }
  writeJSON(placesFile(), [...all, { id, name: label }]); return { id, name: label };
}
export function removePlace(id) { const all = listPlaces(); if (!all.some((p) => p.id === id)) throw new Error('That place is no longer there'); writeJSON(placesFile(), all.filter((p) => p.id !== id)); fs.rmSync(placeFile(id), { force: true }); }

/** For the page. */
export const characterState = () => ({ characters: listCharacters(), places: listPlaces(), sizes: SIZES, acts: Object.keys(ACTS), feelings: Object.keys(FEELINGS) });
