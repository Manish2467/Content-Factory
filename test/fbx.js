// Writes the stand-in person as a text FBX file whose skin colour is in a separate picture, the way many free people come.
import { mannequin } from './mannequin.js';
import * as THREE from 'three';
const nums = (a) => `*${a.length} {\n a: ${a.map((v) => Number(v.toFixed(6))).join(',')}\n}`;
export function fbx({ names = 'rocketbox', material = 'f001_body', picture = 'f001_body_color.tga' } = {}) {
  const g = mannequin({ names }); g.updateMatrixWorld(true); let mesh; g.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); const bones = mesh.skeleton.bones; // in the order the skin refers to them
  const p = mesh.geometry.attributes.position, si = mesh.geometry.attributes.skinIndex, n = p.count, verts = [], jaw = mesh.geometry.morphAttributes.position[0], id = new Map(bones.map((b, i) => [b, 1000 + i])), obj = [], con = [], link = (a, b, prop) => con.push(prop ? ` C: "OP",${a},${b}, "${prop}"` : ` C: "OO",${a},${b}`);
  for (let i = 0; i < n; i++) verts.push(p.getX(i) * 100, p.getY(i) * 100, p.getZ(i) * 100);
  const faces = Array.from({ length: n }, (_, i) => (i % 3 === 2 ? -(i + 1) : i)), uv = Array.from({ length: n }, () => [0.5, 0.5]).flat();
  obj.push(` Geometry: 1, "Geometry::body", "Mesh" {\n Vertices: ${nums(verts)}\n PolygonVertexIndex: ${nums(faces)}\n GeometryVersion: 124\n LayerElementUV: 0 {\n Version: 101\n Name: "UVMap"\n MappingInformationType: "ByPolygonVertex"\n ReferenceInformationType: "Direct"\n UV: ${nums(uv)}\n }\n LayerElementMaterial: 0 {\n Version: 101\n Name: ""\n MappingInformationType: "AllSame"\n ReferenceInformationType: "IndexToDirect"\n Materials: *1 {\n a: 0\n }\n }\n }`);
  obj.push(` Model: 2, "Model::hipoly_body", "Mesh" {\n Version: 232\n Properties70: {\n }\n }`, ` Material: 3, "Material::${material}", "" {\n Version: 102\n ShadingModel: "phong"\n Properties70: {\n P: "DiffuseColor", "Color", "", "A",0.8,0.8,0.8\n }\n }`); link(2, 0); link(1, 2); link(3, 2);
  if (picture) { obj.push(` Texture: 4, "Texture::skin", "" {\n Type: "TextureVideoClip"\n FileName: "C:\\work\\${picture}"\n RelativeFilename: "..\\Textures\\${picture}"\n }`); link(4, 3, 'DiffuseColor'); }
  obj.push(` Deformer: 5, "Deformer::skin", "Skin" {\n Version: 101\n }`); link(5, 1);
  for (const [i, b] of bones.entries()) {
    const at = b.position, w = b.getWorldPosition(new THREE.Vector3()).multiplyScalar(100), me = id.get(b); obj.push(` Model: ${me}, "Model::${b.name}", "LimbNode" {\n Version: 232\n Properties70: {\n P: "Lcl Translation", "Lcl Translation", "", "A",${at.x * 100},${at.y * 100},${at.z * 100}\n }\n }`); link(me, b.parent?.isBone ? id.get(b.parent) : 0);
    const mine = []; for (let k = 0; k < n; k++) if (si.getX(k) === i) mine.push(k); if (!mine.length) continue;
    obj.push(` Deformer: ${2000 + i}, "SubDeformer::${b.name}", "Cluster" {\n Version: 100\n Indexes: ${nums(mine)}\n Weights: ${nums(mine.map(() => 1))}\n Transform: ${nums([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -w.x, -w.y, -w.z, 1])}\n TransformLink: ${nums([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, w.x, w.y, w.z, 1])}\n }`); link(2000 + i, 5); link(me, 2000 + i);
  }
  const moved = []; for (let k = 0; k < n; k++) if (jaw.getY(k)) moved.push(k);
  obj.push(` Geometry: 7, "Geometry::AK_25_JawOpen", "Shape" {\n Version: 100\n Indexes: ${nums(moved)}\n Vertices: ${nums(moved.flatMap((k) => [0, jaw.getY(k) * 100, 0]))}\n }`, ` Deformer: 8, "Deformer::shapes", "BlendShape" {\n Version: 100\n }`, ` Deformer: 9, "SubDeformer::AK_25_JawOpen", "BlendShapeChannel" {\n Version: 100\n DeformPercent: 0\n FullWeights: *1 {\n a: 100\n }\n }`); link(8, 1); link(9, 8); link(7, 9);
  return `; FBX 7.4.0 project file\nFBXHeaderExtension:  {\n FBXHeaderVersion: 1003\n FBXVersion: 7400\n}\nGlobalSettings:  {\n Version: 1000\n Properties70:  {\n P: "UpAxis", "int", "Integer", "",1\n P: "UnitScaleFactor", "double", "Number", "",1\n }\n}\nObjects:  {\n${obj.join('\n')}\n}\nConnections:  {\n${con.join('\n')}\n}\n`.replace(/^ +/gm, (x) => x).split('\n').reduce((o, l) => { const t = l.trim(); if (t === '}') o.d--; o.out.push('\t'.repeat(Math.max(0, o.d)) + t); if (t.endsWith('{')) o.d++; return o; }, { d: 0, out: [] }).out.join('\n');
}
/** A one-colour TGA picture. */
export function tga([r, g, b], w = 64) { const h = Buffer.alloc(18); h[2] = 2; h.writeUInt16LE(w, 12); h.writeUInt16LE(w, 14); h[16] = 24; return Buffer.concat([h, Buffer.from(Array.from({ length: w * w }, () => [b, g, r]).flat())]); }
