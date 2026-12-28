// A simple jointed person with bones and a moving mouth, made in code: a stand-in for a downloaded 3D character.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const NAMES = {
  mixamo: (k) => `mixamorig:${k}`,
  rocketbox: (k) => ({ Hips: 'Bip01 Pelvis', Spine: 'Bip01 Spine', Spine1: 'Bip01 Spine1', Neck: 'Bip01 Neck', Head: 'Bip01 Head' })[k] ?? k.replace(/^(Left|Right)(.*)$/, (_, s, p) => `Bip01 ${s[0]} ${{ Shoulder: 'Clavicle', Arm: 'UpperArm', ForeArm: 'Forearm', Hand: 'Hand', UpLeg: 'Thigh', Leg: 'Calf', Foot: 'Foot', HandIndex1: 'Finger1', HandPinky1: 'Finger4', HandMiddle1: 'Finger2' }[p]}`),
  unreal: (k) => ({ Hips: 'pelvis', Spine: 'spine_01', Spine1: 'spine_02', Neck: 'neck_01', Head: 'head' })[k] ?? k.replace(/^(Left|Right)(.*)$/, (_, s, p) => `${{ Shoulder: 'clavicle', Arm: 'upperarm', ForeArm: 'lowerarm', Hand: 'hand', UpLeg: 'thigh', Leg: 'calf', Foot: 'foot', HandIndex1: 'index_01', HandPinky1: 'pinky_01', HandMiddle1: 'middle_01' }[p]}_${s[0].toLowerCase()}`),
  vrm: (k) => ({ Hips: 'J_Bip_C_Hips', Spine: 'J_Bip_C_Spine', Spine1: 'J_Bip_C_Chest', Neck: 'J_Bip_C_Neck', Head: 'J_Bip_C_Head' })[k] ?? k.replace(/^(Left|Right)(.*)$/, (_, s, p) => `J_Bip_${s[0]}_${{ Shoulder: 'Shoulder', Arm: 'UpperArm', ForeArm: 'LowerArm', Hand: 'Hand', UpLeg: 'UpperLeg', Leg: 'LowerLeg', Foot: 'Foot', HandIndex1: 'Index1', HandPinky1: 'Little1', HandMiddle1: 'Middle1' }[p]}`),
};
/** names: whose bone names. scale and facing: files come in every size and direction. */
export function mannequin({ names = 'mixamo', scale = 1, facing = 0, bones: withBones = true } = {}) {
  const P = { Hips: [null, 0, 0.98, 0], Spine: ['Hips', 0, 1.1, 0], Spine1: ['Spine', 0, 1.26, 0], Neck: ['Spine1', 0, 1.5, 0], Head: ['Neck', 0, 1.58, 0.01] };
  for (const [s, q] of [['Left', 1], ['Right', -1]]) Object.assign(P, { [`${s}Shoulder`]: ['Spine1', q * 0.05, 1.44, 0], [`${s}Arm`]: [`${s}Shoulder`, q * 0.19, 1.43, 0], [`${s}ForeArm`]: [`${s}Arm`, q * 0.46, 1.43, 0], [`${s}Hand`]: [`${s}ForeArm`, q * 0.71, 1.43, 0], [`${s}HandMiddle1`]: [`${s}Hand`, q * 0.8, 1.43, 0], [`${s}HandIndex1`]: [`${s}Hand`, q * 0.8, 1.43, 0.03], [`${s}HandPinky1`]: [`${s}Hand`, q * 0.79, 1.43, -0.03], [`${s}UpLeg`]: ['Hips', q * 0.09, 0.93, 0], [`${s}Leg`]: [`${s}UpLeg`, q * 0.09, 0.5, 0], [`${s}Foot`]: [`${s}Leg`, q * 0.09, 0.08, 0] });
  const keys = Object.keys(P), bones = keys.map((k) => { const b = new THREE.Bone(); b.name = NAMES[names](k); return b; });
  keys.forEach((k, i) => { const [up, ...at] = P[k], from = up ? P[up].slice(1) : [0, 0, 0]; bones[i].position.set(...at.map((v, n) => v - from[n])); if (up) bones[keys.indexOf(up)].add(bones[i]); });
  const list = [], put = (g, key, c, morph) => {
    g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, i = keys.indexOf(key); g.deleteAttribute('uv');
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, k) => (k % 4 ? 0 : i)), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, k) => (k % 4 ? 0 : 1)), 4));
    const col = new THREE.Color(c); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [col.r, col.g, col.b]).flat(), 3)); g.userData = { morph, n }; list.push(g);
  };
  const limb = (a, b, r, c) => { const A = new THREE.Vector3(...P[a].slice(1)), B = new THREE.Vector3(...(Array.isArray(b) ? b : P[b].slice(1))), g = new THREE.CapsuleGeometry(r, Math.max(0.01, A.distanceTo(B) - r * 0.6), 6, 14); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(...A.clone().add(B).multiplyScalar(0.5)); put(g, a, c); };
  const skin = '#b98261', shirt = '#2f6fb0', cloth = '#3a3f55';
  limb('Hips', 'Spine', 0.13, cloth); limb('Spine', 'Spine1', 0.135, shirt); limb('Spine1', [0, 1.42, 0], 0.15, shirt); limb('Neck', 'Head', 0.05, skin);
  for (const [s, q] of [['Left', 1], ['Right', -1]]) { limb(`${s}Arm`, `${s}ForeArm`, 0.05, shirt); limb(`${s}ForeArm`, `${s}Hand`, 0.037, skin); put(new THREE.BoxGeometry(0.1, 0.028, 0.08).translate(q * 0.76, 1.43, 0), `${s}Hand`, skin); for (const [f, z] of [['Index', 0.028], ['Middle', 0], ['Pinky', -0.028]]) put(new THREE.CapsuleGeometry(0.011, 0.065, 4, 8).rotateZ(Math.PI / 2).translate(q * 0.84, 1.43, z), `${s}Hand${f}1`, skin); limb(`${s}UpLeg`, `${s}Leg`, 0.075, cloth); limb(`${s}Leg`, `${s}Foot`, 0.055, cloth); put(new THREE.BoxGeometry(0.09, 0.07, 0.25).translate(q * 0.09, 0.035, 0.06), `${s}Foot`, '#222'); }
  put(new THREE.SphereGeometry(0.1, 24, 18).scale(0.8, 1.18, 0.95).translate(0, 1.68, 0.02), 'Head', skin); put(new THREE.SphereGeometry(0.104, 24, 12, 0, Math.PI * 2, 0, 1.5).scale(0.84, 1.15, 1).translate(0, 1.69, 0.005), 'Head', '#1d1512');
  put(new THREE.SphereGeometry(0.014, 10, 8).translate(0, 1.67, 0.122), 'Head', '#a87252'); for (const q of [1, -1]) put(new THREE.SphereGeometry(0.012, 10, 8).translate(q * 0.032, 1.705, 0.106), 'Head', '#111');
  put(new THREE.BoxGeometry(0.045, 0.008, 0.01).translate(0, 1.632, 0.108), 'Head', '#7a2f2f', true);
  const geo = mergeGeometries(list), total = geo.attributes.position.count, move = new Float32Array(total * 3); let at = 0; for (const g of list) { if (g.userData.morph) for (let i = 0; i < g.userData.n; i++) if (g.attributes.position.getY(i) < 1.632) move[(at + i) * 3 + 1] = -0.03; at += g.userData.n; }
  geo.morphAttributes.position = [new THREE.BufferAttribute(move, 3)]; geo.morphTargetsRelative = true;
  const mat = new THREE.MeshStandardMaterial({ name: 'body', vertexColors: true, roughness: 0.7 }), group = new THREE.Group(); group.name = 'person';
  if (!withBones) { group.add(new THREE.Mesh(geo, mat)); return group; }
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.name = 'body'; mesh.morphTargetDictionary = { jawOpen: 0 }; mesh.morphTargetInfluences = [0]; const top = new THREE.Group(); top.name = 'armature'; top.add(bones[0]); top.scale.setScalar(scale); top.rotation.y = facing; group.add(top, mesh); group.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones, bones.map((_, i) => new THREE.Matrix4().makeTranslation(...P[keys[i]].slice(1).map((v) => -v)))), new THREE.Matrix4());
  return group;
}
export async function glb(options) {
  globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = `data:application/octet-stream;base64,${Buffer.from(r).toString('base64')}`; this.onloadend?.(); }); } };
  return Buffer.from(await new GLTFExporter().parseAsync(mannequin(options), { binary: true, onlyVisible: false }));
}
