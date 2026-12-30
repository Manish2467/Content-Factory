// The 3D cartoon renderer: one WebGL picture, shared by every shot, copied onto a normal canvas. Everything is drawn
// from code on this computer: no models, pictures or fonts are loaded. A frame depends only on its time, so it can be
// rendered in any order.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { InkPass, NOINK } from './engine/ink.ts';
import { LensBlur } from './engine/lensblur.ts';
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from './engine/grade.ts';
import { LIGHTS, LOOK } from './engine/lights.ts';
import { CHAR, TONE, untone } from './engine/shade.ts';
import { CARD_K, blobMaterial, cardShade } from './engine/cardshade.ts';
import { Batch, V, addVeg, lam } from './engine/kit.ts';
import { cloudHD, ctex } from './engine/paint.ts';
import { Pen, bodyFront, bodySide, drawBaby, fxContact } from './engine/toon.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { cardMap, skin, wear } from './skins.js';
import { ballOf, boxOf, cloudBlocks, plantOf, postOf, solidSign } from './solids.js';
import { Figure } from './figures.js';
import { MIRROR, dress } from './dress.js';

const { PI, sin, cos, floor, round, max, min, abs } = Math;
const rad = (d) => (d * PI) / 180;
export const hash = (i, k = 0) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };
export const ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 -> 1 with a small overshoot: things that pop in */
export const pop = (t, at = 0, len = 0.45) => { const x = min(1, max(0, (t - at) / len)); return x === 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };

// ---------------- building ----------------
const geos = new Map();
const geo = (name, make) => { const key = `${skin().shape}|${name}`; if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };
const few = () => skin().shape === 'facet', real = () => !skin().cartoon;
const paint = (c) => (typeof c === 'string' ? lam(`c${c}`, () => ({ color: c })) : c);

const BOX = new THREE.Box3();
export class Kit {
  root = new THREE.Group(); b = new Batch(); at = this.root; ticks = []; people = []; marks = []; lamps = []; hung = []; off = [0, 0, 0];
  add(g, c, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = [1, 1, 1] } = {}) {
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(...s)); this.b.add(g, paint(c), m);
    // Remember what stands where, so the dressing goes to empty places.
    if (real()) { if (!g.boundingBox) g.computeBoundingBox(); const b = BOX.copy(g.boundingBox).applyMatrix4(m), [p, q, r] = this.off; this.marks.push([b.min.x + p, b.max.x + p, b.min.y + q, b.max.y + q, b.min.z + r, b.max.z + r]); }
    return this;
  }
  /** a lamp that lights what is near it; live = it flickers a little */
  lamp(x, y, z, colour, power, reach, live = false) { const [p, q, r] = this.off; this.lamps.push({ x: x + p, y: y + q, z: z + r, colour, power, reach, live }); return this; }
  /** y is the bottom of the box; r rounds its edges */
  box(x, y, z, w, h, d, c, o = {}) {
    const r = min(o.r ?? 0.03, w / 2.1, h / 2.1, d / 2.1), k = [w, h, d, r].map((v) => v.toFixed(3)).join();
    return this.add(geo(k, () => (real() ? boxOf(w, h, d, r) : new RoundedBoxGeometry(w, h, d, 2, r))), c, x, y + h / 2, z, o);
  }
  /** a round post from y up, wide r0 at the bottom and r1 at the top */
  cyl(x, y, z, r0, r1, h, c, o = {}) { const n = o.n ?? (few() ? (max(r0, r1) < 0.05 ? 5 : 9) : 24); return postOf(this, x, y, z, r0, r1, h, c, o) ?? this.add(geo(`c${r0},${r1},${h},${n}`, () => new THREE.CylinderGeometry(r1, r0, h, n)), c, x, y + h / 2, z, o); }
  ball(x, y, z, r, c, s = [1, 1, 1], o = {}) { return ballOf(this, x, y, z, r, c, s, o) ?? this.add(geo('ball', () => (few() ? new THREE.IcosahedronGeometry(1, 1) : new THREE.SphereGeometry(1, 28, 18))), c, x, y, z, { ...o, s: s.map((v) => v * r) }); }
  ring(x, y, z, r, tube, c, o = {}) { return this.add(geo(`r${r},${tube},${o.arc ?? 0}`, () => new THREE.TorusGeometry(r, tube, skin().shape === 'block' ? 4 : few() ? 6 : 12, skin().shape === 'block' ? 8 : few() ? 12 : 40, o.arc ?? PI * 2)), c, x, y, z, o); }
  /** a flat shape with thickness; pts are [x, y] */
  slab(pts, depth, c, x, y, z, o = {}) {
    return this.add(geo(`s${JSON.stringify(pts)}${depth}`, () => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); }), c, x, y, z, o);
  }
  /** a painted panel. Lit like the world, or glowing like a screen. */
  card(x, y, z, w, h, key, draw, { px = 512, glow = false, cut = false, rx = 0, ry = 0, rz = 0 } = {}) {
    const ph = round((px * h) / w), look = skin(), map0 = ctex(`card_${real() ? 'r' : ''}${key}_${ph}`, px, ph, (g) => draw(g, px, ph)), map = real() ? geo(`map${look.id}${key}${ph}`, () => cardMap(map0, w)) : map0;
    if (cut && real()) { const m = solidSign(map0, w, h, key); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.castShadow = m.receiveShadow = true; this.at.add(m); return m; }
    const side = cut ? THREE.DoubleSide : THREE.FrontSide;
    const m = new THREE.Mesh(geo('plane', () => new THREE.PlaneGeometry(1, 1)), glow || cut ? geo(`m${look.id}${key}${glow}`, () => new THREE.MeshBasicMaterial({ map, side, alphaTest: cut ? 0.5 : 0, color: glow ? '#f2f2f2' : '#dedede' })) : lam(`card_${key}`, () => ({ map })));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.receiveShadow = true; if (glow || cut) m.layers.set(NOINK);
    this.at.add(m); return m;
  }
  plant(kind, x, z, h, seed = 1, y = 0) { if (real() && skin().shape !== 'smooth') return plantOf(this, kind, x, z, h, seed * 977 + x * 92 + z * 31, y); addVeg(this.b, kind, x, y, z, h, seed * 977 + x * 92 + z * 31, z < -25 ? 2 : z < -8 ? 1 : 0); return this; }
  /** things that move together: built around 0,0,0 and placed at x,y,z. tick(group, t) moves them. */
  sub(x, y, z, build, tick, { ry = 0, s = 1 } = {}) {
    const g = new THREE.Group(), was = [this.b, this.at], off = this.off; this.off = [off[0] + x, off[1] + y, off[2] + z]; g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s);
    this.b = new Batch(); this.at = g; build(this); this.b.build(g); [this.b, this.at] = was; this.off = off; this.at.add(g);
    if (tick) this.ticks.push((t) => tick(g, t));
    return g;
  }
  person(look, x, z, o = {}) { this.people.push({ look, x, z, ...o }); return this; }
}

// ---------------- people ----------------
const SU = 0.00216, K = 1.25, LID = [0.5, 1, 1, 0.5];
const BODY = new THREE.PlaneGeometry(600 * SU, 1000 * SU).translate(0, 475 * SU, 0), BABY = new THREE.PlaneGeometry(0.6, 0.7).translate(0, 0.35, 0);
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
let shadow;
class Actor {
  constructor(parent, p) {
    this.p = p; this.cv = document.createElement('canvas'); [this.cv.width, this.cv.height] = p.baby ? [600, 700] : [600 * K, 1000 * K];
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mesh = new THREE.Mesh(p.baby ? BABY : BODY, this.mat); this.mesh.receiveShadow = !p.noShade; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK); this.mesh.rotation.order = 'YXZ';
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    parent.add(this.mesh);
    if (!p.y && !p.flat && !p.climb) {
      shadow ??= blobMaterial((() => { const c = document.createElement('canvas'); c.width = c.height = 128; fxContact(new Pen(c.getContext('2d')), '#8b8ba4'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })());
      this.blob = new THREE.Mesh(flat, shadow); this.blob.scale.set(1, 1, 0.6); this.blob.layers.set(NOINK); this.blob.renderOrder = 0.5; parent.add(this.blob);
    }
  }
  lid(t) { const f = round(t * 30), i = this.p.i; for (let s = round(-60 * hash(i, 9)), n = 0; s <= f && n < 400; n++) { if (f - s < 4) return LID[f - s]; s += round(45 + 70 * hash(i * 31 + n, 13)); } return 0; }
  pose(t, cam) {
    const p = this.p, i = p.i, g = this.cv.getContext('2d'), sc = p.s ?? 1, tt = t + i * 0.37;
    const v = p.go ?? 0, wrap = p.wrap; let x = p.x + v * t; if (wrap) x = ((((x + wrap) % (2 * wrap)) + 2 * wrap) % (2 * wrap)) - wrap;
    const beat = p.still ? 0 : round(sin(tt * (p.fast ?? 3.4)) * 6) / 6;
    // Talking: the mouth changes about eight times a second, with short rests.
    const say = p.talk && hash(floor(tt * 1.1), 5) > 0.12 ? ['say_a', 'say_b', 'say_c', 'say_a', 'say_b'][floor(hash(floor(tt * 8), i) * 5)] : null;
    const expr = say ?? p.expr ?? 'smile', lid = p.baby || expr === 'sleep' ? 0 : this.lid(t);
    const sway = p.still || p.baby ? 0 : round(sin(tt * 1.5) * 4) / 4, gaze = p.gaze ?? 0;
    const key = JSON.stringify([beat, expr, lid, sway, v ? round((tt * abs(v) * 0.62 % 1) * 24) : 0, p.held && p.live ? round(t * 12) : 0]);
    if (key !== this.key) {
      this.key = key; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
      const pen = new Pen(g);
      if (p.baby) drawBaby(pen, { pose: p.baby, expr, suit: p.look.suit, hat: p.look.hat, skin: p.look.skin, beat });
      else {
        g.setTransform(K, 0, 0, K, 0, 0); const phase = (tt * abs(v) * 0.62) % 1, seed = (i * 5 + 3) % 7 + 1;
        if (v && !p.front) bodySide(pen, p.look, { phase, expr, blink: lid, seed, stride: 0.9 });
        else bodyFront(pen, p.look, { phase, expr, blink: lid, seed, look: gaze, mode: v ? 'stroll' : p.sit ? 'sit' : 'stand', tilt: (p.tilt ?? 0) + sway * 0.7, headTilt: (p.nod ?? 0) + sway * 1.2 + (say ? beat * 1.5 : 0), arms: p.arms, beat, wave: p.wave ? sin(tt * 9) : undefined, held: p.held && ((a, b, c, u) => p.held(a, b, c, u, t)) });
      }
      this.tex.needsUpdate = true;
    }
    if (p.climb) { const q = min(3.999, t * 0.9), st = floor(q), f = ease(0.35, 1, q - st); x = -1.2 + (st + f) * 0.58; p.y = 0.24 * (st + 1 + f) + sin(f * PI) * 0.12; }
    const y = (p.y ?? 0) + (p.hop ? abs(sin(tt * 5)) * p.hop : 0);
    this.mesh.position.set(x, y, p.z);
    if (p.flat) this.mesh.rotation.set(-PI / 2 + (p.rise ?? 0), 0, 0); else this.mesh.rotation.set(0, Math.atan2(cam.x - x, cam.z - p.z), p.roll ?? 0);
    this.mesh.scale.set((p.mirror || v < 0 ? -1 : 1) * sc, sc, sc);
    if (this.blob) this.blob.position.set(x, 0.022, p.z + 0.02);
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}

// ---------------- one place, ready to be filmed ----------------
class Place {
  constructor(spec, cast) {
    const k = new Kit(), Body = skin().cartoon ? Actor : Figure; k.seed = [...spec.name].reduce((a, c) => a + c.charCodeAt(0), cast * 2) % 35; spec.build(k, cast); dress(k, spec.name, cast); k.b.build(k.root);
    this.spec = spec; this.k = k; this.root = k.root; this.floors = []; k.root.traverse((o) => { if (o.isMesh && o.material.userData?.floor) this.floors.push(o); });
    this.actors = k.people.map((p, i) => new Body(k.root, { ...p, i: i + cast * 3 }, Kit));
  }
  dispose() { const keep = new Set(geos.values()); this.root.traverse((o) => { if (o.geometry && !keep.has(o.geometry) && !o.geometry.userData.kept && ![BODY, BABY, flat].includes(o.geometry)) o.geometry.dispose(); }); this.actors.forEach((a) => a.dispose()); }
}

// ---------------- the shared picture ----------------
let R; // made on first use
function studio() {
  if (R) return R;
  const gl = new THREE.WebGLRenderer({ antialias: false, stencil: false, powerPreference: 'high-performance' });
  const info = gl.getContext().getExtension('WEBGL_debug_renderer_info'); if (info) console.info(`drawn by ${gl.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)}`); // read by src/graphics.js
  gl.setPixelRatio(1); gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 9 / 16, 0.2, 1500); cam.layers.enable(NOINK);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`c${i}`, { value: new THREE.Color() }])), e: { value: new THREE.Vector4() } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP; void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0)); vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el)); c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), skyMat); sky.renderOrder = -1; sky.frustumCulled = false; sky.layers.set(NOINK);
  const sun = new THREE.DirectionalLight('#fff', 2.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const clouds = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: new THREE.Color(1.1, 1.1, 1.1) })), w = 120 + (i % 3) * 40; m.scale.set(w, w / 2, 1); m.position.set((i - 3) * 95 + hash(i) * 40, 110 + hash(i, 2) * 120, -620); m.layers.set(NOINK); return m; });
  scene.add(sky, sun, sun.target, ...clouds); scene.fog = new THREE.Fog('#bccbec', 25, 420);
  const composer = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
  const hemi = new THREE.HemisphereLight('#dfeaff', '#b7a68e', 1); hemi.visible = false; scene.add(hemi);
  const ink = new InkPass(scene, cam, { widthNear: 4.4, widthFar: 2.6 }), lens = new LensBlur({ maxCoC: 24, nearScale: 1.2 }), grade = new GradeEffect(GRADES.day, GRADE_STRENGTH.day);
  const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  for (const p of [new RenderPass(scene, cam), ink, new EffectPass(cam, lens.pre), new EffectPass(cam, lens.main), new EffectPass(cam, bloom, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade)]) composer.addPass(p);
  // Lamps that places can use. Always the same number, so nothing has to be prepared again between shots.
  const lamps = Array.from({ length: 7 }, () => { const l = new THREE.PointLight('#fff', 0, 6, 1.6); l.visible = false; scene.add(l); return l; }), below = new THREE.PerspectiveCamera(); below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false; below.layers.enable(NOINK);
  const pond = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }); MIRROR.map.value = pond.texture;
  return (R = { gl, scene, cam, lamps, below, pond, bloom, skyMat, sky, sun, clouds, composer, lens, grade, ink, hemi, places: new Map() });
}

function light(r, name, az, focus, reach, indoor) {
  const L = LIGHTS[name], K2 = LOOK[name], a = rad(az), e = rad(indoor ? 42 : L.el), dir = V(sin(a) * cos(e), sin(e), -cos(a) * cos(e));
  r.sun.color.set(L.sunCol); r.sun.intensity = L.sunI; r.sun.position.copy(focus).addScaledVector(dir, 220); r.sun.target.position.copy(focus);
  Object.assign(r.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 20, far: 480 }).updateProjectionMatrix(); r.sun.shadow.bias = L.bias; r.sun.shadow.normalBias = L.normalBias * (reach / 12);
  // Rooms are lit softer: a bright wall behind people would take the eye.
  TONE.uLitCol.value.set(...L.lit).multiplyScalar(indoor ? 0.86 : 1); TONE.uShadeCol.value.set(...L.shade).multiplyScalar(indoor ? 1.9 : 1); TONE.uShadeLift.value.set(...L.lift); TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K2.bounce); TONE.uSat.value = K2.sat;
  CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad; CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
  K2.sky.c.forEach((c, i) => untone(c, r.skyMat.uniforms[`c${i}`].value)); r.skyMat.uniforms.e.value.set(...K2.sky.e.slice(1).map(rad));
  untone(L.fog, r.scene.fog.color); r.scene.fog.near = L.fogNear; r.scene.fog.far = L.fogFar;
  r.clouds.forEach((m, i) => { m.visible = !indoor; m.material.map = cloudHD(i % 4, K2.cloud); });
  gradeFor(r.grade, name); const look = skin(); r.ink.enabled = Boolean(look.cartoon); r.hemi.visible = !look.cartoon; r.scene.environment = null; if (look.cartoon) return;
  // Looks made of real surfaces: a warm sun, light from the sky, and soft reflections.
  const day = name === 'day' || !name; r.env ??= new THREE.PMREMGenerator(r.gl).fromScene(new RoomEnvironment(), 0.04).texture; r.scene.environment = r.env; r.scene.environmentIntensity = look.env * (indoor ? 0.8 : 1);
  r.sun.color.set(day ? '#fff2df' : '#ffc48a'); r.sun.intensity = look.sun * (indoor ? 0.72 : day ? 1 : 0.95); r.hemi.intensity = look.sky * (indoor ? 0.95 : day ? 1 : 0.8); r.hemi.color.set(day ? '#e6f0ff' : '#ffd9c0'); r.hemi.groundColor.set(indoor ? '#c9ab88' : '#a9a890');
  if (!indoor || look.pixels) r.sun.shadow.normalBias = 0.02 * (reach / 12); else r.sun.shadow.normalBias = 0.015; r.sun.shadow.bias = -0.0006;
  if (look.day && day) { look.day.forEach((c, i) => untone(c, r.skyMat.uniforms[`c${i}`].value)); if (look.fog) untone(look.fog, r.scene.fog.color); } if (look.near) { r.scene.fog.near = look.near; r.scene.fog.far = look.far; }
  if (look.cubeClouds) { r.cubes ??= cloudBlocks(); for (const m of r.clouds) m.material.map = r.cubes; }
  for (const m of r.clouds) m.visible = !indoor && look.id !== 'ps2' && !(look.id === 'zach' && day);
}

// What the hour is like in each style. sun, sky = how strong; in = the same indoors.
const MOOD = {
  zach: { sun: 1, sky: 0.95, in: [0.72, 0.42], bloom: 0.75 }, sims: { sun: 1, sky: 0.9, in: [0.92, 0.7], bloom: 0.55 }, roblox: { sun: 1, sky: 1, in: [0.62, 0.72], bloom: 0.45 }, minecraft: { sun: 1.05, sky: 0.9, in: [0.7, 0.72], bloom: 0.8 },
  lowpoly: { sun: 1.05, sky: 0.8, in: [0.6, 0.6], bloom: 0.95, col: '#ffcf9f', hemi: ['#f3dfe0', '#8a6a55'], inHemi: ['#c9cdf0', '#6a5a58'] },
  ps2: { sun: 0.7, sky: 0.8, in: [0.62, 0.74], bloom: 1.15, col: '#b9a2ff', hemi: ['#9a8cff', '#5a3a6a'], inHemi: ['#8d86e0', '#4a3658'], el: 38, day: ['#ff9f7a', '#d56a9c', '#6c4bb0', '#2f2a78', '#17143f'], fog: '#8a5a9c', near: 16, far: 95 },
};
function mood(r, place, t, indoor, w, h) {
  const m = MOOD[skin().id]; r.lamps.forEach((l) => { l.visible = Boolean(m); l.intensity = 0; }); r.bloom.intensity = m?.bloom ?? 0.5; MIRROR.on.value = 0; if (!m) return;
  r.sun.intensity *= indoor ? m.in[0] : m.sun; r.hemi.intensity *= indoor ? m.in[1] : m.sky; if (m.col) r.sun.color.set(m.col); const hs = indoor ? m.inHemi ?? m.hemi : m.hemi; if (hs) { r.hemi.color.set(hs[0]); r.hemi.groundColor.set(hs[1]); } if (indoor && m.inHemi) r.scene.environmentIntensity *= 0.6;
  if (m.day) { m.day.forEach((c, i) => untone(c, r.skyMat.uniforms[`c${i}`].value)); untone(m.fog, r.scene.fog.color); r.scene.fog.near = m.near; r.scene.fog.far = m.far; }
  // The nearest lamps, the strong ones first
  const eye = r.cam.position; [...place.k.lamps].sort((a, b) => b.power / (4 + (b.x - eye.x) ** 2 * 0.4 + b.z ** 2) - a.power / (4 + (a.x - eye.x) ** 2 * 0.4 + a.z ** 2)).slice(0, r.lamps.length).forEach((q, i) => { const l = r.lamps[i]; l.position.set(q.x, q.y, q.z); l.color.set(q.colour); l.distance = q.reach; l.intensity = q.power * (q.live ? 0.94 + sin(t * 9 + i * 2) * 0.03 + sin(t * 23 + i) * 0.03 : 1); });
  // At night a soft lamp beside the camera keeps the faces easy to see.
  if (skin().id === 'ps2') { const l = r.lamps.at(-1); l.position.set(eye.x * 0.6 - 0.8, eye.y + 0.9, eye.z * 0.72); l.color.set('#ffe2c4'); l.distance = 30; l.intensity = eye.z * eye.z * 0.42; }
  if (!place.floors.length) return;
  // The world seen from under the floor, for wet streets and polished tiles.
  const { cam, below: b, pond } = r, S = new THREE.Matrix4().makeScale(1, -1, 1), pw = round(w * 0.5), ph = round(h * 0.5); if (pond.width !== pw || pond.height !== ph) pond.setSize(pw, ph); MIRROR.size.value.set(w, h); MIRROR.on.value = 1;
  b.matrixWorld.copy(S).multiply(cam.matrixWorld).multiply(S); b.matrixWorldInverse.copy(b.matrixWorld).invert(); b.projectionMatrix.copy(cam.projectionMatrix); const e = b.projectionMatrix.elements; e[9] = -e[9];
  const p = new THREE.Plane(V(0, 1, 0), -0.006).applyMatrix4(b.matrixWorldInverse), c = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; b.projectionMatrixInverse.copy(b.projectionMatrix).invert();
  for (const f of place.floors) f.visible = false; const sky = r.sky.position.y; r.gl.setRenderTarget(pond); r.gl.clear(); r.gl.render(r.scene, b); r.gl.setRenderTarget(null); r.sky.position.y = sky; for (const f of place.floors) f.visible = true;
}

// Each new shot, and each new cut inside a long one, films from another side.
const ANGLES = [[0, 0, 1, 0], [-0.3, 0.1, 0.82, 0.1], [0.3, 0.1, 0.82, 0.1], [0.2, -0.5, 0.86, 0.04]];
/** Draws one moment. t = seconds into the scene, u = 0..1 through the shot, cut = camera cut, n = number of the shot. */
export function film(canvas, spec, { cast = 0, t = 0, u = 0, cut = 0, n = 0, tile = false, look: style, since = 9, rig = null, after = null }) {
  const sk = wear(style), r = studio(), { width: w, height: h } = canvas, key = `${sk.id}|${spec.name}|${cast}`;
  let place = r.places.get(key);
  // The places used last are kept; the one not seen for longest goes, out of the scene as well.
  if (place) r.places.delete(key); else place = new Place(spec, cast); r.places.set(key, place);
  if (r.places.size > 6) { const [old, x] = r.places.entries().next().value; x.root.removeFromParent(); x.dispose(); r.places.delete(old); }
  for (const x of r.places.values()) if (x !== place) x.root.removeFromParent(); if (place.root.parent !== r.scene) r.scene.add(place.root);
  const c = { d: 7.4, y: 1.75, at: 0.86, x: 0, fov: 40, blur: 9, go: 0, ...spec.cam }, k3 = sk.cam; if (k3) { c.d *= k3.d * Math.tan(rad(c.fov / 2)) / Math.tan(rad(k3.fov / 2)); c.y += k3.y; c.fov = k3.fov; c.blur = c.blur === 0 ? 0 : k3.blur; c.swing = (c.swing ?? 1) * (k3.swing ?? 1); }
  const [ax, ay, ad, al] = ANGLES[cut % ANGLES.length], dir = (n + cut) % 2 ? -1 : 1;
  // An arc and a slow push in: the depth is seen because the camera never stands still.
  const turn = ax + dir * (u - 0.5) * 0.2 * (c.swing ?? 1), rush = k3?.whip && !tile ? Math.exp(-since * 7.5) : 0, dist = c.d * ad * (1.04 - 0.09 * u) * (tile ? 0.98 : 1) * (1 + rush * 0.42), shift = c.go * t;
  const look = V(c.x + shift, tile ? c.tall ?? max(1.05, c.at) : c.at + al, 0), cam = r.cam;
  cam.position.set(look.x + sin(turn) * dist, max(0.35, c.y + ay), cos(turn) * dist); cam.lookAt(look); if (rush > 0.01) cam.rotateZ(dir * rush * 0.12); cam.fov = tile ? c.fov * (c.tall ? 0.66 : 0.46) : c.fov; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if (rig) aim(r, place, c, rig, look, w, h); else { cam.clearViewOffset(); r.gl.clippingPlanes = NONE; }
  light(r, spec.light ?? 'day', spec.az ?? 128, look, rig?.reach ?? c.reach ?? 11, spec.indoor);
  r.sky.position.copy(cam.position); for (const m of r.clouds) m.lookAt(cam.position.x, m.position.y, cam.position.z);
  for (const tick of place.k.ticks) tick(t); for (const a of place.actors) a.pose(t, rig?.faces !== undefined ? V(sin(rig.faces) * 8, 1.6, cos(rig.faces) * 8) : cam.position);
  const eyes = V(look.x, 1.3, c.focus ?? 0).sub(cam.position), fwd = cam.getWorldDirection(V(0, 0, 0)); r.lens.focus = max(0.3, eyes.dot(fwd)); r.lens.cInf = c.blur ?? 0;
  const lw = round(w / (sk.low ?? 1)), lh = round(h / (sk.low ?? 1)); if (r.w !== lw || r.h !== lh) { r.composer.setSize(lw, lh, false); r.w = lw; r.h = lh; }
  mood(r, place, t, spec.indoor, lw, lh); stand(r, rig);
  if (rig?.pin) pin(r, place, t); else if (r.mark) r.mark.visible = false;
  r.gl.shadowMap.autoUpdate = !MIRROR.on.value; r.composer.render(1 / 30); r.gl.shadowMap.autoUpdate = true; const g = canvas.getContext('2d'); g.imageSmoothingEnabled = !sk.low || Boolean(sk.soft); g.imageSmoothingQuality = 'high'; g.drawImage(r.gl.domElement, 0, 0, w, h); g.imageSmoothingEnabled = true;
  if (after) { const see = (p) => { const q = p.clone().project(cam); return [(q.x * 0.5 + 0.5) * w, (0.5 - q.y * 0.5) * h]; }; after(g, { heads: heads(place).map((p) => see(p.clone().setY(p.y + 0.32))), w, h }); }
}

// ---------------- cameras of the styles ----------------
// A rig says where the camera is, instead of the usual slow arc: turn and lift are angles, d is how far (1 = usual), who leans to a person (0..1).
const NONE = [];
/** Where the heads are of those who stand or sit, the nearest to the camera first. */
const heads = (place) => place.actors.filter((a) => !a.p.baby && !a.p.flat).map((a) => { const s = a.size ?? a.p.s ?? 1, x = a.root?.position.x ?? a.mesh.position.x; return V(x, a.p.sit ? (a.p.y ?? 0) + 0.85 : (a.p.y ?? 0) + 1.42 * s, a.p.z); }).sort((a, b) => b.z - a.z);
function aim(r, place, c, rig, look, w, h) {
  const cam = r.cam, who = heads(place).filter((p) => abs(p.x) < 2.4 && p.z > -1.6), face = who[(rig.pick ?? 0) % max(1, who.length)], lean = face ? rig.who ?? 0 : 0;
  if (rig.at !== undefined) look.y = rig.at; if (rig.x) look.x += rig.x; if (lean) look.lerp(V(face.x, face.y + (rig.chin ?? 0), face.z), lean);
  const fov = rig.fov ?? c.fov, dist = c.d * (rig.d ?? 1) * (Math.tan(rad(c.fov / 2)) / Math.tan(rad(fov / 2))), turn = rig.turn ?? 0, lift = rig.lift ?? 0.09;
  cam.position.set(look.x + sin(turn) * cos(lift) * dist, max(rig.low ?? 0.3, look.y + sin(lift) * dist), look.z + cos(turn) * cos(lift) * dist); cam.lookAt(look); if (rig.yaw) cam.rotateY(rig.yaw); if (rig.nod) cam.rotateX(rig.nod); if (rig.roll) cam.rotateZ(rig.roll);
  cam.fov = fov; cam.aspect = w / h; if (rig.sx || rig.sy) cam.setViewOffset(w, h, -(rig.sx ?? 0) * w, -(rig.sy ?? 0) * h, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if (rig.blur !== undefined) c.blur = rig.blur; if (lean > 0.5) c.focus = look.z;
  // A tiny world: everything outside eight walls is cut away.
  if (!rig.cut) { r.gl.clippingPlanes = NONE; return; }
  const key = `${rig.cut}|${rig.cutZ ?? 0}`; r.cuts ??= new Map();
  if (!r.cuts.has(key)) r.cuts.set(key, Array.from({ length: 8 }, (_, i) => new THREE.Plane(V(-cos((i * PI) / 4), 0, -sin((i * PI) / 4)), rig.cut * cos(PI / 8)).translate(V(0, 0, rig.cutZ ?? 0))));
  r.gl.clippingPlanes = r.cuts.get(key);
}
/** The stand under a tiny world and the plain colour around it. */
function stand(r, rig) {
  if (r.stand) r.stand.visible = Boolean(rig?.cut); if (!rig) return;
  if (rig.sky) { for (let i = 0; i < 5; i++) untone(rig.sky[min(i, rig.sky.length - 1)], r.skyMat.uniforms[`c${i}`].value); for (const m of r.clouds) m.visible = false; r.scene.fog.near = 400; r.scene.fog.far = 1400; }
  if (!rig.cut) return;
  if (!r.stand) { r.stand = new THREE.Group(); const side = (y, k, h, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(k, k * 0.985, h, 8, 1).rotateY(PI / 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true })); m.position.y = y; m.receiveShadow = true; r.stand.add(m); }; side(-0.105, 0.998, 0.1, '#b98a5e'); side(-0.24, 0.96, 0.17, '#8d6242'); r.scene.add(r.stand); }
  const k = rig.cut; r.stand.visible = true; r.stand.scale.set(k, max(2.2, k * 0.28), k); r.stand.position.set(0, 0, rig.cutZ ?? 0);
}
/** A glowing ring of light on the floor around someone, as in mission games. */
function pin(r, place, t) {
  if (!r.mark) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 128); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = a; g.fillRect(0, 0, 4, 128);
    r.mark = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#ffb52e', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); r.mark.layers.set(NOINK); r.scene.add(r.mark);
  }
  const p = heads(place)[0], k = 0.78 + sin(t * 3.2) * 0.05; r.mark.visible = Boolean(p); if (p) { r.mark.position.set(p.x, 0.32, p.z); r.mark.scale.set(k, 0.62, k); }
}
