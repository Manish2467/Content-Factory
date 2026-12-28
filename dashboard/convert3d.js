// Turns a downloaded 3D person (GLB, VRM, FBX, or a ZIP with its pictures) into one small, clean .glb file. It runs in the
// page, on this computer: the file you downloaded is never sent anywhere.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { figure3d } from './figure3d.js';
import { pictureFor } from './bones.js';

const PIC = /\.(?:png|jpe?g|webp|tga|bmp)$/i, base = (p) => decodeURIComponent(String(p)).replace(/^.*[\\/]/, '').toLowerCase();
export const IS_3D = /\.(?:glb|gltf|vrm|fbx|zip)$/i;
const OTHER = { blend: 'Blender', obj: 'OBJ', max: '3ds Max', dae: 'DAE', usdz: 'USDZ', stl: 'STL', unitypackage: 'Unity', rar: 'RAR', '7z': '7z' };

/** Every file, with the ones inside a ZIP taken out. */
async function open(files) {
  const out = new Map();
  for (const f of files) {
    if (f.size > 600e6) throw new Error(`${f.name} is over 600 MB. Choose a smaller version of the character.`);
    if (!/\.zip$/i.test(f.name)) { out.set(f.name, f); continue; }
    let inside; try { inside = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (x) => !/(?:^|\/)(?:__MACOSX|\.)/.test(x.name) && x.originalSize < 600e6 && (PIC.test(x.name) || /\.(?:glb|gltf|vrm|fbx|bin)$/i.test(x.name)) }); } catch { throw new Error('That ZIP file could not be opened'); }
    for (const [name, data] of Object.entries(inside)) out.set(name, new Blob([data]));
  }
  return out;
}

const asCanvas = (img) => {
  const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  if (img.data) g.putImageData(new ImageData(new Uint8ClampedArray(img.data.buffer ?? img.data, img.data.byteOffset ?? 0, w * h * 4), w, h), 0, 0); else g.drawImage(img, 0, 0); return c;
};
/** A smaller copy of a picture on the character. Photos without see-through parts are kept as JPG. */
function smaller(tex, most) {
  if (!tex?.image?.width) return null; const from = asCanvas(tex.image), k = Math.min(1, most / Math.max(from.width, from.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(from.width * k)); c.height = Math.max(1, Math.round(from.height * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data; let clear = false; for (let i = 3; i < d.length; i += 16) if (d[i] < 250) { clear = true; break; }
  const t = new THREE.CanvasTexture(c); Object.assign(t, { flipY: tex.flipY, colorSpace: tex.colorSpace, wrapS: tex.wrapS, wrapT: tex.wrapT, channel: tex.channel }); t.offset.copy(tex.offset); t.repeat.copy(tex.repeat); t.rotation = tex.rotation; t.userData = { mimeType: clear ? 'image/png' : 'image/jpeg', clear }; return t;
}

/** files: what the owner chose. say: tells what is happening. @returns {{ glb: Blob, face: Blob, can, notes }} */
export async function convert(files, say = () => {}) {
  say('Opening the 3D file'); const all = await open(files), names = [...all.keys()], size = (n) => all.get(n).size, models = names.filter((n) => /\.(?:glb|gltf|vrm|fbx)$/i.test(n));
  // A folder can hold the same person several times: the one with a moving face comes first, then the biggest.
  const main = models.sort((a, b) => /facial|blendshape|arkit/i.test(b) - /facial|blendshape|arkit/i.test(a) || size(b) - size(a))[0];
  if (!main) { const x = names.map((n) => OTHER[n.split('.').pop().toLowerCase()]).find(Boolean); throw new Error(x ? `${x} files cannot be used here. Download the character as GLB or FBX.` : 'Choose a GLB, FBX or VRM file, or the ZIP it came in.'); }
  const urls = new Map(), manager = new THREE.LoadingManager(), lost = new Set(); for (const [n, b] of all) if (n !== main) urls.set(base(n), URL.createObjectURL(b));
  manager.addHandler(/\.tga$/i, new TGALoader(manager)); manager.setURLModifier((u) => { if (/^(?:data|blob):/.test(u) && !urls.has(base(u))) return u; const hit = urls.get(base(u)); if (!hit) lost.add(base(u)); return hit ?? 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA='; }); // nothing is ever fetched from outside
  const settled = new Promise((ok) => { let on = false; manager.onStart = () => { on = true; }; manager.onLoad = ok; setTimeout(() => { if (!on) ok(); }, 1500); setTimeout(ok, 60_000); });
  try {
    const data = await all.get(main).arrayBuffer(); let scene;
    try {
      if (/\.fbx$/i.test(main)) { scene = new FBXLoader(manager).parse(data, ''); await settled; } else { const l = new GLTFLoader(manager); l.setMeshoptDecoder(MeshoptDecoder); scene = (await l.parseAsync(data, '')).scene; }
    } catch (e) { console.warn(e); throw new Error(/DRACO/i.test(e.message) ? 'This file is packed in a way (Draco) this app cannot open. Download it without compression, or as FBX.' : 'This 3D file could not be read. It may be damaged, or saved by a very old program. Try the GLB or FBX version again.'); }
    say('Getting the character ready');
    // Only the person: no lights, cameras, or simpler copies of the same body for far away.
    const drop = [], meshes = []; scene.traverse((o) => { if (o.isLight || o.isCamera || o.isLine || o.isPoints) drop.push(o); else if (o.isMesh) meshes.push(o); });
    const level = (o) => /ultra.?low|lod[_ ]?[2-9]/i.test(o.name) ? 3 : /low.?poly|lod[_ ]?1/i.test(o.name) ? 2 : /mid.?poly/i.test(o.name) ? 1 : 0, best = Math.min(...meshes.map(level)); if (meshes.some((m) => level(m) !== best) && meshes.some((m) => /poly|lod/i.test(m.name))) drop.push(...meshes.filter((m) => level(m) > best));
    for (const o of drop) o.removeFromParent();
    const pics = names.filter((n) => PIC.test(n)), made = new Map(), kept = new Map(); let bare = 0;
    const read = async (n) => { const u = urls.get(base(n)); return (/\.tga$/i.test(n) ? new TGALoader() : new THREE.TextureLoader()).loadAsync(u); }, small = (t, most) => { if (!t) return null; if (!kept.has(t.uuid)) kept.set(t.uuid, smaller(t, most)); return kept.get(t.uuid); };
    const good = (t) => (t?.image?.width > 1 ? t : null);
    for (const o of scene.children.length ? meshes.filter((m) => !drop.includes(m)) : []) {
      const list = [o.material].flat(), out = [];
      for (const m of list) {
        if (!made.has(m)) {
          let map = good(m.map), normal = good(m.normalMap);
          if (!map && pics.length) { const n = pictureFor(`${m.name} ${o.name}`, pics); if (n) { map = await read(n); map.colorSpace = THREE.SRGBColorSpace; } } if (!normal && pics.length) { const n = pictureFor(`${m.name} ${o.name}`, pics, 'normal'); if (n) normal = await read(n); }
          if (map) map.colorSpace = THREE.SRGBColorSpace; else bare++;
          const c = small(map, 2048), s = new THREE.MeshStandardMaterial({ name: m.name, color: map ? '#ffffff' : m.color ?? '#b9a08c', map: c, normalMap: small(normal, 1024), roughness: m.isMeshStandardMaterial ? Math.max(0.45, m.roughness) : 0.72, metalness: 0, side: m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide });
          if (c?.userData.clear && (m.transparent || m.alphaTest > 0 || m.alphaMap || /hair|lash|brow|opac|alpha|beard/i.test(m.name))) s.transparent = true; else if (c?.userData.clear) c.userData.mimeType = 'image/jpeg'; made.set(m, s);
        }
        out.push(made.get(m));
      }
      o.material = Array.isArray(o.material) ? out : out[0];
    }
    say('Saving a small copy'); scene.updateMatrixWorld(true);
    const bytes = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: false, animations: [] }), f = await figure3d(bytes.slice(0)), notes = [];
    if (!f.can.talk) notes.push('mouth3d'); else if (!f.can.blink && !f.can.smile) notes.push('face3d'); if (bare && bare === made.size) notes.push('colour3d');
    const d = f.draw({ act: 'idle', feel: 'happy', t: 2, clock: 2, still: true }, 1), c = document.createElement('canvas'); c.width = 560; c.height = 1080; const k = 1 / d.scale; c.getContext('2d').drawImage(d.pic, 280 - d.x * k, 1050 - d.y * k, d.w * k, d.h * k);
    return { glb: new Blob([bytes]), face: await new Promise((ok) => c.toBlob(ok, 'image/png')), can: f.can, notes };
  } finally { for (const u of urls.values()) URL.revokeObjectURL(u); }
}
/** One body for the upload: the length of the picture, the picture, then the character. */
export const pack = ({ glb, face }) => { const n = new DataView(new ArrayBuffer(4)); n.setUint32(0, face.size, true); return new Blob([n.buffer, face, glb]); };
