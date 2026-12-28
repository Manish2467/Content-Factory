// Boxes, posts, balls, plants and signs built the way each look builds them: square blocks, plastic, or few flat sides.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { V, lam } from './engine/kit.ts';
import { canvas, cardMap, hash, skin, surface, texture } from './skins.js';

const { PI, abs, floor, max, min, round, sqrt } = Math;
/** A box whose surface repeats every metre, so the dots are the same size on everything. */
export function cube(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) { const f = floor(i / 4), [a, b] = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); }
  return g;
}
export const boxOf = (w, h, d, r) => { const s = skin().shape; return s === 'block' ? cube(w, h, d) : s === 'facet' ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, s === 'toy' ? 2 : 3, s === 'toy' ? min(r, 0.05) : r); };
export const plainBox = (w, h, d) => (skin().shape === 'block' ? cube(w, h, d) : new THREE.BoxGeometry(w, h, d));
/** Slabs one on top of another: the block version of a ball (n = 1..) or a cone. */
export function stack(k, x, y, z, h, n, wide, deep, c) { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, w = wide(u), d = deep(u); if (w > 0.01) k.add(cube(w, h / n, d), c, x, y + (h * (i + 0.5)) / n, z); } return k; }
export function ballOf(k, x, y, z, r, c, s, o) {
  if (skin().shape === 'block') { if (r > 1.4 && !o.rz) { const n = min(9, max(4, round(r))), q = (u) => 1.86 * r * sqrt(max(0, 1 - (2 * u - 1) ** 2)); return stack(k, x, y - r * s[1], z, 2 * r * s[1], n, (u) => q(u) * s[0], (u) => q(u) * s[2], c); } const w = 1.66 * r; return k.add(cube(w * s[0], w * s[1], w * s[2]), c, x, y, z, o); }
  return null;
}
export function postOf(k, x, y, z, r0, r1, h, c, o) {
  const flat = o.rx || o.rz; if (skin().shape !== 'block') return null;
  if (!flat && min(r0, r1) < max(r0, r1) * 0.55 && h > 0.5) return stack(k, x, y, z, h, 5, (u) => 1.8 * (r0 + (r1 - r0) * u), (u) => 1.8 * (r0 + (r1 - r0) * u), c);
  if (flat && h < r0 && r0 > 0.2) return null;
  const w = (r0 + r1) * 0.9; return k.add(cube(w, h, w), c, x, y + h / 2, z, o);
}
const LEAF = ['#5aa83c', '#4c9a37', '#69b545', '#3f8f3c'];
export function plantOf(k, kind, x, z, h, seed, y) {
  const s = skin(), at = (i) => hash(floor(abs(seed)) % 997, i), leaf = lam(`leaf${kind === 'cone' ? 3 : floor(at(1) * 3)}`, () => ({ color: LEAF[kind === 'cone' ? 3 : floor(at(1) * 3)] })), bark = lam('bark', () => ({ color: '#8a5a38' }));
  const puff = (px, py, pz, w, hh = w) => (s.shape === 'facet' ? k.add(new THREE.IcosahedronGeometry(1, 1), leaf, x + px, y + py, z + pz, { s: [w * 0.62, hh * 0.62, w * 0.62], ry: at(px * 9 + py) * 6 }) : k.add(s.shape === 'block' ? cube(w, hh, w) : new RoundedBoxGeometry(w, hh, w, 2, min(w, hh) * 0.12), leaf, x + px, y + py, z + pz));
  const trunk = (th, w) => k.add(s.shape === 'facet' ? new THREE.CylinderGeometry(w * 0.4, w * 0.62, th, 6) : s.shape === 'block' ? cube(w, th, w) : new THREE.CylinderGeometry(w * 0.5, w * 0.58, th, 16), bark, x, y + th / 2, z);
  if (kind === 'bush' || kind === 'hedge') { puff(0, h * 0.42, 0, h * 1.15, h * 0.84); if (kind === 'bush') puff(h * 0.5, h * 0.26, 0.05, h * 0.62, h * 0.52); return k; }
  if (kind === 'cone') { trunk(h * 0.24, h * 0.09); for (let i = 0; i < 4; i++) { const w = h * (0.5 - i * 0.115), yy = h * (0.3 + i * 0.19); if (s.shape === 'facet') k.add(new THREE.ConeGeometry(w * 0.72, h * 0.32, 7), leaf, x, y + yy, z, { ry: i }); else puff(0, yy, 0, w * 1.05, h * 0.19); } return k; }
  const slim = kind === 'tall'; trunk(h * 0.52, h * (slim ? 0.07 : 0.1)); const w = h * (slim ? 0.32 : kind === 'fat' ? 0.6 : 0.5);
  if (s.shape === 'facet') { puff(0, h * 0.68, 0, w * 1.25, h * (slim ? 0.7 : 0.58)); puff(w * 0.42, h * 0.56, w * 0.15, w * 0.8); puff(-w * 0.42, h * 0.6, 0.1, w * 0.72); }
  else { puff(0, h * 0.6, 0, w * 1.15, h * 0.26); puff(0, h * 0.82, 0, w * 0.78, h * 0.2); if (slim) puff(0, h * 0.98, 0, w * 0.5, h * 0.14); }
  return k;
}
/** A mountain of slabs. */
export const peakOf = (k, x, z, r, h, seed, snow, rock) => {
  const n = 12, tone = (c, f) => { const q = `#${new THREE.Color(c).multiplyScalar(f).getHexString()}`; return lam(`far${q}`, () => ({ color: q, fog: false })); };
  for (let i = 0; i < n; i++) { const u = i / n, w = 1.5 * r * (1 - u) ** 1.25 * (0.86 + hash(seed + i, 3) * 0.26) + r * 0.08, top = u > snow - 0.02, f = 0.9 + hash(seed + i, 8) * 0.12, at = x + (hash(seed + i, 5) - 0.5) * r * 0.2; k.add(new THREE.BoxGeometry(w, h / n, w * 0.8), tone(top ? '#eef5fd' : rock, f), at, -2 + (h * (i + 0.5)) / n, z); k.add(new THREE.BoxGeometry(w * 0.3, h / n, 1), tone(top ? '#cfdcf0' : rock, f * (top ? 1 : 0.86)), at + w * 0.35, -2 + (h * (i + 0.5)) / n, z + w * 0.4); }
  return k;
};

/**
 * A painted sign with a cut-out shape, made solid: many thin copies one behind another, or little cubes for block looks.
 * The picture is a canvas; everything that is see-through stays open.
 */
export function solidSign(map, w, h, key) {
  const s = skin(), src = map.image;
  if (s.shape === 'block') {
    const n = 22, m = max(4, round((n * h) / w)), px = canvas(n, m, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, n, m); }).getContext('2d').getImageData(0, 0, n, m).data, a = w / n, deep = a * 1.7, at = [], colour = [], c = new THREE.Color(), one = new THREE.BoxGeometry(a, h / m, deep).toNonIndexed(), P = one.attributes.position, N = one.attributes.normal, normal = [];
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; if (px[i + 3] < 120) continue; c.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.SRGBColorSpace); for (let q = 0; q < P.count; q++) { at.push(P.getX(q) + (x + 0.5) * a - w / 2, P.getY(q) + h / 2 - ((y + 0.5) * h) / m, P.getZ(q) - deep / 2); normal.push(N.getX(q), N.getY(q), N.getZ(q)); colour.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  }
  const n = 22, deep = min(0.16, w * 0.13), at = [], uv = [], normal = []; void key;
  for (let i = 0; i < n; i++) { const z = -deep + (deep * i) / (n - 1), a = w / 2, b = h / 2; at.push(-a, -b, z, a, -b, z, a, b, z, -a, -b, z, a, b, z, -a, b, z); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); for (let q = 0; q < 6; q++) normal.push(0, 0, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const pic = s.pixels ? cardMap(map, w) : map, m = new THREE.MeshStandardMaterial({ map: pic, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, emissive: '#ffffff', emissiveMap: pic, emissiveIntensity: 0.04 }); m.shadowSide = THREE.DoubleSide;
  return new THREE.Mesh(g, m);
}
export const cloudBlocks = () => texture(canvas(24, 12, (g) => { g.fillStyle = '#fff'; for (const [x, y, w, h] of [[2, 6, 19, 3], [5, 4, 11, 3], [9, 2, 5, 3], [16, 5, 6, 2]]) g.fillRect(x, y, w, h); }), true);
export { V, surface };
