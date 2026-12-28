// The looks a 3D video can have. A look decides how solid things are built, lit and filmed; the places stay the same.
// 'cartoon' is the drawn 3D cartoon with ink lines. The others are lit like real objects.
import * as THREE from 'three';

const T = THREE;
const shot = (d, y, fov, blur, more) => ({ d, y, fov, blur, ...more });
export const SKINS = {
  cartoon: { shape: 'cartoon', cartoon: true },
  // Smooth cartoon people under a blue studio sky, quick push-ins, a soft background.
  zach: { shape: 'smooth', body: 'smooth', rough: 0.55, sun: 2.3, sky: 0.85, env: 0.38, fog: '#a9cdf1', day: ['#a9cdf1', '#92c3f2', '#5b9fea', '#3b86de', '#2b78d6'], cam: shot(0.86, 0, 36, 13, { swing: 1.7, whip: 1 }) },
  sims: { shape: 'smooth', body: 'smooth', rough: 0.7, sun: 2.1, sky: 0.95, env: 0.34, cam: shot(1.12, 1.5, 33, 2, { swing: 0.8 }), gem: true },
  minecraft: { shape: 'block', body: 'block', rough: 1, sun: 2.5, sky: 1.25, env: 0.12, fog: '#bcd6ff', day: ['#c0d8ff', '#a9c9ff', '#8ab6ff', '#78a7ff', '#6f9fff'], pixels: 16, cam: shot(0.98, 0.1, 44, 0, {}), cubeClouds: true },
  roblox: { shape: 'toy', body: 'toy', rough: 0.34, sun: 2.1, sky: 0.95, env: 0.42, fog: '#bfe3ff', day: ['#cdeaff', '#a5d8ff', '#6cbcff', '#3fa2fb', '#2b8df0'], studs: true, vivid: 1.18, cam: shot(0.98, 0.25, 42, 3, {}) },
  lowpoly: { shape: 'facet', body: 'facet', rough: 0.95, sun: 2.4, sky: 1.2, env: 0.18, flat: true, plain: true, fog: '#f3d9c4', day: ['#fbe3cd', '#f3cfc0', '#c9c6dc', '#9dbbe0', '#86aede'], cam: shot(1, 0.35, 38, 5, { swing: 1.3 }) },
  ps2: { shape: 'facet', body: 'facet', rough: 0.9, sun: 2.3, sky: 0.95, env: 0.12, pixels: 24, fog: '#c7b08e', near: 10, far: 90, day: ['#dcc39a', '#c9b492', '#a9a698', '#8c9aa6', '#7d90a6'], cam: shot(0.92, -0.2, 50, 0, { swing: 1.5 }), low: 2.25, soft: true },
};
export const isSkin3 = (id) => id !== 'cartoon' && Object.hasOwn(SKINS, id ?? '');
let now = { id: 'cartoon', ...SKINS.cartoon };
/** The look in use while a place is being built. */
export const skin = () => now;
export const wear = (id) => (now = { id: Object.hasOwn(SKINS, id ?? '') ? id : 'cartoon', ...(SKINS[id] ?? SKINS.cartoon) });

// ---------------- surfaces ----------------
const hash = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
const texture = (c, sharp) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (sharp) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; } return t; };
const kept = new Map(), once = (k, make) => { if (!kept.has(k)) kept.set(k, make()); return kept.get(k); };
const grain = (deep) => once(`grain${deep}`, () => texture(canvas(16, 16, (g) => { for (let i = 0; i < 256; i++) { const v = Math.round(255 - hash(i, 7) * deep); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i % 16, Math.floor(i / 16), 1, 1); } }), true));
const stud = () => once('stud', () => texture(canvas(128, 128, (g) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.arc(68, 69, 37, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 63, 36, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 3; g.stroke(); })));
/** The same picture with fewer, bigger dots. */
const coarse = (map, n) => { const s = map.image, w = Math.max(4, Math.round(n)), h = Math.max(4, Math.round((n * s.height) / s.width)), t = texture(canvas(w, h, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); }), true); t.repeat.copy(map.repeat); t.offset.copy(map.offset); return t; };
const average = (map) => { const s = map.image, w = s.width, h = s.height, d = s.getContext('2d').getImageData(0, 0, w, h).data, sum = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4 * 37) { for (let c = 0; c < 3; c++) sum[c] += d[i + c]; n++; } return new T.Color().setRGB(...sum.map((v) => v / n / 255), T.SRGBColorSpace); };
const vivid = (c, k) => { const q = new T.Color(c), l = {}; q.getHSL(l); return q.setHSL(l.h, Math.min(1, l.s * k), l.l); };

/** A surface of this look. `spec` is what the cartoon would have used; `key` says what it is for. */
export function surface(spec, key, s = now) {
  const { roughness, metalness, emissive, ...p } = spec, ground = key.startsWith('g_'), leaf = key.startsWith('leaf');
  if (p.color && s.vivid) p.color = vivid(p.color, s.vivid);
  if (p.map) {
    if (s.pixels) p.map = coarse(p.map, ground ? s.pixels * (s.low ? 8 : 4) : key.startsWith('f') ? s.pixels * 5 : s.pixels * 4);
    else if ((s.plain || s.studs) && (ground || leaf)) { p.color = average(p.map); if (s.vivid) p.color = vivid(p.color, 1.25); delete p.map; if (s.studs) { p.map = stud().clone(); p.map.repeat.set(ground ? 8 : 4, ground ? 8 : 4); p.map.needsUpdate = true; } }
  } else if (s.shape === 'block' && !p.transparent && !/^far|^skin|^face/.test(key)) p.map = grain(leaf ? 96 : 38);
  if (s.shape === 'block' && key.startsWith('far')) return new T.MeshBasicMaterial({ color: p.color, fog: false });
  const m = new T.MeshStandardMaterial({ ...p, roughness: roughness ?? s.rough, metalness: metalness ?? 0, flatShading: Boolean(s.flat || s.id === 'ps2') });
  if (emissive) { m.emissive.set(emissive); m.emissiveIntensity = 0.35; }
  return m;
}
/** Turns a painted canvas into low resolution for looks that have big dots. */
export const cardMap = (map, w, s = now) => (s.pixels ? coarse(map, Math.min(170, Math.max(28, w * (s.shape === 'block' ? 56 : 90)))) : map);
export { hash, canvas, texture };
