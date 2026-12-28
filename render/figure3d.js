// Moves a 3D character that has bones: the same actions and feelings as render/puppet.js, with real depth. Any skeleton
// works, because each limb is pointed where it should go instead of playing a recording made for one skeleton.
// The video and the page both use this file. Sizes are in body heights: the feet are at 0 and the top of the head at 1.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { findBones, findShapes } from './bones.js';
import { ACTS, faceNow } from './puppet.js';

const { sin, cos, max, min, abs, PI, sqrt, ceil, atan } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RAD = PI / 180, X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const pos = (o) => o.getWorldPosition(V()), quat = (o) => o.getWorldQuaternion(new THREE.Quaternion());
export const UNIT = 1000; // a figure is this many pixels tall before it is scaled, like a cut-out picture

/** Reads the skeleton. scene: what a loader gave. Stands it up, facing the camera, one unit tall. */
export function rig(scene) {
  const nodes = [], meshes = []; scene.traverse((o) => { if (o.isMesh) { meshes.push(o); o.frustumCulled = false; } else nodes.push(o); });
  const skins = meshes.filter((m) => m.isSkinnedMesh); if (!skins.length) throw new Error('This 3D file has no bones, so it cannot move. Put bones in it first (mixamo.com does it free), then add the new file.');
  const { bones, missing } = findBones(nodes.map((o) => o.name)); if (missing.length) throw new Error(`I could not find these parts in the skeleton: ${missing.slice(0, 4).join(', ')}. Use a person with a normal human skeleton.`);
  const B = Object.fromEntries(Object.entries(bones).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, nodes[v]])); B.spine = bones.spine.map((i) => nodes[i]);
  const root = new THREE.Group(), turn = new THREE.Group(), fit = new THREE.Group(); root.add(turn); turn.add(fit); fit.add(scene); root.updateMatrixWorld(true);
  // Up is from hips to head, sideways is from the right shoulder to the left one.
  const up = pos(B.head).sub(pos(B.hips)).normalize(), side = pos(B.armL).sub(pos(B.armR)); side.addScaledVector(up, -side.dot(up)).normalize();
  fit.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up))).invert(); root.updateMatrixWorld(true);
  const box = new THREE.Box3(); for (const m of meshes) box.expandByObject(m, true); const tall = box.max.y - box.min.y; if (!(tall > 0)) throw new Error('This 3D file is empty');
  const mid = pos(B.hips); fit.scale.setScalar(1 / tall); fit.position.set(-mid.x / tall, -box.min.y / tall, -mid.z / tall); root.updateMatrixWorld(true);

  const all = new Set(nodes), rest = [...all].map((o) => [o, o.position.clone(), o.quaternion.clone()]), at = Object.fromEntries(Object.entries(B).filter(([k]) => k !== 'spine').map(([k, o]) => [k, pos(o)]));
  // Hands: where the fingers point, where the palm looks, and how each finger bends.
  const hands = {};
  for (const s of ['L', 'R']) {
    const f = Object.fromEntries(Object.entries(bones.fingers[s]).map(([k, l]) => [k, l.map((i) => nodes[i])])), hand = B[`hand${s}`], inv = quat(hand).invert(), long = (f.middle ?? f.index ?? f.ring)?.[0], q = s === 'L' ? 1 : -1;
    const dir = (long ? pos(long).sub(at[`hand${s}`]) : at[`hand${s}`].clone().sub(at[`fore${s}`])).normalize();
    let palm = f.index && f.pinky ? dir.clone().cross(pos(f.index[0]).sub(pos(f.pinky[0]))).multiplyScalar(q) : V(-q * 0.4, -1, 0); palm.addScaledVector(dir, -palm.dot(dir)); if (palm.lengthSq() < 1e-8) palm = V(-q, 0, 0); palm.normalize();
    const bend = []; for (const [name, l] of Object.entries(f)) if (name !== 'thumb') l.slice(0, 3).forEach((o, n) => { const axis = dir.clone().cross(palm).normalize().applyQuaternion(quat(o.parent).invert()); bend.push([o, axis, name, n]); });
    hands[s] = { dir: dir.clone().applyQuaternion(inv), palm: palm.clone().applyQuaternion(inv), bend };
  }
  // The face, from the front of the head: everything else is measured from the tip of the nose.
  const nose = V(0, mix(at.head.y, 1, 0.42), -9), v = V(); for (const m of meshes) { const n = m.geometry.attributes.position.count, step = max(1, Math.floor(n / 60_000)); for (let i = 0; i < n; i += step) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (abs(v.x - at.head.x) < 0.014 && v.y > at.head.y && v.y < mix(at.head.y, 1, 0.62) && v.z > nose.z) nose.copy(v); } }
  if (nose.z < -5) nose.z = at.head.z + 0.06; nose.sub(at.head); // carried by the head bone
  const faces = meshes.filter((m) => m.morphTargetDictionary).map((m) => ({ m, s: findShapes(Object.keys(m.morphTargetDictionary)) })).filter((x) => Object.keys(x.s).length);
  const has = (k) => faces.some((x) => x.s[k] || x.s[`${k}L`]);
  return {
    three: true, root, turn, B, at, rest, hands, nose, faces, meshes, h: UNIT, w: UNIT * 0.5, can: { talk: has('open') || Boolean(B.jaw), blink: has('lid'), smile: has('smile') },
    info: { floor: UNIT, armR: 26, joints: { hip: [[0, (1 - at.thighL.y) * UNIT], [0, (1 - at.thighR.y) * UNIT]], chin: [UNIT * 0.25, (1 - at.head.y) * UNIT] }, face: { mouth: { y: (1 - at.head.y - nose.y + 0.022) * UNIT } } },
  };
}

// --- pointing bones --------------------------------------------------------------------
const Q = new THREE.Quaternion(), P = new THREE.Quaternion();
function swing(o, q) { o.parent.getWorldQuaternion(P); o.getWorldQuaternion(Q).premultiply(q); o.quaternion.copy(P.invert().multiply(Q)); o.updateWorldMatrix(false, true); }
const spin = (o, axis, a) => { if (o && a) swing(o, new THREE.Quaternion().setFromAxisAngle(axis, a)); };
const aim = (o, from, dir) => swing(o, new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), dir.clone().normalize()));
/** Two bones that reach a point. pole: the way the elbow or knee goes. */
function reach(a, b, end, to, pole) {
  const A = pos(a), l1 = pos(b).distanceTo(A), l2 = pos(end).distanceTo(pos(b)), dir = to.clone().sub(A), d = clamp(dir.length(), abs(l1 - l2) + 1e-3, (l1 + l2) * 0.998); dir.normalize();
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), out = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), knee = A.clone().addScaledVector(dir, l1 * c).addScaledVector(out, l1 * sqrt(1 - c * c)), goal = A.clone().addScaledVector(dir, d);
  aim(a, pos(b).sub(A), knee.clone().sub(A)); aim(b, pos(end).sub(pos(b)), goal.sub(pos(b)));
}
/** The hand points along dir with the palm towards look. Most of the turn is in the forearm, as in a real arm. */
function hold(f, s, dir, look, k = 1, most = 1.25) {
  const hand = f.B[`hand${s}`], fore = f.B[`fore${s}`], H = f.hands[s], now = () => [H.dir.clone().applyQuaternion(quat(hand)), H.palm.clone().applyQuaternion(quat(hand))];
  if (dir) { const [d] = now(), limit = d.angleTo(dir), t = limit > most ? d.clone().lerp(dir, most / limit) : dir; aim(hand, d, d.clone().lerp(t.clone().normalize(), k)); }
  if (!look) return; const [d, p] = now(), want = look.clone().addScaledVector(d, -look.dot(d)); if (want.lengthSq() < 0.02) return; want.normalize();
  const a = clamp(Math.atan2(p.clone().cross(want).dot(d), p.dot(want)), -2.3, 2.3) * k, along = pos(hand).sub(pos(fore)).normalize(); spin(fore, along, a * 0.6); const [d2, p2] = now(), w2 = look.clone().addScaledVector(d2, -look.dot(d2)).normalize(); spin(hand, d2, clamp(Math.atan2(p2.clone().cross(w2).dot(d2), p2.dot(w2)), -1.2, 1.2) * k);
}

// How far an arm that goes out sideways also comes forward, in degrees, for each action: [upper, lower].
const FRONT = { talk: [35, 68], show: [40, 62], give: [60, 85], point: [40, 42], wave: [22, 18], no: [40, 55], shrug: [15, 55], scold: [40, 62], startle: [45, 60], hug: [55, 90], hips: [-12, -8], sit: [70, 100], cheer: [15, 10], jump: [15, 10], dance: [30, 40] };
const WALKS = new Set(['walk', 'run']);

/** Puts the whole body where it belongs at one moment. st is the same as for a cut-out picture, and go: 1 or -1 when walking that way. */
export function pose(f, st) {
  const { B, at, nose } = f, t = st.t ?? 0, clock = st.clock ?? t, act = st.act ?? 'idle', did = (ACTS[act] ?? ACTS.idle)(t), A = st.seat ? { ...ACTS.sit(t), ...did, y: 0, step: undefined } : did, ease = st.still ? 1 : soft(0, 0.45, t), arm = st.near ?? 1, face = arm ? 1 : -1, sits = st.seat ? 1 : (A.sit ?? 0) * ease, walks = WALKS.has(act) && !st.seat;
  f.turn.rotation.set(0, 0, 0); for (const [o, p, q] of f.rest) { o.position.copy(p); o.quaternion.copy(q); } f.root.updateMatrixWorld(true);
  // Hips: up and down, and down to the chair.
  const legL = at.thighL.y - at.footL.y, breathe = sin(clock * 1.9), y = (A.y ?? 0) * ease, seatY = at.thighL.y * 0.62 + 0.04, drop = mix(min(0, y) - 0.004, seatY - at.thighL.y, sits), sway = (A.sway ?? 0) + sin(clock * 0.9) * 0.003 * (1 - sits) + (act === 'dance' ? sin(t * 6) * 0.025 * ease : 0);
  { const to = pos(B.hips).add(V(sway, drop + max(0, y) - (walks ? 0.012 : 0), 0)); B.hips.position.copy(B.hips.parent.worldToLocal(to)); B.hips.updateWorldMatrix(false, true); }
  // Back, neck and head. A bow goes forward, a lean goes sideways.
  const bow = (A.bow ?? 0) * ease, lean = (A.lean ?? 0) * ease, back = B.spine.length ? B.spine : [B.hips], n = back.length;
  for (const o of back) { spin(o, X, ((walks ? lean : 0) * 1.1 + bow * 24 + breathe * 0.5 + sits * 2) * RAD / n); spin(o, Z, -((walks ? 0 : lean * face) + sin(clock * 0.7) * 0.5) * RAD / n); if (act === 'dance') spin(o, Y, sin(t * 6) * 9 * RAD * ease / n); }
  const talk = st.talk ?? 0, shake = act === 'no' ? sin(t * 6) * 15 * ease : act === 'look' ? sin(t * 1.1) * 26 * ease : 0, nod = act === 'nod' ? (0.18 + sin(t * 7) * 0.18) * 34 * ease : bow * 16, top = B.neck ? [[B.neck, 0.4], [B.head, 0.6]] : [[B.head, 1]];
  for (const [o, k] of top) { spin(o, Y, (shake + sin(clock * 0.8) * 2.5) * k * RAD); spin(o, X, (nod + (act === 'drink' ? -9 * ease : 0) + sin(clock * 1.3) * 0.9 + talk * 2.2) * k * RAD); if (act !== 'no') spin(o, Z, -((A.head ?? 0) * face * ease + sin(clock * 1.1) * 0.9) * k * RAD); }

  // Arms.
  const turned = quat(B.head).multiply(f.headRest ??= (() => { const r = f.rest.map(([o, p, q]) => [o, o.position.clone(), o.quaternion.clone(), p, q]); for (const [o, , , p, q] of r) { o.position.copy(p); o.quaternion.copy(q); } f.root.updateMatrixWorld(true); const h = quat(B.head).invert(); for (const [o, p, q] of r) { o.position.copy(p); o.quaternion.copy(q); } f.root.updateMatrixWorld(true); return h; })()), skull = pos(B.head), onFace = (x, dy, dz) => V(x, nose.y + dy, nose.z + dz).applyQuaternion(turned).add(skull);
  const chest = pos(B.armL).add(pos(B.armR)).multiplyScalar(0.5), wide = at.armL.x - at.armR.x, low = pos(B.hips), front = nose.z * 0.9;
  for (const s of ['L', 'R']) {
    const q = s === 'L' ? 1 : -1, mine = (s === 'L') === Boolean(arm), want = act === 'sit' ? null : A.both ?? (mine ? A.a : A.b), a = B[`arm${s}`], e = B[`fore${s}`], h = B[`hand${s}`], hang = sin(clock * 1.5 + q) * 0.8, len = at[`arm${s}`].distanceTo(at[`fore${s}`]) + at[`fore${s}`].distanceTo(at[`hand${s}`]);
    const line = (deg, fwd) => { const g = deg * RAD, w = fwd * RAD; return V(q * sin(g) * cos(w), -cos(g), abs(sin(g)) * sin(w)); };
    // Hanging down: a little away from the body and slightly bent.
    let U = V(q * 0.13, -1, 0.02 + hang * 0.004), F = V(q * 0.05, -1, 0.2 + hang * 0.01), palm = V(-q, 0, 0.15), dir = null, curl = 1;
    if (sits && !want) { U = V(q * 0.16, -1, 0.3); F = V(-q * 0.12, -0.42, 1); palm = V(0, -1, 0); }
    if (walks) { const w = sin(t * (act === 'run' ? 11 : 6.5) + (s === 'L' ? PI : 0)), run = act === 'run'; U = U.lerp(V(q * 0.12, -1, w * (run ? 0.95 : 0.42)), ease); F = F.lerp(run ? V(-q * 0.15, -0.1 + w * 0.3, 1) : V(q * 0.02, -1, 0.3 + w * 0.5), ease); if (run) curl = 2.4; }
    if (typeof want === 'string') {
      // Where the hand goes: [the point it touches, where the wrist is seen from there, the way the palm looks]
      const gap = (A.gap ?? 0) * 0.075, spot = {
        chin: () => [onFace(q * 0.004, -0.046, -0.008), V(q * 0.022, -0.07, 0.034), V(0, 0.4, -1)], mouth: () => [onFace(-q * 0.004, -0.024, 0.016), V(q * 0.036, -0.045, 0.034), V(0, 0.1, -1)], eyes: () => [onFace(q * 0.022, 0.028, 0.004), V(q * 0.05, -0.07, 0.035), V(0, 0, -1)],
        temples: () => [onFace(q * 0.045, 0.045, -0.035), V(q * 0.06, -0.06, 0.02), V(-q, 0, -0.3)], brow: () => [onFace(q * 0.03, 0.05, 0.004), V(q * 0.085, -0.03, 0.02), V(0, -1, -0.3)], ear: () => [onFace(q * 0.05, 0.012, -0.06), V(q * 0.022, -0.09, 0.03), V(-q, 0, 0)],
        heart: () => [V(q * 0.01, mix(chest.y, low.y, 0.3), front + 0.02), V(q * 0.085, -0.03, 0.02), V(0, 0, -1)], belly: () => [V(q * 0.015, mix(chest.y, low.y, 0.75), front + 0.02), V(q * 0.09, 0.01, 0.015), V(0, 0, -1)], arms: () => [V(-q * wide * 0.36, mix(chest.y, low.y, s === 'L' ? 0.3 : 0.42), front * 0.6), V(q * 0.09, -0.02, 0.05), V(0, 0, -1)],
        chest: () => [V(q * 0.03, mix(chest.y, low.y, 0.36), front + 0.08), V(q * 0.06, -0.05, 0.02), V(0, 0.6, -1)], palms: () => [V(q * (0.013 + gap), mix(chest.y, low.y, 0.0), front + 0.075), V(q * 0.004, -0.1, -0.012), V(-q, 0, 0)],
      }[want]?.() ?? null;
      if (spot) { const [touch, off, look] = spot, was = pos(h), rest = pos(a).addScaledVector(U.clone().normalize(), len / 2).addScaledVector(F.clone().normalize(), len / 2), to = rest.lerp(touch.clone().add(off), ease); if (was) reach(a, e, h, to, V(q * (want === 'palms' ? 0.9 : 0.55), -1, want === 'ear' ? 0.2 : -0.25)); if (ease > 0.15) hold(f, s, off.clone().negate().normalize(), look, ease, want === 'palms' ? 2.1 : 1.35); fingers(f, s, want === 'palms' || want === 'brow' ? 0 : want === 'mouth' || want === 'chin' ? 1.7 : 0.55); continue; }
    } else if (want) {
      const [u1, f1] = FRONT[act] ?? [30, 40]; U = U.clone().normalize().lerp(line(want[0], u1), ease); F = F.clone().normalize().lerp(line(want[1], f1), ease);
      if (['wave', 'no', 'startle', 'cheer'].includes(act)) { palm = V(0, 0, 1); curl = 0.3; } else if (['show', 'give', 'shrug', 'talk'].includes(act)) { palm = V(0, 1, 0.2); curl = 0.6; } else if (act === 'point' || act === 'scold') { palm = act === 'point' ? V(0, -1, 0) : V(0, 0, 1); curl = mine ? -1 : 1; } else if (act === 'hug') palm = V(-q, 0, -0.4); else if (act === 'hips') { palm = V(-q, 0, 0); dir = V(-q * 0.7, -0.5, 0.5); } else palm = null;
    }
    aim(a, pos(e).sub(pos(a)), U); aim(e, pos(h).sub(pos(e)), F); hold(f, s, dir, palm, want || sits ? ease || sits : 0.7); fingers(f, s, curl);
  }

  // Legs: the feet stay where they stand, unless they walk, jump or sit.
  for (const s of ['L', 'R']) {
    const q = s === 'L' ? 1 : -1, a = B[`thigh${s}`], k = B[`shin${s}`], foot = B[`foot${s}`], flat = quat(foot), home = at[`foot${s}`];
    if (walks) { const p = A.step + (s === 'L' ? 0 : PI), big = (A.stride ?? 1), sw = sin(p) * 25 * big * ease, kn = (6 + max(0, cos(p)) * 42 * big) * ease; spin(a, X, -sw * RAD); spin(k, X, kn * RAD); spin(foot, X, (sw * 0.55 - kn * 0.35) * RAD); continue; }
    const step = A.step === undefined ? 0 : max(0, sin(A.step + (s === 'L' ? 0 : PI))) * 0.035 * ease, to = home.clone().add(V(0, max(0, y) + step + (A.tuck ?? 0) * 0.35 * ease, 0)); to.lerp(V(home.x + q * 0.01, home.y, pos(a).z + legL * 0.44), sits);
    reach(a, k, foot, to, V(q * 0.12, 0, 1)); foot.parent.getWorldQuaternion(P); foot.quaternion.copy(P.invert().multiply(flat)); foot.updateWorldMatrix(false, true);
  }
  // Turned a little towards the person spoken to; walking people look where they go.
  f.turn.rotation.y = (st.go ? st.go * 72 : walks ? face * 38 : sits ? face * 26 : act === 'sleep' ? 0 : face * 9) * RAD * (st.go ? 1 : max(ease, sits)); f.root.updateMatrixWorld(true);
  express(f, faceNow(st), st.go); return { A, lie: A.lie ?? 0 };
}
/** curl: 0 is a flat hand, 1 is relaxed, 3 is a fist, -1 points with the first finger. */
function fingers(f, s, curl) { for (const [o, axis, name, n] of f.hands[s].bend) { const k = curl < 0 ? (name === 'index' ? 0.1 : 3.4) : curl; o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, k * (n ? 0.38 : 0.26))); } f.B[`hand${s}`].updateWorldMatrix(false, true); }

/** The face. Real faces move less than drawn ones, so everything is gentler. */
function express(f, x) {
  const smile = x.smile ?? 0, inner = x.inner ?? 0, outer = x.outer ?? 0, open = clamp(x.open ?? 0), lid = clamp(x.lid ?? 0), want = { open: open * 0.62, round: open * clamp(x.round ?? 0) * 0.3, smile: max(0, smile) * 0.62, frown: max(0, -smile) * 0.7, lid, wide: (x.wide ?? 0) * 0.6, under: (x.under ?? 0) * 0.7, inner: max(0, inner) * 0.75, outer: max(0, outer) * 0.6, down: max(0, -inner) * 0.8 };
  for (const { m, s } of f.faces) { m.morphTargetInfluences.fill(0); for (const [k, name] of Object.entries(s)) m.morphTargetInfluences[m.morphTargetDictionary[name]] = want[k.replace(/[LR]$/, '')] ?? 0; }
  if (f.B.jaw && !f.faces.some((q) => q.s.open)) spin(f.B.jaw, V(1).applyQuaternion(quat(f.turn)), open * 13 * RAD);
}

// --- drawing ---------------------------------------------------------------------------
let studio;
function light() {
  if (studio) return studio;
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); gl.setPixelRatio(1); gl.setClearColor(0, 0); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), room = new THREE.PMREMGenerator(gl); scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.62;
  const key = new THREE.DirectionalLight('#fff1de', 2.1), rim = new THREE.DirectionalLight('#cfe2ff', 1.1); key.position.set(-1.3, 2.2, 2.4); key.target.position.set(0, 0.6, 0); rim.position.set(1.8, 1.7, -1.8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.004; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -0.9, right: 0.9, top: 0.95, bottom: -0.95, near: 0.5, far: 6 });
  scene.add(key, key.target, rim); return (studio = { gl, scene, cam: new THREE.PerspectiveCamera(18, 1, 0.5, 20), room });
}
const FAR = 4.6;
/** Like draw() of a cut-out picture, but gives a canvas (pic). It is reused by the next call, so copy it at once. */
function draw(st, k = 1) {
  const { gl, scene, cam } = light(), sharp = k > 0.5 ? 1.5 : 1, s = k * UNIT * sharp, w = ceil(1.5 * s), h = ceil(1.46 * s), p = pose(this, st), eye = 0.62;
  gl.setSize(w, h, false); cam.fov = (2 * atan(h / s / 2 / FAR)) / RAD; cam.aspect = w / h; cam.position.set(0, eye, FAR); cam.updateProjectionMatrix(); scene.add(this.root); gl.render(scene, cam); scene.remove(this.root);
  return { w, h, pic: gl.domElement, scale: sharp, x: w / 2, y: h / 2 + eye * s, pose: p };
}
/** The clothes, skin and hair look like cloth, skin and hair in this light. */
function finish(f) {
  for (const m of f.meshes) { m.castShadow = m.receiveShadow = true; for (const x of [m.material].flat()) { if (x.map) { x.map.anisotropy = 8; } if (x.transparent && x.map) Object.assign(x, { transparent: false, alphaTest: 0.32, alphaToCoverage: true, side: THREE.DoubleSide, depthWrite: true }); else if (x.alphaTest) x.alphaToCoverage = true; if (x.metalness > 0.4 && !x.metalnessMap) x.metalness = 0; } }
  f.draw = draw; return f;
}
/** data: the bytes of a .glb file made by dashboard/convert3d.js */
export async function figure3d(data) { const g = await new GLTFLoader().parseAsync(data, ''); return finish(rig(g.scene)); }
export async function loadFigure(url) { const r = await fetch(url); if (!r.ok) throw new Error('The 3D character could not be read'); return figure3d(await r.arrayBuffer()); }
