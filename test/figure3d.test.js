import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { boneOf, findShapes, pictureFor } from '../render/bones.js';
import { pose, rig } from '../render/figure3d.js';
import { ACTS, FEELINGS } from '../render/puppet.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { fbx } from './fbx.js';
import { mannequin } from './mannequin.js';

const at = (o) => o.getWorldPosition(new THREE.Vector3());
test('bones are found by the names every program gives them', () => {
  for (const [name, side, key] of [['mixamorig:LeftArm', 'L', 'arm'], ['mixamorigLeftForeArm', 'L', 'fore'], ['Bip01 L UpperArm', 'L', 'arm'], ['Bip01_R_Calf', 'R', 'shin'], ['upperarm_l', 'L', 'arm'], ['J_Bip_R_LowerLeg', 'R', 'shin'], ['CC_Base_L_Thigh', 'L', 'thigh'], ['upper_armL', 'L', 'arm'], ['forearm.R', 'R', 'fore'], ['mixamorig:LeftUpLeg', 'L', 'thigh'], ['mixamorig:Head', '', 'head'], ['Bip01 Pelvis', '', 'hips'], ['Bip01 MJaw', '', 'jaw']]) { const b = boneOf(name); assert.equal(b?.key, key, name); assert.equal(b.side, side, name); }
  for (const name of ['upperarm_twist_01_l', 'ik_hand_l', 'HeadTop_End', 'hair_01', 'armature']) assert.equal(boneOf(name), null, name);
  assert.equal(boneOf('Bip01 L Finger21').finger, 'middle'); assert.equal(boneOf('mixamorig:RightHandThumb1').finger, 'thumb');
});
test('face shapes and separate skin pictures are matched by name', () => {
  const s = findShapes(['blendShape.AK_25_JawOpen', 'AK_44_MouthSmileLeft', 'AK_45_MouthSmileRight', 'AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight']); assert.ok(s.open && s.smileL && s.smileR && s.lidL && s.lidR);
  const f = ['f001_body_color.tga', 'f001_body_normal.tga', 'f001_head_color.tga', 'f001_head_normal.tga', 'f001_head_specular.tga', 'f001_head_normal_wrinkle.tga', 'f001_opacity_color.tga'];
  assert.equal(pictureFor('f001_head', f), 'f001_head_color.tga'); assert.equal(pictureFor('f001_body', f), 'f001_body_color.tga'); assert.equal(pictureFor('f001_head', f, 'normal'), 'f001_head_normal.tga'); assert.equal(pictureFor('f001_opacity', f), 'f001_opacity_color.tga');
});
test('any size, direction and skeleton stands up one unit tall, facing the camera', () => {
  for (const o of [{}, { names: 'rocketbox', scale: 100 }, { names: 'unreal', facing: Math.PI }, { names: 'vrm', facing: 1.2, scale: 0.01 }]) {
    const f = rig(mannequin(o)), k = JSON.stringify(o); assert.ok(Math.abs(at(f.B.footL).y - 0.045) < 0.02, `${k} feet ${at(f.B.footL).y}`); assert.ok(f.at.armL.x > 0.05 && f.at.armR.x < -0.05, `${k} sides`); assert.ok(f.nose.z > 0.03, `${k} face ${f.nose.z}`); assert.ok(f.can.talk);
  }
  assert.throws(() => rig(mannequin({ bones: false })), /no bones/);
});
test('every action and feeling moves the body without breaking it', () => {
  const f = rig(mannequin()), len = (a, b) => at(f.B[a]).distanceTo(at(f.B[b])), want = ['armL,foreL', 'foreL,handL', 'thighL,shinL', 'shinL,footL', 'armR,foreR', 'thighR,shinR'].map((x) => [x, len(...x.split(','))]);
  for (const act of Object.keys(ACTS)) for (const near of [0, 1]) for (const t of [0, 0.2, 0.7, 1.3, 2.4]) {
    pose(f, { act, feel: 'happy', t, clock: t, talk: 0.5, near }); for (const [x, l] of want) assert.ok(Math.abs(len(...x.split(',')) - l) < 1e-4, `${act} ${x}`); for (const o of Object.values(f.B).flat()) assert.ok(Number.isFinite(at(o).y), act);
    if (!['jump', 'cheer', 'walk', 'run', 'dance', 'startle', 'sit'].includes(act)) for (const s of ['footL', 'footR']) assert.ok(Math.abs(at(f.B[s]).y - f.at[s].y) < 0.012, `${act}: feet stay on the floor`);
  }
  for (const feel of Object.keys(FEELINGS)) pose(f, { act: 'talk', feel, t: 1, talk: 1, near: 1 });
});
test('hands go where the action says', () => {
  const f = rig(mannequin()), hand = (act, s, t = 1.2) => { pose(f, { act, t, clock: t, near: 1, still: true }); return at(f.B[`hand${s}`]); }, head = f.at.head.y;
  assert.ok(hand('wave', 'L').y > f.at.armL.y); assert.ok(hand('idle', 'L').y < 0.62); assert.ok(hand('cheer', 'R').y > head); { const l = hand('namaste', 'L'), r = at(f.B.handR); assert.ok(l.distanceTo(r) < 0.09, `palms together ${l.distanceTo(r)}`); assert.ok(l.z > 0.05); }
  assert.ok(Math.abs(hand('phone', 'L').y - (head + f.nose.y - 0.07)) < 0.06); assert.ok(hand('sit', 'L').z > 0.05); pose(f, { act: 'sit', t: 1, still: true, near: 1 }); assert.ok(at(f.B.hips).y < f.at.hips.y - 0.1);
  pose(f, { act: 'talk', t: 1, talk: 1, near: 1 }); assert.ok(f.meshes[0].morphTargetInfluences[0] > 0.3); pose(f, { act: 'talk', t: 1, talk: 0, near: 1 }); assert.ok(f.meshes[0].morphTargetInfluences[0] < 0.05);
});
test('a person from an FBX file moves like the same person from any other file', () => {
  const load = () => new FBXLoader().parse(new TextEncoder().encode(fbx({ picture: '' })).buffer, ''), a = rig(mannequin({ names: 'rocketbox' })), b = rig(load());
  const middle = (f) => { const m = f.meshes[0], g = m.geometry.attributes, out = {}, v = new THREE.Vector3(); for (let i = 0; i < g.position.count; i += 7) { const n = m.skeleton.bones[g.skinIndex.getX(i)].name.replace(/\W|_/g, ''); m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); (out[n] ??= []).push(v.y); } return Object.fromEntries(Object.entries(out).map(([k, l]) => [k, l.reduce((x, y) => x + y) / l.length])); };
  for (const act of ['wave', 'sit', 'namaste']) { for (const f of [a, b]) pose(f, { act, t: 1.2, clock: 1.2, near: 1, still: true }); const A = middle(a), B = middle(b); assert.ok(Object.keys(A).length > 20); for (const k of Object.keys(A)) assert.ok(Math.abs(A[k] - B[k]) < 0.02, `${act} ${k}: ${A[k]} ${B[k]}`); }
  assert.ok(b.can.talk);
});
