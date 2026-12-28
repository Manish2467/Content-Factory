// Real 3D people for the looks in skins.js. They take the same clothes and poses as the drawn cartoon people in world.js.
// The smooth body grew from human.js of the zach-d-films skill (MIT, Artem Novitckii, see skills/animation-skills/LICENSE);
// everyday clothes, women, children, faces that change and hands that reach for things were made for this project.
import * as THREE from 'three';
import { lam } from './engine/kit.ts';
import { Pen } from './engine/toon.ts';
import { HELD } from './things.js';
import { canvas, hash, skin, texture } from './skins.js';

const { PI, sin, cos, abs, max, min, floor, round } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;
const dark = (c, k) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

// ---------------- measures ----------------
// Joints in metres. A block body has straight arms and legs (fore and shin are 0).
const SIZE = {
  smooth: { hip: 0.93, hipX: 0.092, thigh: 0.43, shin: 0.43, waist: 0.2, neck: 0.35, face: 0.07, sx: 0.186, sy: 0.232, arm: 0.28, fore: 0.27, head: 1.36 },
  block: { hip: 0.7, hipX: 0.115, thigh: 0.7, shin: 0, waist: 0.2, neck: 0.5, face: 0, sx: 0.345, sy: 0.4, arm: 0.62, fore: 0, head: 1 },
  toy: { hip: 0.72, hipX: 0.185, thigh: 0.72, shin: 0, waist: 0.2, neck: 0.52, face: 0, sx: 0.55, sy: 0.4, arm: 0.62, fore: 0, head: 1 },
};
SIZE.facet = SIZE.smooth;

// ---------------- shapes ----------------
const shapes = new Map(), shape = (k, make) => { if (!shapes.has(k)) { const g = make(); g.userData.kept = true; shapes.set(k, g); } return shapes.get(k); };
const RING = [[-0.16, 0.15], [-0.08, 0.162], [0, 0.156], [0.1, 0.146], [0.2, 0.158], [0.3, 0.176], [0.4, 0.188], [0.46, 0.184], [0.5, 0.165], [0.535, 0.125], [0.565, 0.08], [0.58, 0.055]];
const girth = (y) => { if (y <= RING[0][0]) return RING[0][1]; for (let i = 0; i < RING.length - 1; i++) { const [a, p] = RING[i], [b, q] = RING[i + 1]; if (y <= b) { const t = (y - a) / (b - a); return p + (q - p) * t * t * (3 - 2 * t); } } return 0.055; };
/** A shell around the body from y0 to y1. gap leaves it open in front, flare widens the bottom. */
const shell = (seg, y0, y1, off, { gap = 0, flare = 0, rows = 18, down = 0 } = {}) => shape(`t${[seg, y0, y1, off, gap, flare, rows, down]}`, () => {
  const n = seg < 12 ? 5 : rows, pts = Array.from({ length: n + 1 }, (_, i) => { const y = y0 + ((y1 - y0) * i) / n; return new THREE.Vector2(girth(max(y, -0.16)) + off + flare * max(0, (0.1 - y) / 0.5) ** 1.2, y - down); });
  const g = new THREE.LatheGeometry(pts, seg, gap / 2, PI * 2 - gap); g.scale(1.12, 1, 0.7); g.computeVertexNormals(); return g;
});
const add = (to, g, m, x = 0, y = 0, z = 0, { r, s } = {}) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (r) o.rotation.set(...r); if (s) o.scale.set(...s); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
const group = (to, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
/** Paint for a colour; what it covers decides how shiny it is. */
const paint = (c, kind = 'cloth') => lam(`${kind === 'cloth' ? 'cloth' : `skin${kind}`}${c}`, () => ({ color: c, ...(kind === 'eye' ? { roughness: 0.15 } : kind === 'flesh' ? { roughness: skin().id === 'zach' ? 0.5 : undefined } : kind === 'open' ? { side: THREE.DoubleSide } : {}) }));

// ---------------- smooth and low-poly people ----------------
function smoothBody(j, o, n) {
  const seg = n ? 8 : 40, S = SIZE.smooth, flesh = paint(o.skin, 'flesh'), top = paint(o.jacket), leg = paint(o.dress ? dark(o.dress, 0.8) : o.pants), shoe = paint(o.boots ?? '#3a2a26');
  const ball = shape(`b${n}`, () => (n ? new THREE.IcosahedronGeometry(1, 1) : new THREE.SphereGeometry(1, 32, 24)));
  const pill = (r, l) => shape(`p${n}${r}${l}`, () => new THREE.CapsuleGeometry(r, l, n ? 1 : 8, n ? 6 : 20).translate(0, -l / 2, 0));
  // One piece from joint to joint, thinner at the far end, round where it meets the next piece.
  const limb = (r0, r1, l) => shape(`l${n}${r0}${r1}${l}`, () => { const k = n ? 2 : 10, p = []; for (let i = 0; i <= k; i++) { const a = -PI / 2 + (i / k) * (PI / 2); p.push(new THREE.Vector2(r1 * cos(a), -l + r1 * sin(a))); } for (let i = 0; i <= k; i++) { const a = (i / k) * (PI / 2); p.push(new THREE.Vector2(r0 * cos(a), r0 * sin(a))); } return new THREE.LatheGeometry(p, n ? 7 : 28); });
  const dot = (to, r, m, x, y, z, s = [1, 1, 1], rot) => add(to, ball, m, x, y, z, { s: s.map((v) => v * r), r: rot });
  add(j.spine, shell(seg, -0.1, 0.2, 0), o.dress ? paint(o.dress) : leg); dot(j.spine, 0.1, o.dress ? paint(o.dress) : leg, 0, -0.09, 0, [1.74, 0.92, 1.08]); add(j.spine, shell(seg, -0.06, 0.2, 0.006), top);
  add(j.chest, shell(seg, 0.17, 0.575, 0.006, { down: 0.2 }), top);
  add(j.neck, shape(`n${n}`, () => new THREE.CylinderGeometry(0.047, 0.058, 0.14, n ? 7 : 24)), flesh, 0, 0.03, 0);
  const bare = Boolean(o.dress || o.vest || /f4f4f4|7a5a3a/.test(o.pants)); // short sleeves for saris, farmers and players
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r', A = j[`${k}Sh`], E = j[`${k}El`], W = j[`${k}Wr`], sleeve = o.coat ? paint(o.coat) : top, low = bare && !o.coat ? flesh : sleeve;
    const f = bare && !o.coat; add(A, limb(0.068, f ? 0.043 : 0.05, 0.28), low); add(A, limb(0.0695, f ? 0.054 : 0.0505, f ? 0.12 : 0.28), sleeve); add(E, limb(f ? 0.043 : 0.05, f ? 0.031 : 0.042, 0.235), low); add(E, limb(0.034, 0.03, 0.27), flesh);
    dot(W, 0.044, flesh, 0, -0.036, 0.004, [0.86, 1.15, 0.62]); if (!n) for (let i = 0; i < 4; i++) add(W, pill(0.0115, 0.032), flesh, -0.026 + i * 0.0172, -0.075, 0.006, { r: [-0.22, 0, 0] }); add(W, pill(0.0125, 0.03), flesh, s * -0.034, -0.032, 0.016, { r: [-0.35, 0, s * -0.55] });
    const H = j[`${k}Hip`], K = j[`${k}Kn`], F = j[`${k}An`];
    add(H, limb(0.086, 0.062, S.thigh), leg); add(K, limb(0.062, 0.052, S.shin - 0.05), leg);
    dot(F, 0.05, shoe, 0, -0.026, 0.045, [1, 0.72, 2.15]); add(F, shape(`h${n}`, () => new THREE.CylinderGeometry(0.052, 0.054, 0.07, n ? 7 : 20)), shoe, 0, 0.01, 0);
  }
  if (o.dress) { j.skirt = add(j.spine, shell(seg, -0.78, 0.14, 0.022, { flare: 0.13 }), paint(o.dress)); add(j.skirt, shell(seg, -0.785, -0.7, 0.026, { flare: 0.132, rows: 2 }), paint(o.drape ?? dark(o.dress, 0.8))); }
  if (o.drape && o.dress) add(j.chest, shape(`d${n}`, () => new THREE.TorusGeometry(0.2, 0.034, n ? 5 : 10, n ? 12 : 48).scale(1.02, 1.32, 1.7)), paint(o.drape), 0, 0.1, 0, { r: [0, 0, 0.62], s: [1, 1, 0.8] });
  if (o.coat) { const c = paint(o.coat, 'open'); add(j.chest, shell(seg, 0.1, 0.56, 0.024, { gap: 0.62, down: 0.2 }), c); add(j.spine, shell(seg, -0.36, 0.13, 0.026, { gap: 0.55, flare: 0.05 }), c); for (const s of [1, -1]) add(j.chest, shape(`lap${n}`, () => new THREE.BoxGeometry(0.05, 0.19, 0.012)), paint(dark(o.coat, 0.88)), s * 0.055, 0.2, 0.146, { r: [0.12, s * 0.42, s * -0.28] }); }
  if (o.vest) { const c = paint(o.vest, 'open'); add(j.chest, shell(seg, 0.1, 0.55, 0.022, { gap: 0.4, down: 0.2 }), c); add(j.spine, shell(seg, -0.1, 0.12, 0.024, { gap: 0.4 }), c); for (const y of [0.03, 0.14]) add(j.spine, shell(seg, y - 0.018, y + 0.018, 0.029, { gap: 0.42, rows: 2 }), paint('#f6f3c4', 'open')); }
  if (!o.dress && !o.coat && !o.vest) add(j.chest, shape(`col${n}`, () => new THREE.TorusGeometry(0.066, 0.015, n ? 4 : 8, n ? 8 : 28).rotateX(PI / 2)), paint(dark(o.jacket, 0.82)), 0, 0.338, 0.004);
  if (o.buttons) for (let i = 0; i < 4; i++) dot(j.chest, 0.011, paint(o.buttons, 'eye'), 0, 0.26 - i * 0.085, girth(0.46 - i * 0.085) * 0.7 + 0.008);
  if (o.scarf) { add(j.chest, shape(`sc${n}`, () => new THREE.TorusGeometry(0.078, 0.034, n ? 5 : 10, n ? 9 : 32).rotateX(PI / 2)), paint(o.scarf), 0, 0.345, 0.008); add(j.chest, shape(`se${n}`, () => new THREE.BoxGeometry(0.07, 0.24, 0.026)), paint(o.scarf), 0.05, 0.22, 0.145, { r: [-0.06, 0, 0.06] }); }
  if (o.scope) { add(j.chest, shape(`st${n}`, () => new THREE.TorusGeometry(0.088, 0.009, n ? 4 : 8, n ? 12 : 40).scale(1, 1.75, 1)), paint('#2b3246'), 0, 0.2, 0.15, { r: [-0.12, 0, 0] }); dot(j.chest, 0.024, paint('#c6d0de', 'eye'), 0, 0.045, 0.158, [1, 1, 0.5]); }
  smoothHead(j, o, n, { ball, dot, pill, flesh });
}
function smoothHead(j, o, n, { ball, dot, pill, flesh }) {
  const H = j.head, hair = paint(o.hair ?? '#2a211f', 'hair'), her = ['long', 'bun', 'nurse'].includes(o.hat), black = paint('#17131a', 'eye'), jaw = group(H, 0, 0.06, 0);
  add(H, shape(`skull${n}${her}`, () => { const g = n ? new THREE.IcosahedronGeometry(1, 2) : new THREE.SphereGeometry(1, 48, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), d = max(0, -y), f = 1 - (her ? 0.3 : 0.22) * d * d; p.setXYZ(i, p.getX(i) * f * 0.097, y * 0.128, p.getZ(i) * (1 - 0.12 * d * d) * 0.102 + d * 0.006); } g.computeVertexNormals(); return g; }), flesh, 0, 0.078, 0);
  dot(H, 0.017, flesh, 0, 0.083, 0.1, [0.8, 1.9, 1]); dot(H, 0.0175, flesh, 0, 0.066, 0.108, [1.2, 0.95, 1.05]);
  const lids = [], brows = [], irises = [];
  for (const s of [1, -1]) {
    dot(H, 0.026, paint('#f6f3ee', 'eye'), s * 0.038, 0.106, 0.074, [1, 1.08, 1]); irises.push(dot(H, 0.0158, paint('#4a2c18', 'eye'), s * 0.037, 0.105, 0.0935, [1, 1, 0.5]), dot(H, 0.0092, black, s * 0.0368, 0.105, 0.0988, [1, 1, 0.4])); if (!n) irises.push(dot(H, 0.0038, paint('#ffffff', 'eye'), s * 0.0368 + 0.005, 0.111, 0.1012));
    lids.push(add(H, shape(`lid${n}`, () => new THREE.SphereGeometry(0.0285, n ? 7 : 24, n ? 4 : 12, 0, PI * 2, 0, 1.3)), flesh, s * 0.038, 0.106, 0.0735));
    if (her) dot(H, 0.0045, black, s * 0.056, 0.122, 0.0915, [1.7, 0.6, 0.6], [0, 0, s * 0.5]);
    const b = group(H, s * 0.039, 0.147, 0.087); add(b, shape(`brow${n}`, () => new THREE.CapsuleGeometry(0.0046, 0.031, n ? 1 : 4, n ? 5 : 8).rotateZ(PI / 2)), hair, 0, 0, 0, { r: [0, s * 0.35, 0], s: [1, her ? 0.75 : 1.2, 0.7] }); brows.push(b);
    dot(H, 0.023, flesh, s * 0.089, 0.096, -0.004, [0.4, 1, 0.7]); if (her && !n) dot(H, 0.0065, paint('#f0c24a', 'eye'), s * 0.095, 0.071, 0);
  }
  const red = paint(her ? '#b9434f' : '#9d5548', 'eye'), inside = dot(H, 0.02, paint('#3a0f12'), 0, 0.028, 0.0955, [1.1, 0.1, 0.4]), teeth = dot(H, 0.0155, paint('#fbf8f0', 'eye'), 0, 0.036, 0.0975, [1.25, 0.3, 0.4]);
  // One lip line for every feeling: a curve whose ends go up or down.
  const line = (bend) => add(H, shape(`lip${n}${bend}`, () => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-0.028, bend * 0.011, 0), V(0, -bend * 0.011, 0.014), V(0.028, bend * 0.011, 0)), n ? 5 : 16, 0.0037, n ? 4 : 8)), red, 0, 0.031, 0.0935), lips = { up: line(1), flat: line(0.12), down: line(-1) };
  if (o.moustache) dot(H, 0.02, paint(o.moustache, 'hair'), 0, 0.046, 0.101, [1.55, 0.42, 0.5]);
  const cap = (m, r, open, y, tilt, s = [0.92, 1.12, 1.05]) => add(H, shape(`cap${n}${r}${open}`, () => new THREE.SphereGeometry(r, n ? 9 : 44, n ? 5 : 22, 0, PI * 2, 0, open)), m, 0, y, -0.007, { r: [tilt, 0, 0], s });
  const hat = o.hat, over = !['hair', 'long', 'bun', null, undefined].includes(hat);
  if (hat !== null) {
    cap(hair, 0.107, 1.42, 0.106, her ? -0.36 : -0.44); for (const s of [1, -1]) dot(H, 0.021, hair, s * 0.086, 0.12, -0.004, [0.4, 1.4, 1]);
    if (!over) { if (her) for (const s of [1, -1]) dot(H, 0.066, hair, s * 0.042, 0.176, 0.043, [1, 0.6, 0.85], [0.4, 0, s * -0.7]); else { dot(H, 0.07, hair, 0.012, 0.196, 0.032, [1.12, 0.52, 0.95], [0.2, 0, -0.2]); dot(H, 0.05, hair, -0.04, 0.19, 0.02, [1, 0.6, 1]); } }
    if (o.hair === '#c9c5be') dot(H, 0.03, paint('#d9d5cd', 'hair'), 0, 0.0, 0.082, [1.3, 0.9, 0.5]);
  }
  if (hat === 'long' || o.long) { dot(H, 0.1, hair, 0, 0.06, -0.05, [1.06, 1.6, 0.62]); dot(H, 0.075, hair, 0, -0.075, -0.066, [1.25, 1.35, 0.5]); for (const s of [1, -1]) dot(H, 0.036, hair, s * 0.092, 0.035, -0.022, [0.62, 2.7, 0.95]); }
  if (hat === 'bun' || hat === 'nurse') { dot(H, 0.05, hair, 0, 0.13, -0.125); if (o.dress) dot(H, 0.0068, paint('#c62f3a', 'eye'), 0, 0.146, 0.098, [1, 1, 0.5]); }
  const c = paint(o.cap ?? { hardhat: '#f5b82e', police: '#2b3f63', beanie: '#2f7f8f', cap: '#c93b34' }[hat] ?? '#f7f7f4', hat === 'hardhat' ? 'eye' : 'cloth'), tube = (a, b, h, m, y, more) => add(H, shape(`hat${n}${a}${b}${h}`, () => new THREE.CylinderGeometry(a, b, h, n ? 9 : 40)), m, 0, y, -0.005, more), peak = (m, z = 0.1) => add(H, shape(`peak${n}`, () => new THREE.CylinderGeometry(0.075, 0.075, 0.011, n ? 9 : 32)), m, 0, 0.152, z, { s: [1.02, 1, 0.95], r: [0.16, 0, 0] });
  if (hat === 'hardhat') { cap(c, 0.121, 1.5, 0.118, -0.1); tube(0.125, 0.138, 0.014, c, 0.138, { s: [0.96, 1, 1.18] }); add(H, shape(`rib${n}`, () => new THREE.TorusGeometry(0.128, 0.011, 6, n ? 8 : 24, PI).rotateY(PI / 2)), c, 0, 0.12, -0.007, { s: [1, 1.1, 1.04] }); }
  if (hat === 'cap' || hat === 'police') { cap(c, 0.116, 1.42, 0.12, -0.14); peak(hat === 'police' ? paint('#14192a', 'eye') : c); if (hat === 'police') { tube(0.13, 0.115, 0.035, c, 0.222); dot(H, 0.017, paint('#e8c45a', 'eye'), 0, 0.19, 0.115, [1, 1.2, 0.5]); } }
  if (hat === 'beanie') { cap(c, 0.118, 1.42, 0.112, -0.2); tube(0.116, 0.116, 0.035, paint(dark(o.cap ?? '#2f7f8f', 0.82)), 0.142, { r: [-0.16, 0, 0], s: [0.92, 1, 1.02] }); if (!o.mask) dot(H, 0.028, paint('#f3efe6'), 0, 0.245, -0.03); }
  if (hat === 'chef') { tube(0.1, 0.095, 0.085, c, 0.21); for (const [x, y, z] of [[0, 0.29, 0], [0.065, 0.275, 0.02], [-0.065, 0.275, 0.02], [0.03, 0.275, -0.06], [-0.03, 0.28, 0.06]]) dot(H, 0.062, c, x, y, z); }
  if (hat === 'nurse') { tube(0.072, 0.064, 0.052, paint('#ffffff'), 0.222, { r: [-0.12, 0, 0], s: [1.15, 1, 0.8] }); for (const [w, h] of [[0.03, 0.009], [0.009, 0.03]]) add(H, shape(`x${w}`, () => new THREE.BoxGeometry(w, h, 0.006)), paint('#d8323a'), 0, 0.224, 0.052); }
  if (hat === 'topi') { tube(0.078, 0.104, 0.105, paint('#b83a4a'), 0.2, { r: [-0.1, 0, 0.06], s: [0.95, 1, 1.05] }); for (let i = 0; i < (n ? 7 : 12); i++) { const a = (i / (n ? 7 : 12)) * PI * 2; dot(H, 0.0095, paint(i % 2 ? '#f2d28a' : '#2c8c6b'), sin(a) * 0.092, 0.192 + (i % 2) * 0.022, cos(a) * 0.1 - 0.005, [1, 1.5, 1]); } }
  if (hat === 'grad') { cap(paint('#232a4a'), 0.114, 1.4, 0.115, -0.12); add(H, shape(`board${n}`, () => new THREE.BoxGeometry(0.29, 0.012, 0.29).rotateY(PI / 4)), paint('#232a4a'), 0, 0.236, -0.005); add(H, pill(0.006, 0.1), paint('#f2b632'), 0.115, 0.235, 0.05); dot(H, 0.014, paint('#f2b632'), 0.115, 0.13, 0.05, [1, 1.6, 1]); }
  if (o.mask) { dot(H, 0.087, paint(o.mask), 0, 0.045, 0.026, [1.12, 0.62, 1.05]); dot(H, 0.06, paint(o.mask), 0, 0.012, 0.05, [1.1, 0.8, 1]); }
  void ball;
  j.face = ({ mood, say, lid }) => {
    const open = say ? { a: 0.95, b: 0.5, c: 0.28 }[say] : mood === 'laugh' ? 0.8 : mood === 'grin' ? 0.34 : mood === 'shock' ? 1 : 0;
    jaw.rotation.x = open * 0.16; inside.visible = open > 0 && !o.mask; inside.scale.set(0.02 * (say || mood === 'shock' ? 1.05 : 1.5), 0.02 * (0.2 + open * 0.95), 0.008); inside.position.y = 0.03 - open * 0.007; teeth.visible = inside.visible && mood !== 'shock'; teeth.position.y = 0.034 + open * 0.0035; teeth.scale.x = 0.0155 * (say ? 1.15 : 1.65);
    const kind = ['sad', 'nervous', 'stern', 'cry'].includes(mood) ? 'down' : mood === 'neutral' || mood === 'sleep' ? 'flat' : 'up'; for (const [k, m] of Object.entries(lips)) m.visible = !o.mask && !inside.visible && k === kind;
    const shut = lid > 0.75 || mood === 'smile_closed' || mood === 'sleep'; for (const m of irises) m.visible = !shut;
    lids.forEach((l) => { l.rotation.x = mix(mood === 'smile_closed' || mood === 'sleep' ? 1.35 : mood === 'shock' ? -0.95 : -0.62, 1.35, lid); });
    brows.forEach((b, i) => { const s = i ? -1 : 1; b.rotation.z = s * ({ stern: 0.5, sad: -0.42, nervous: -0.35, cry: -0.45, shock: -0.12 }[mood] ?? -0.06); b.position.y = 0.147 + ({ shock: 0.012, laugh: 0.007, grin: 0.005, stern: -0.007 }[mood] ?? 0) + (say === 'a' ? 0.003 : 0); });
  };
}

// ---------------- people made of blocks ----------------
/** toy = rounded plastic with a printed face, otherwise square with a face of big dots. */
function blockBody(j, o, toy) {
  const S = toy ? SIZE.toy : SIZE.block, H = toy ? [0.44, 0.4, 0.44] : [0.45, 0.45, 0.45], B = toy ? [0.74, 0.72, 0.37] : [0.46, 0.7, 0.235], L = toy ? 0.365 : 0.228;
  const cube = (w, h, d) => shape(`k${toy}${w},${h},${d}`, () => { const g = toy ? rounded(w, h, d) : new THREE.BoxGeometry(w, h, d); if (!toy) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const f = floor(i / 4), [a, b] = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); } } return g; });
  const put = (to, w, h, d, c, x, y, z, kind) => add(to, cube(w, h, d), typeof c === 'string' ? paint(c, kind) : c, x, y, z);
  const shirt = o.coat ?? (o.dress ? o.jacket : o.jacket), leg = o.dress ? dark(o.dress, 0.86) : o.pants, bare = Boolean(o.dress || o.vest);
  put(j.spine, B[0], B[1], B[2], shirt, 0, B[1] / 2 - 0.0, 0); const face = B[2] / 2 + 0.006;
  if (o.coat) put(j.spine, B[0] * 0.3, B[1] * 0.96, 0.02, o.jacket, 0, B[1] / 2, face - 0.004);
  if (o.dress) { put(j.spine, B[0] + 0.05, 0.36, B[2] + 0.06, o.dress, 0, -0.16, 0); if (o.drape) { const m = put(j.spine, 0.15, B[1] * 1.16, B[2] + 0.03, o.drape, 0, B[1] / 2, 0); m.rotation.z = 0.5; m.scale.y = 0.94; } }
  if (o.vest) { for (const s of [1, -1]) put(j.spine, B[0] * 0.4, B[1] * 0.98, B[2] + 0.03, o.vest, s * B[0] * 0.31, B[1] / 2, 0); put(j.spine, B[0] + 0.03, 0.07, B[2] + 0.045, '#f6f3c4', 0, B[1] * 0.3, 0); }
  if (o.scarf) put(j.spine, B[0] * 0.8, 0.1, B[2] + 0.05, o.scarf, 0, B[1] - 0.05, 0);
  if (o.scope) { put(j.spine, 0.035, 0.3, 0.02, '#2b3246', -0.1, B[1] - 0.16, face + 0.012); put(j.spine, 0.035, 0.3, 0.02, '#2b3246', 0.1, B[1] - 0.16, face + 0.012); put(j.spine, 0.2, 0.035, 0.02, '#2b3246', 0, B[1] - 0.3, face + 0.012); put(j.spine, 0.07, 0.07, 0.03, '#c6d0de', 0, B[1] - 0.35, face + 0.014); }
  if (o.buttons) for (let i = 0; i < 3; i++) put(j.spine, 0.04, 0.04, 0.02, o.buttons, 0, B[1] - 0.16 - i * 0.16, face);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r', A = j[`${k}Sh`], G = j[`${k}Hip`], reach = S.arm + 0.09;
    put(A, L, reach * 0.36, L, shirt, 0, 0.09 - reach * 0.18, 0); put(A, L * 0.995, reach * 0.42, L * 0.995, bare ? o.skin : shirt, 0, 0.09 - reach * 0.57, 0, bare ? 'flesh' : 'cloth'); put(A, L * 0.99, reach * 0.22, L * 0.99, o.skin, 0, 0.09 - reach * 0.89, 0, 'flesh');
    put(G, L * 0.985, S.thigh * 0.78, L * 0.985, leg, 0, -S.thigh * 0.39, 0); put(G, L * 1.0, S.thigh * 0.22, L * (toy ? 1.12 : 1.06), o.boots ?? '#3a2a26', 0, -S.thigh * 0.89, toy ? 0.02 : 0.006);
  }
  // Head
  const h = group(j.head, 0, H[1] / 2, 0), hair = o.hair ?? '#2a211f', her = ['long', 'bun', 'nurse'].includes(o.hat), skull = toy ? add(h, shape('toyhead', () => { const r = 0.05, p = [[0, -0.2], [0.17, -0.2], [0.205, -0.185], [0.22, -0.15], [0.22, 0.15], [0.205, 0.185], [0.17, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)); void r; return new THREE.LatheGeometry(p, 48); }), paint(o.skin, 'flesh')) : put(h, ...H, o.skin, 0, 0, 0, 'flesh');
  const looks = new Map(), sheet = (mood, say, shut) => { const k = `${mood}${say}${shut}`; if (!looks.has(k)) looks.set(k, toy ? toyFace(mood, say, shut, her) : dotFace(o, mood, say, shut, her)); return looks.get(k); };
  const front = toy ? shape('toyface', () => new THREE.CylinderGeometry(0.2215, 0.2215, 0.34, 32, 1, true, -0.95, 1.9)) : shape('dotface', () => new THREE.PlaneGeometry(H[0], H[1]));
  const print = new THREE.MeshStandardMaterial({ transparent: toy, roughness: toy ? 0.35 : 1, map: sheet('smile', null, false) }), f = add(h, front, print, 0, 0, toy ? 0 : H[2] / 2 + 0.003); f.castShadow = false; void skull;
  j.face = ({ mood, say, lid }) => { const m = sheet(mood, say, lid > 0.6 || mood === 'sleep' || mood === 'smile_closed'); if (print.map !== m) { print.map = m; } };
  j.end = () => { for (const t of looks.values()) t.dispose(); print.dispose(); };
  const w = H[0] + 0.03, up = H[1] / 2, hat = o.hat;
  const wig = () => { if (hat === null) return; put(h, w, 0.12, H[2] + 0.03, hair, 0, up - 0.03, 0, 'hair'); put(h, w, H[1] * (her ? 1 : 0.62), 0.12, hair, 0, up - H[1] * (her ? 0.5 : 0.31), -H[2] / 2 + 0.03, 'hair'); for (const s of [1, -1]) put(h, 0.05, H[1] * (her ? 0.8 : 0.36), H[2] * 0.66, hair, s * (w / 2 - 0.012), up - H[1] * (her ? 0.4 : 0.18), -0.06, 'hair'); };
  wig(); if (toy && !her && hat !== null) { put(h, 0.3, 0.1, 0.3, hair, 0.03, up + 0.05, 0.05, 'hair'); put(h, 0.2, 0.1, 0.24, hair, -0.09, up + 0.03, 0.08, 'hair'); }
  if (hat === 'long') put(h, w, 0.3, 0.11, hair, 0, -up - 0.08, -H[2] / 2 + 0.02, 'hair'); if (hat === 'bun' || hat === 'nurse') put(h, 0.18, 0.18, 0.16, hair, 0, 0.08, -H[2] / 2 - 0.09, 'hair');
  const c = o.cap ?? { hardhat: '#f5b82e', police: '#2b3f63', beanie: '#2f7f8f', cap: '#c93b34', grad: '#232a4a', topi: '#b83a4a' }[hat] ?? '#f7f7f4';
  if (['hardhat', 'police', 'beanie', 'cap', 'grad', 'topi'].includes(hat)) put(h, w + 0.03, 0.16, H[2] + 0.06, c, 0, up + 0.03, 0);
  if (hat === 'hardhat') { put(h, w + 0.11, 0.035, H[2] + 0.17, c, 0, up - 0.04, 0.02); put(h, 0.09, 0.05, H[2] + 0.06, dark(c, 1.1), 0, up + 0.13, 0); }
  if (hat === 'cap' || hat === 'police') put(h, w * 0.9, 0.035, 0.18, hat === 'police' ? '#14192a' : c, 0, up - 0.03, H[2] / 2 + 0.1); if (hat === 'police') put(h, 0.08, 0.08, 0.03, '#e8c45a', 0, up + 0.04, H[2] / 2 + 0.04);
  if (hat === 'topi') { put(h, w - 0.06, 0.09, H[2] - 0.05, c, 0.02, up + 0.14, 0); for (let i = 0; i < 5; i++) put(h, 0.05, 0.05, 0.02, i % 2 ? '#f2d28a' : '#2c8c6b', -0.18 + i * 0.09, up + 0.03, H[2] / 2 + 0.035); }
  if (hat === 'grad') { put(h, 0.62, 0.03, 0.62, c, 0, up + 0.13, 0); put(h, 0.03, 0.2, 0.03, '#f2b632', 0.28, up + 0.03, 0.28); }
  if (hat === 'chef') { put(h, w, 0.16, H[2] + 0.02, c, 0, up + 0.07, 0); put(h, w + 0.12, 0.17, H[2] + 0.13, c, 0, up + 0.22, 0); } if (hat === 'nurse') { put(h, 0.28, 0.11, 0.16, '#fff', 0, up + 0.08, 0.1); put(h, 0.07, 0.024, 0.02, '#d8323a', 0, up + 0.08, 0.186); put(h, 0.024, 0.07, 0.02, '#d8323a', 0, up + 0.08, 0.187); }
  if (o.mask) put(h, H[0] + 0.012, 0.17, H[2] + 0.02, o.mask, 0, -0.13, 0);
}
const rounded = (w, h, d, r = 0.035) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelOffset: -0.015, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -(d - 0.03) / 2); return g; };
const DOTS = 16;
function dotFace(o, mood, say, shut, her) {
  return texture(canvas(DOTS, DOTS, (g) => {
    const p = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, hair = o.hair ?? '#2a211f'; p(0, 0, 16, 16, o.skin); for (let i = 0; i < 256; i++) { g.fillStyle = `rgba(90,40,20,${hash(i, 3) * 0.07})`; g.fillRect(i % 16, floor(i / 16), 1, 1); }
    if (o.hat !== null) { p(0, 0, 16, 3, hair); p(0, 3, 1, her ? 9 : 3, hair); p(15, 3, 1, her ? 9 : 3, hair); if (her) { p(1, 3, 3, 1, hair); p(12, 3, 3, 1, hair); } }
    const low = ['stern'].includes(mood), high = ['shock', 'sad', 'nervous'].includes(mood); for (const s of [0, 1]) { const x = s ? 10 : 3; if (low || high) p(x, low ? 6 : 5, 3, 1, dark(hair, 1.4)); if (shut) p(x, 8, 3, 1, dark(o.skin, 0.62)); else { p(x, 7, 3, 2, '#fff'); p(s ? 10 : 5, 7, 1, 2, '#3b2415'); if (her) p(s ? 13 : 2, 7, 1, 1, '#2a1a18'); } }
    p(7, 9, 2, 1, dark(o.skin, 0.8)); const m = '#7a2a30', open = say ? { a: 3, b: 2, c: 1 }[say] : mood === 'laugh' || mood === 'shock' ? 3 : mood === 'grin' ? 2 : 0;
    if (open && !say && mood !== 'shock') { p(4, 10, 1, 1, m); p(11, 10, 1, 1, m); p(5, 11, 6, 1, '#fff'); p(6, 12, 4, open - 1, '#4a1418'); } else if (open) { p(mood === 'shock' || say === 'b' ? 6 : 5, 11, mood === 'shock' || say === 'b' ? 4 : 6, open, '#4a1418'); } else if (['sad', 'nervous', 'cry'].includes(mood)) { p(6, 12, 4, 1, m); p(5, 13, 1, 1, m); p(10, 13, 1, 1, m); } else if (['neutral', 'stern', 'sleep'].includes(mood)) p(6, 12, 4, 1, m); else { p(6, 13, 4, 1, m); p(5, 12, 1, 1, m); p(10, 12, 1, 1, m); }
    if (o.moustache) p(5, 10, 6, 1, o.moustache);
  }), true);
}
function toyFace(mood, say, shut, her) {
  return texture(canvas(384, 324, (g) => {
    g.strokeStyle = g.fillStyle = '#16141c'; g.lineCap = 'round'; g.lineWidth = 11; const low = mood === 'stern', sad = ['sad', 'nervous', 'cry'].includes(mood);
    for (const s of [-1, 1]) { const x = 192 + s * 62; if (shut) { g.beginPath(); g.arc(x, 128, 24, mood === 'sleep' ? 0.2 : PI + 0.2, mood === 'sleep' ? PI - 0.2 : -0.2); g.stroke(); } else { g.beginPath(); g.ellipse(x, 122, 19, mood === 'shock' ? 37 : 30, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 6, 110, 7, 0, 7); g.fill(); g.fillStyle = '#16141c'; if (her) for (const q of [0, 1]) { g.lineWidth = 6; g.beginPath(); g.moveTo(x + s * 15, 104 + q * 12); g.lineTo(x + s * 33, 92 + q * 15); g.stroke(); g.lineWidth = 11; } } g.beginPath(); g.moveTo(x - 26, 66 + (low ? s * -13 : sad ? s * 11 : 0)); g.lineTo(x + 26, 66 + (low ? s * 13 : sad ? s * -11 : 0)); g.lineWidth = 9; if (low || sad || mood === 'shock') g.stroke(); g.lineWidth = 11; }
    const open = say ? { a: 42, b: 27, c: 16 }[say] : mood === 'laugh' ? 48 : mood === 'shock' ? 40 : mood === 'grin' ? 34 : 0;
    if (open && (say || mood === 'shock')) { g.fillStyle = '#5a1620'; g.beginPath(); g.ellipse(192, 232, say === 'b' || mood === 'shock' ? 26 : 42, open * 0.75, 0, 0, 7); g.fill(); g.stroke(); } else if (open) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(118, 206); g.quadraticCurveTo(192, 206 + open * 2.3, 266, 206); g.closePath(); g.fill(); g.stroke(); } else { g.beginPath(); if (sad) g.arc(192, 276, 56, PI + 0.6, -0.6); else if (mood === 'neutral' || low || mood === 'sleep') { g.moveTo(150, 230); g.lineTo(234, 230); } else g.arc(192, 172, 74, 0.45, PI - 0.45); g.stroke(); }
  }));
}

// ---------------- things in the hand ----------------
// Built with the same parts as the places, so they take on the look too. The hand is at 0,0,0; +z is towards the viewer.
const THING = {
  phone: (k) => k.box(0, -0.03, 0.02, 0.1, 0.2, 0.016, '#20263a', { r: 0.012 }).box(0, -0.015, 0.03, 0.084, 0.17, 0.004, '#7fd8f0', { r: 0.003 }),
  cup: (k) => k.cyl(0, -0.02, 0.05, 0.036, 0.045, 0.09, '#c96a3a').ring(0.05, 0.025, 0.05, 0.022, 0.007, '#c96a3a').cyl(0, 0.066, 0.05, 0.038, 0.038, 0.006, '#5a2f1a'),
  glass: (k) => k.cyl(0, -0.04, 0.05, 0.033, 0.042, 0.13, '#d8eef7').cyl(0, -0.03, 0.05, 0.036, 0.043, 0.09, '#6fc3ea'),
  book: (k) => { for (const s of [-1, 1]) k.box(s * 0.095, -0.03, 0.04, 0.19, 0.25, 0.022, '#c8463f', { ry: s * -0.32, r: 0.006 }).box(s * 0.092, -0.018, 0.03, 0.17, 0.225, 0.024, '#fdf8ea', { ry: s * -0.32, r: 0.004 }); },
  paper: (k) => { k.box(0, -0.04, 0.04, 0.2, 0.27, 0.008, '#fdfaf0', { r: 0.003 }); for (let i = 0; i < 4; i++) k.box(-0.01 * (i % 2), 0.17 - i * 0.048, 0.046, 0.14 - (i % 2) * 0.03, 0.01, 0.005, '#8a93a8', { r: 0.002 }); },
  money: (k) => { for (const q of [-1, 0, 1]) k.box(q * 0.045, -0.02, 0.03 + q * 0.007, 0.085, 0.19, 0.006, q ? '#7cc08a' : '#9ad3a0', { rz: q * -0.3, r: 0.003 }); k.ball(0, 0.085, 0.036, 0.022, '#e3f4e2', [1, 1, 0.3]); },
  bowl: (k) => k.cyl(0, -0.04, 0.06, 0.05, 0.1, 0.075, '#d9dfe6').cyl(0, 0.022, 0.06, 0.09, 0.09, 0.018, '#f0b13a'),
  bottle: (k) => k.cyl(0, -0.05, 0.04, 0.036, 0.036, 0.13, '#c56a2f').cyl(0, 0.08, 0.04, 0.024, 0.024, 0.034, '#f3f3f0').cyl(0, -0.02, 0.04, 0.0375, 0.0375, 0.06, '#fdf6e6'),
  spoon: (k) => k.cyl(0, -0.03, 0.03, 0.006, 0.006, 0.15, '#c9ced6').ball(0, 0.14, 0.03, 0.026, '#dfe4ea', [1, 1.35, 0.4]),
  spanner: (k) => k.box(0, -0.05, 0.03, 0.026, 0.23, 0.014, '#a9b2bd', { r: 0.005 }).ring(0, 0.21, 0.03, 0.03, 0.013, '#a9b2bd', { rz: -PI / 4 + PI / 2 + 0.6, arc: PI * 1.55 }),
  brush: (k) => k.cyl(0, -0.05, 0.03, 0.01, 0.01, 0.17, '#8a5a34').box(0, 0.11, 0.03, 0.07, 0.07, 0.03, '#5a9bd6'),
  camera: (k) => k.box(0, -0.05, 0.04, 0.2, 0.13, 0.08, '#2b303d', { r: 0.015 }).box(-0.04, 0.08, 0.04, 0.07, 0.03, 0.05, '#2b303d').cyl(0, -0.02, 0.1, 0.045, 0.045, 0.07, '#3d4456', { rx: PI / 2 }).cyl(0, 0.0, 0.136, 0.034, 0.034, 0.01, '#8fb8d8', { rx: PI / 2 }),
  mic: (k) => k.cyl(0, -0.08, 0.03, 0.015, 0.021, 0.14, '#3a4050').ball(0, 0.09, 0.03, 0.037, '#8e97a6'),
  tablet: (k) => { k.box(0, -0.05, 0.04, 0.26, 0.19, 0.014, '#232a3b', { r: 0.012 }).box(0, -0.035, 0.049, 0.23, 0.16, 0.004, '#e8f1f8', { r: 0.003 }); for (let i = 0; i < 4; i++) k.box(-0.072 + i * 0.048, -0.02, 0.054, 0.03, 0.03 + i * 0.026, 0.004, i === 3 ? '#ef8a4a' : '#5b9bd8', { r: 0.002 }); },
  bag: (k) => k.ring(0, -0.045, 0, 0.048, 0.008, '#a84a2c', { arc: PI }).box(0, -0.27, 0, 0.21, 0.225, 0.1, '#e8764f', { r: 0.015 }),
  rag: (k) => k.ball(0, 0, 0.03, 0.055, '#f3e3b0', [1.1, 0.6, 0.8]),
  hoe: (k) => k.cyl(0, -0.62, 0.02, 0.017, 0.017, 1.15, '#8a5a34').box(0.09, 0.5, 0.02, 0.2, 0.055, 0.02, '#8d959f', { rz: -0.14 }),
  bat: (k) => k.cyl(0, -0.08, 0.02, 0.016, 0.016, 0.17, '#2f3a55').box(0, 0.08, 0.02, 0.1, 0.46, 0.045, '#e8c98f', { r: 0.02 }),
  trophy: (k) => { k.box(0, -0.05, 0.05, 0.11, 0.04, 0.09, '#6b4632').cyl(0, -0.01, 0.05, 0.026, 0.018, 0.06, '#d99a1f').cyl(0, 0.05, 0.05, 0.035, 0.075, 0.12, '#f0b72f'); for (const s of [-1, 1]) k.ring(s * 0.075, 0.115, 0.05, 0.032, 0.009, '#f0b72f'); },
  scroll: (k) => k.cyl(0, -0.11, 0.03, 0.028, 0.028, 0.24, '#fbf3dc', { rz: 1.15 }).cyl(0, 0, 0.03, 0.031, 0.031, 0.026, '#d8423d', { rz: 1.15 }),
  thermometer: (k) => k.cyl(0, -0.04, 0.03, 0.009, 0.009, 0.16, '#f3f6f8').ball(0, -0.045, 0.03, 0.017, '#e03b3b').box(0, -0.02, 0.04, 0.006, 0.09, 0.004, '#e03b3b', { r: 0.001 }),
  key: (k) => k.ring(0, 0.03, 0.03, 0.03, 0.009, '#e9b83d').cyl(0, 0.055, 0.03, 0.008, 0.008, 0.12, '#e9b83d').box(0.02, 0.15, 0.03, 0.035, 0.012, 0.01, '#e9b83d', { r: 0.003 }),
  guitar: (k) => { k.ball(-0.12, -0.05, 0.05, 0.14, '#d98a3a', [1, 0.95, 0.3]).ball(0.03, 0.02, 0.05, 0.1, '#d98a3a', [1, 0.95, 0.4]).ball(-0.05, -0.02, 0.085, 0.036, '#3a2417', [1, 1, 0.3]); k.box(0.28, 0.06, 0.06, 0.42, 0.04, 0.025, '#6b4632', { rz: 0.42 }); },
  baby: (k) => baby(k, 'wrap', { suit: '#f3c54b', skin: '#f1c39a' }, 0.62, 0, -0.06, 0.1),
};
/** A baby: sitting, lying down or wrapped. */
export function baby(k, how, o, s = 1, x = 0, y = 0, z = 0) {
  const suit = o.suit, flesh = o.skin ?? '#f1c39a', head = (hx, hy, hz) => { k.ball(hx, hy, hz, 0.115, flesh, [1.02, 0.98, 1]); k.ball(hx, hy + 0.045, hz - 0.018, 0.1, o.hat ?? '#4a3226', [1.05, 0.86, 1]); for (const q of [1, -1]) k.ball(hx + q * 0.04, hy - 0.002, hz + 0.105, 0.0145, '#17131a').ball(hx + q * 0.062, hy - 0.032, hz + 0.09, 0.022, '#ec9f8c', [1, 0.7, 0.4]).ball(hx + q * 0.115, hy, hz, 0.024, flesh); k.ball(hx, hy - 0.018, hz + 0.115, 0.011, flesh).ball(hx, hy - 0.05, hz + 0.1, 0.021, '#b34a50', [1, 0.45, 0.4]); };
  return k.sub(x, y, z, () => {
    if (how === 'sit') { k.ball(0, 0.15, 0, 0.15, suit, [1, 1.05, 0.9]); for (const q of [1, -1]) k.ball(q * 0.12, 0.055, 0.12, 0.062, suit, [0.9, 0.85, 1.7]).ball(q * 0.13, 0.06, 0.235, 0.044, flesh).ball(q * 0.155, 0.17, 0.065, 0.045, suit, [0.85, 1.3, 1.1]).ball(q * 0.17, 0.115, 0.115, 0.032, flesh); head(0, 0.385, 0.01); }
    else if (how === 'lie') { k.ball(0.06, 0.1, 0, 0.14, suit, [1.6, 0.75, 0.95]); for (const q of [1, -1]) k.ball(0.3, 0.09, q * 0.07, 0.055, suit, [1.8, 0.8, 0.9]).ball(0.4, 0.09, q * 0.07, 0.04, flesh); k.sub(-0.24, 0.1, 0, () => head(0, 0, 0), null, {}).rotation.set(-0.9, 0, 0.5); }
    else { k.ball(0.06, 0, 0, 0.14, suit, [1.7, 0.85, 0.85]).ball(-0.06, 0.02, 0, 0.128, '#fff4d8', [1, 0.95, 0.9]); k.sub(-0.17, 0.05, 0.02, () => head(0, 0, 0), null, {}).rotation.set(-0.35, 0.25, 0.6); }
  }, (g, t) => { g.scale.setScalar(s * (1 + sin(t * 2.4) * 0.012)); g.rotation.z = how === 'sit' ? sin(t * 2.2) * 0.07 : 0; }, { s });
}
const nameOf = (f) => Object.keys(HELD).find((k) => HELD[k] === f);

// ---------------- poses ----------------
// Where a hand goes, measured from its own shoulder: [outwards, up, forwards], and the way the elbow points.
const LOW = [0.35, -0.6, -1], OUT = [1, -0.55, -0.2];
const arms = (p, b, tt, walk) => {
  const rest = { at: [0.07, -0.535, 0.05], el: [0.3, 0, -1] }, sw = walk ? sin(walk) : 0, hang = (s) => ({ at: [0.05, -0.51 + abs(sw) * 0.03, 0.05 + s * sw * 0.24], el: [0.3, 0, -1] }), both = (at, el) => [{ at, el }, { at, el }];
  const idle = walk ? [hang(1), hang(-1)] : p.sit ? both([-0.03, -0.36, 0.3], LOW) : [rest, rest];
  switch (p.arms) {
    case 'cheer': return [0, 1].map((i) => ({ at: [0.2 + sin(tt * 4 + i) * 0.03, 0.47 + b * 0.035, 0.08], el: [1, 0.1, -0.2] }));
    case 'hold': return both([-0.1, -0.2 + b * 0.012, 0.35], OUT);
    case 'hug': return [{ at: [-0.2, -0.17, 0.29], el: OUT }, { at: [-0.12, -0.25, 0.27], el: OUT }];
    case 'pray': return both([-0.178, -0.06, 0.27], [1, -0.8, 0]);
    case 'work': return [{ at: [-0.05, -0.29 + b * 0.04, 0.36], el: OUT }, { at: [-0.05, -0.29 - b * 0.04, 0.36], el: OUT }];
    case 'hips': return both([-0.04, -0.4, 0.06], [1, 0.1, -0.35]);
    case 'one': return [{ at: [0.1 + sin(tt * 1.7) * 0.03, -0.14 + b * 0.03, 0.35], el: LOW }, idle[1]];
    case 'point': return [{ at: [0.42, 0.15 + b * 0.02, 0.2], el: [0.2, -1, -0.2] }, idle[1]];
    case 'think': return [{ at: [-0.155, 0.1, 0.235], el: [0.35, -1, 0.1] }, { at: [-0.13, -0.24, 0.26], el: OUT }];
    case 'drink': return [{ at: [-0.13, 0.17 + b * 0.012, 0.26], el: [0.6, -1, 0] }, idle[1]];
    default: if (p.wave) return [{ at: [0.24 + sin(tt * 9) * 0.1, 0.4, 0.12], el: [1, -0.5, 0] }, idle[1]];
      if (p.talk && !walk) { const k = (1 + sin(tt * 1.1)) / 2, up = (v) => ({ at: [0.1, mix(-0.44, -0.16, v) + b * 0.02, mix(0.16, 0.34, v)], el: LOW }); return [up(k), up(max(0, 1 - k * 1.6))]; }
      return idle;
  }
};
const q0 = new THREE.Quaternion(), M = new THREE.Matrix4();
const turnTo = (dir, hint) => { const y = dir.clone().negate().normalize(), x = new THREE.Vector3().crossVectors(y, hint).normalize(); if (x.lengthSq() < 0.5) x.set(1, 0, 0); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); };

/** One person. Same calls as Actor in world.js. */
export class Figure {
  constructor(parent, p, Kit) {
    const look = skin(), kind = look.body, S = SIZE[kind]; this.p = p; this.S = S; this.root = group(parent); this.body = group(this.root);
    if (p.baby) { const k = new Kit(); baby(k, p.baby, p.look, 1.25 * (p.s ?? 1)); k.b.build(k.root); this.body.add(k.root); this.ticks = k.ticks; return; }
    const o = p.look, kid = o.build === 'kid'; this.size = (p.s ?? 1) * (kid ? 0.74 : 1) * (kind === 'toy' ? 0.88 : 1); this.single = !S.fore;
    const j = (this.j = {}); j.pelvis = group(this.body, 0, S.hip, 0); j.spine = group(j.pelvis); j.chest = group(j.spine, 0, S.waist, 0); j.neck = group(j.chest, 0, S.neck, 0); j.head = group(j.neck, 0, S.face, 0); j.head.scale.setScalar(S.head * (kid ? 1.22 : 1));
    for (const s of [1, -1]) { const k = s > 0 ? 'l' : 'r'; j[`${k}Sh`] = group(j.chest, s * S.sx, S.sy, 0); j[`${k}El`] = group(j[`${k}Sh`], 0, -S.arm, 0); j[`${k}Wr`] = group(j[`${k}El`], 0, -S.fore, 0); j[`${k}Hip`] = group(j.pelvis, s * S.hipX, S.shin ? -0.05 : 0, 0); j[`${k}Kn`] = group(j[`${k}Hip`], 0, -S.thigh, 0); j[`${k}An`] = group(j[`${k}Kn`], 0, -S.shin, 0); }
    if (kind === 'block' || kind === 'toy') blockBody(j, o, kind === 'toy'); else smoothBody(j, o, kind === 'facet' ? 1 : 0);
    if (p.held) this.hold(p, Kit);
    if (look.gem && p.i % 3 === 0) { this.gem = group(this.root, 0, 2.3 * this.size, 0); add(this.gem, shape('gem', () => new THREE.OctahedronGeometry(0.13, 0).scale(0.72, 1.35, 0.72)), new THREE.MeshStandardMaterial({ color: '#5fe04a', emissive: '#2fae22', emissiveIntensity: 0.7, roughness: 0.2, flatShading: true })); }
  }
  hold(p, Kit) {
    const name = nameOf(p.held); this.item = group(this.root); this.item.scale.setScalar(this.size);
    if (THING[name]) { const k = new Kit(); THING[name](k); k.b.build(k.root); k.root.scale.setScalar(this.single ? 1.5 : 1.3); this.item.add(k.root); this.ticks = k.ticks; return; }
    this.cv = canvas(480, 480, () => {}); this.tex = texture(this.cv); const m = new THREE.MeshStandardMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }); add(this.item, shape('held', () => new THREE.PlaneGeometry(0.52, 0.52)), m, 0, 0, 0.05); this.draw(0);
  }
  draw(t) { const g = this.cv.getContext('2d'), n = this.p.live ? round(t * 12) : 0; if (n === this.drawn) return; this.drawn = n; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 240, 240); this.p.held(new Pen(g), 120, 120, 2.36, t); this.tex.needsUpdate = true; }
  lid(t) { const f = round(t * 30), i = this.p.i; for (let s = round(-60 * hash(i, 9)), n = 0; s <= f && n < 400; n++) { if (f - s < 5) return [0.6, 1, 1, 0.7, 0.3][f - s]; s += round(45 + 70 * hash(i * 31 + n, 13)); } return 0; }
  pose(t, cam) {
    const p = this.p, i = p.i, tt = t + i * 0.37, v = p.go ?? 0, S = this.S; for (const f of this.ticks ?? []) f(t);
    let x = p.x + v * t; if (p.wrap) x = ((((x + p.wrap) % (2 * p.wrap)) + 2 * p.wrap) % (2 * p.wrap)) - p.wrap;
    let y = p.y ?? 0; if (p.run) { x = p.lane(t); y = p.hopAt(t); } if (p.climb) { const q = min(3.999, t * 0.9), st = floor(q), f0 = min(1, max(0, (q - st - 0.35) / 0.65)), f = f0 * f0 * (3 - 2 * f0); x = -1.2 + (st + f) * 0.58; y = 0.24 * (st + 1 + f) + sin(f * PI) * 0.12; }
    const seat = p.sit ? y + 0.1 : null; if (p.sit) y = 0; y += p.hop ? abs(sin(tt * 5)) * p.hop : 0;
    this.root.position.set(x, y, p.z); const facing = Math.atan2(cam.x - x, cam.z - p.z), side = (v && !p.front) || p.climb ? (v < 0 ? -1 : 1) * 1.12 : 0, mir = p.mirror ? -1 : 1;
    if (p.baby) { this.root.rotation.set(0, facing, p.roll ?? 0); return; }
    this.root.rotation.set(0, p.run ? PI : side || (p.roll ? 0 : facing * 0.8), p.roll ?? 0, 'YXZ'); this.body.scale.setScalar(this.size); this.body.scale.x = this.size * mir;
    const j = this.j, b = p.still ? 0 : sin(tt * (p.fast ?? 3.4)), w = p.run ? t * 13 : v || p.climb ? tt * (p.climb ? 5.6 : abs(v) * 0.62 * PI * 2 / 1.0) : 0, breath = p.still ? 0 : sin(tt * 1.9) * 0.012;
    if (p.flat) { this.body.rotation.set(-PI / 2 + (p.rise ?? 0), 0, 0); this.body.position.set(0, 0.12, 0); } else { const lying = abs(p.roll ?? 0) > 1; this.body.rotation.set(0, lying ? Math.sign(p.roll) * 0.95 : 0, 0); this.body.position.set(0, 0, 0); if (lying) this.root.position.y -= 0.1; }
    // Hips and legs
    const bob = w ? abs(cos(w)) * 0.025 : 0, sit = p.sit ? 1 : 0; j.pelvis.position.y = sit ? seat / this.size + (S.shin ? 0.1 : 0.1) : S.hip + bob - 0.012; j.pelvis.rotation.set(0, w ? sin(w) * 0.1 : 0, 0);
    for (const s of [1, -1]) { const k = s > 0 ? 'l' : 'r', c = sin(w + (s > 0 ? PI : 0)), H = j[`${k}Hip`], K = j[`${k}Kn`], A = j[`${k}An`]; if (sit) { H.rotation.set(-1.45, s * 0.12, 0, 'YXZ'); K.rotation.x = 1.4; A.rotation.x = 0.05; } else { H.rotation.set(w ? -c * 0.5 - (S.shin ? 0.06 : 0) : 0, 0, s * (w ? 0 : 0.045)); K.rotation.x = w ? max(0, cos(w + (s > 0 ? PI : 0))) * 0.95 + 0.08 : 0.03; A.rotation.x = w ? 0.1 - K.rotation.x * 0.3 : 0; } }
    if (j.skirt) { j.skirt.visible = !sit; j.skirt.scale.set(1, 1, w ? 1.12 + abs(sin(w)) * 0.22 : 1); }
    // Back and head
    const sway = p.still ? 0 : sin(tt * 1.5) * 0.02; j.spine.rotation.set((w ? 0.05 : 0.01) + (p.arms === 'work' ? 0.09 : 0), 0, sway + (p.tilt ?? 0) * 0.017); j.chest.rotation.set(breath, w ? -sin(w) * 0.14 : sway * 1.4, 0); j.chest.scale.set(1 + breath * 0.5, 1, 1 + breath);
    const say = p.talk && hash(floor(tt * 1.1), 5) > 0.12 ? ['a', 'b', 'c', 'a', 'b'][floor(hash(floor(tt * 8), i) * 5)] : null, down = ['hug', 'work'].includes(p.arms) ? 0.2 : p.arms === 'pray' ? 0.14 : 0;
    j.neck.rotation.set(down * 0.4, 0, 0); j.head.rotation.set(down + (say ? sin(tt * 5.2) * 0.035 : 0) - (p.flat ? 0.1 : 0), -(p.gaze ?? 0) * 0.35 + sin(tt * 0.8) * 0.06, (p.nod ?? 0) * 0.016 + sway * 1.6, 'YXZ'); j.face({ mood: p.expr ?? 'smile', say, lid: p.expr === 'sleep' ? 1 : this.lid(t) });
    // Arms: the hand goes to its place, the elbow follows.
    const L = 0.55, list = p.flat ? [{ at: [0.05, -0.53, 0.05], el: LOW }, { at: [0.05, -0.53, 0.05], el: LOW }] : arms(p, b, tt, w && !p.climb ? w : p.climb ? w : 0);
    list.forEach(({ at, el }, n) => {
      const s = n ? -1 : 1, k = s > 0 ? 'l' : 'r', A = j[`${k}Sh`], E = j[`${k}El`], to = V(at[0] * s, at[1], at[2]), hint = V(el[0] * s, el[1], el[2]).normalize();
      if (this.single) { if (at[0] < 0) to.x *= 0.62; A.quaternion.copy(turnTo(to.clone().normalize(), V(s, 0, 0).cross(to).multiplyScalar(-s))); return; }
      const d = min(to.length(), L - 0.004), u = to.clone().normalize(), a = S.arm, f = S.fore, c = (a * a + d * d - f * f) / (2 * a * d), side2 = hint.clone().addScaledVector(u, -hint.dot(u)).normalize(), elbow = u.clone().multiplyScalar(a * c).addScaledVector(side2, a * Math.sqrt(max(0, 1 - c * c))), fore = u.clone().multiplyScalar(d).sub(elbow);
      const front = V(0, 0, 1), qa = turnTo(elbow, front.clone().applyAxisAngle(V(1, 0, 0), 0)), qf = turnTo(fore, front); A.quaternion.copy(qa); E.quaternion.copy(q0.copy(qa).invert().multiply(qf));
      j[`${k}Wr`].rotation.set(p.arms === 'pray' ? -0.5 : -0.12, 0, 0);
    });
    if (this.gem) { this.gem.rotation.y = t * 2.2; this.gem.position.y = (sit ? 1.75 : 2.28) * this.size + sin(t * 2) * 0.03; }
    if (this.item) {
      this.root.updateMatrixWorld(true); const hand = (k) => this.root.worldToLocal(j[this.single ? `${k}Sh` : `${k}Wr`].localToWorld(V(0, this.single ? -S.arm + 0.02 : -0.06, 0))), l = hand('l');
      if (['hold', 'hug', 'work', 'pray'].includes(p.arms) && !(p.arms === 'work')) l.add(hand('r')).multiplyScalar(0.5); this.item.position.copy(l); if (p.arms === 'hug') this.item.position.y += 0.07 * this.size; this.item.rotation.set(p.arms === 'drink' ? -0.35 : 0, side ? -side * 0.55 : 0, sin(tt * 1.3) * 0.03); if (this.cv && p.live) this.draw(t);
    }
  }
  dispose() { this.root.traverse((o) => { if (o.geometry && !o.geometry.userData.kept) o.geometry.dispose(); }); this.tex?.dispose(); this.j?.end?.(); }
}
