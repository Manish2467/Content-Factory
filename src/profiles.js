// The businesses videos are made for. Each is a folder: its videos, and the logo, name, location, phone and colours they all use.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { channel, stateDir } from './config.js';
import { readJSON, run, writeJSON } from './util.js';
import { cleanBrand, getJob, jobFile, updateJob } from './jobs.js';

const file = () => path.join(stateDir(), 'profiles.json');
export const logoFile = (logo) => { if (!/^[a-f0-9]{16}$/.test(logo ?? '')) throw new Error('Choose the logo again'); return path.join(stateDir(), 'logos', `${logo}.png`); };
/** The copy of a logo made for dark or light backgrounds, or the logo itself when it needs none. */
export const logoOn = (logo, back) => { const f = logoFile(logo).replace(/\.png$/, `-${back === 'dark' ? 'dark' : 'light'}.png`); return fs.existsSync(f) ? f : logoFile(logo); };
/** The background a logo was drawn for: light when its letters are black, dark when they are white, or '' for any. */
export const logoPaper = (logo) => (!logo ? '' : logoOn(logo, 'dark') !== logoFile(logo) ? 'light' : logoOn(logo, 'light') !== logoFile(logo) ? 'dark' : '');
/** Until one is saved there is the channel itself, from channel.json. */
export const listProfiles = () => readJSON(file(), null) ?? [{ id: 'main', name: channel().handle, color: '', tags: channel().hashtags, phone: '', place: '', contact: '', line: '', logo: '', end: false }];

const plain = (name) => String(name ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '').replace(/official$/, '');
/** The business whose folder a video is in. Older videos only carry a name, and one that fits nowhere is in the first folder. */
export function folderOf(job, all = listProfiles()) {
  const has = (id) => all.some((p) => p.id === id), name = plain(job.brand);
  if (has(job.biz)) return job.biz;
  return (name && all.find((p) => plain(p.name) === name)?.id) || (has(job.kit?.id) ? job.kit.id : all[0].id);
}

const line = (v, max, what) => { const t = String(v ?? '').replace(/[\p{Cc}\s]+/gu, ' ').trim(); if (t.length > max) throw new Error(`${what} must be ${max} characters or fewer`); return t; };
export function saveProfile(raw = {}) {
  const all = listProfiles(), old = all.find((p) => p.id === raw.id);
  if (raw.id && !old) throw new Error('That business is no longer there');
  const name = cleanBrand(raw.name ?? '');
  if (!name) throw new Error('Write the name of the business');
  if (all.some((p) => p !== old && p.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a business called ${name}`);
  if (raw.color && !/^#[0-9a-f]{6}$/i.test(raw.color)) throw new Error('Choose a colour');
  if (raw.logo && !fs.existsSync(logoFile(raw.logo))) throw new Error('Choose the logo again');
  const words = Array.isArray(raw.tags) ? raw.tags : String(raw.tags ?? '').split(/[\s,]+/);
  const tags = [...new Set(words.map((t) => `#${String(t).replace(/[^\p{L}\p{M}\p{N}_]/gu, '')}`).filter((t) => t.length > 1))].slice(0, 10);
  const p = { id: old?.id ?? randomBytes(4).toString('hex'), name, color: raw.color || '', tags, phone: line(raw.phone, 40, 'The phone number'), place: line(raw.place, 60, 'The location'), contact: line(raw.contact, 60, 'The contact'), line: line(raw.line, 70, 'The closing line'), logo: raw.logo || '', end: raw.end === true };
  if (!old && all.length >= 30) throw new Error('There is room for 30 businesses');
  writeJSON(file(), old ? all.map((x) => (x === old ? p : x)) : [...all, p]);
  return p;
}
export function removeProfile(id) {
  const all = listProfiles();
  if (!all.some((p) => p.id === id)) throw new Error('That business is no longer there');
  if (all.length === 1) throw new Error('Keep at least one business');
  writeJSON(file(), all.filter((p) => p.id !== id));
}
export async function receiveLogo(source) {
  const logo = randomBytes(8).toString('hex'), out = logoFile(logo);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try { await run('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source, '-vf', "scale='min(iw,800)':'min(ih,800)':force_original_aspect_ratio=decrease,format=rgba", '-frames:v', '1', '-update', '1', out]); }
  catch { fs.rmSync(out, { force: true }); throw new Error('That file is not a picture this app can read. Use PNG, JPG or WebP.'); }
  try { await fitLogo(out); } catch (e) { console.error(`logo: ${e.message}`); }
  return { logo, paper: logoPaper(logo) };
}

/**
 * Black letters disappear on a dark picture, and white ones on a light picture. Gives a copy of the pixels where only
 * the black (or white) parts are turned round, and the colours stay. Null when the logo reads well on both.
 */
export function turned(px) {
  let seen = 0, dark = 0, light = 0; const weight = new Float32Array(px.length / 4);
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] / 255; if (a < 0.08) continue; const [r, g, b] = [px[i], px[i + 1], px[i + 2]], y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, colour = (Math.max(r, g, b) - Math.min(r, g, b)) / 255, plain = Math.max(0, Math.min(1, (0.26 - colour) / 0.12));
    seen += a; if (y < 0.4) dark += a * plain; else if (y > 0.7) light += a * plain; weight[i / 4] = y < 0.5 ? plain : -plain;
  }
  const isDark = dark >= light; if (!seen || Math.max(dark, light) / seen < 0.04) return null;
  const out = Buffer.from(px);
  for (let i = 0; i < px.length; i += 4) { const w = isDark ? weight[i / 4] : -weight[i / 4]; if (w > 0) for (let k = 0; k < 3; k++) out[i + k] = Math.round(px[i + k] + (255 - 2 * px[i + k]) * w); }
  return { on: isDark ? 'dark' : 'light', px: out };
}
/** Cuts the empty edge off a logo with a transparent background, and adds the copy for the other background. */
async function fitLogo(file) {
  const raw = `${file}.rgba`, { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]), [w, h] = stdout.trim().split(',').map(Number);
  const save = async (px, x, y, cw, ch, to) => { fs.writeFileSync(raw, px); const tmp = `${to}.tmp.png`; await run('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', raw, '-vf', `crop=${cw}:${ch}:${x}:${y}`, '-frames:v', '1', '-update', '1', tmp]); fs.renameSync(tmp, to); };
  try {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', raw]);
    const px = fs.readFileSync(raw); let x0 = w, y0 = h, x1 = -1, y1 = -1, clear = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (px[(y * w + x) * 4 + 3] < 12) { clear++; continue; } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (clear < w * h * 0.02 || x1 < 0) return; // a picture with its own background stays as it is
    const box = [x0, y0, x1 - x0 + 1, y1 - y0 + 1], other = turned(px);
    if (other) await save(other.px, ...box, file.replace(/\.png$/, `-${other.on}.png`));
    await save(px, ...box, file);
  } finally { fs.rmSync(raw, { force: true }); }
}

/** A copy is kept with the video. It is taken again whenever the video is made again. */
export function useProfile(jobId, id) {
  const p = listProfiles().find((x) => x.id === id);
  if (!p) throw new Error('Choose a business from the list');
  const { logo, ...kit } = p; kit.logoId = logo ?? '';
  for (const n of ['logo.png', 'logo-dark.png', 'logo-light.png']) fs.rmSync(jobFile(jobId, n), { force: true });
  if (logo && fs.existsSync(logoFile(logo))) {
    fs.copyFileSync(logoFile(logo), jobFile(jobId, 'logo.png')); kit.logo = true; kit.paper = logoPaper(logo);
    for (const back of ['dark', 'light']) if (logoOn(logo, back) !== logoFile(logo)) fs.copyFileSync(logoOn(logo, back), jobFile(jobId, `logo-${back}.png`));
  }
  return kit;
}

const SHOWN = ['name', 'color', 'phone', 'place', 'contact', 'line', 'logoId', 'end'];
/** Whether a video was made with other details than its folder has now. */
export function outOfDate(job, all = listProfiles()) {
  const p = all.find((x) => x.id === folderOf(job, all)), now = { ...p, logoId: p.logo };
  return !job.kit || job.kit.id !== p.id || job.brand !== p.name || SHOWN.some((k) => (job.kit[k] || '') !== (now[k] || ''));
}
/** Before a video is drawn it takes what its folder says now. One without a business of its own, or named by hand, stays as it is. */
export function refreshKit(id) {
  const job = getJob(id); if (!job.kit) return job;
  const biz = folderOf(job), byHand = biz === job.kit.id && job.brand !== job.kit.name;
  if (!byHand && !outOfDate(job) && JSON.stringify(job.kit.tags) === JSON.stringify(listProfiles().find((p) => p.id === biz).tags)) return job;
  const kit = useProfile(id, biz);
  return updateJob(id, { kit, ...(!byHand && { brand: kit.name }) });
}

/** Black or white, whichever reads better on a colour. */
export const inkOn = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#0a0a0a' : '#ffffff'; };
const END = 2.8;
/** Adds the business's colour, and its closing screen after the last word. Runs last, after any fixes. */
export function dressUp(job, t) {
  const k = job.kit;
  if (!k || !t.shots) return t;
  if (k.color) t.brand = { accent: k.color, on: inkOn(k.color) };
  const has = (n) => fs.existsSync(jobFile(job.id, n)), logo = k.logo && has('logo.png');
  if (logo) {
    fs.mkdirSync(jobFile(job.id, '.public'), { recursive: true }); t.logos = {};
    for (const back of ['dark', 'light']) { t.logos[back] = `closing-logo-${back}.png`; fs.copyFileSync(jobFile(job.id, has(`logo-${back}.png`) ? `logo-${back}.png` : 'logo.png'), jobFile(job.id, '.public', t.logos[back])); }
  }
  if (k.end) {
    const frames = Math.round((END + (k.phone && k.place ? 0.8 : 0)) * t.fps);
    t.end = { from: t.frames, frames, logo: logo ? t.logos[k.paper || 'light'] : null, paper: logo ? k.paper ?? '' : '', name: (job.brand ?? k.name).replace(/^@/, ''), line: k.line, phone: k.phone ?? '', place: k.place ?? '', contact: k.contact };
    t.frames += frames;
  }
  writeJSON(jobFile(job.id, 'timeline.json'), t);
  return t;
}
