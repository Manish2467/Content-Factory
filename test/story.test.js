import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
const { ACTS, FEELINGS, build, draw } = await import('../render/puppet.js');
const { FLOOR, camera, spots, tall } = await import('../render/stage-paint.js');
const { PLACES } = await import('../render/stage-places.js');
const { direct, readStory } = await import('../src/story.js');
const { looksReal, fromCamera } = await import('../src/characters.js');
const { startDashboard } = await import('../src/dashboard.js');
const { glb } = await import('./mannequin.js');
const server = await startDashboard(0), base = `http://localhost:${server.address().port}`;
test.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); });

const WHO = ['Hajurba', 'Sita', 'Bhunte'].map((name, i) => ({ id: `0000000${i}`, name, size: 'adult', looks: [{ id: `look${i}`, tag: '' }] }));
const of = (line, name) => line.actors.find((a) => a.who === WHO.find((c) => c.name === name).id);

/** A simple cartoon on white: head, face, shirt, arms, legs. */
function cartoon(file) {
  const w = 500, h = 1000, d = Buffer.alloc(w * h * 4, 255), dot = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; };
  const oval = (cx, cy, rx, ry, c) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) dot(x, y, ...c); };
  const limb = (a, b, r, c) => { for (let k = 0; k <= 200; k++) oval(a[0] + (b[0] - a[0]) * k / 200, a[1] + (b[1] - a[1]) * k / 200, r, r, c); };
  const skin = [226, 170, 122], shirt = [40, 120, 200], trousers = [60, 60, 80];
  limb([205, 620], [195, 900], 30, trousers); limb([295, 620], [305, 900], 30, trousers); oval(185, 940, 48, 24, [30, 30, 30]); oval(315, 940, 48, 24, [30, 30, 30]);
  limb([170, 390], [120, 500], 24, shirt); limb([120, 500], [95, 600], 18, skin); limb([330, 390], [380, 500], 24, shirt); limb([380, 500], [405, 600], 18, skin);
  limb([250, 330], [250, 380], 24, skin); for (let y = 365; y < 640; y++) for (let x = 172; x < 328; x++) dot(x, y, ...shirt);
  oval(250, 190, 112, 140, skin); oval(250, 95, 112, 62, [40, 25, 20]);
  for (const x of [208, 292]) { oval(x, 195, 20, 15, [255, 255, 255]); oval(x, 195, 9, 9, [20, 20, 20]); } oval(250, 268, 30, 9, [150, 40, 40]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', file], { input: d }); return fs.readFileSync(file);
}
const post = async (u, body) => { const pic = Buffer.isBuffer(body), r = await fetch(base + u, { method: 'POST', headers: { origin: base, 'content-type': pic ? 'application/octet-stream' : 'application/json' }, body: pic ? body : JSON.stringify(body) }); return { code: r.status, ...(await r.json()) }; };
const get = async (u) => { const r = await fetch(base + u); return { code: r.status, type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) }; };

test('brackets are understood in English and Nepali', () => {
  assert.deepEqual(direct('worried'), { feel: 'worried' }); assert.equal(direct('coughing').act, 'cough'); assert.equal(direct('red kurta').wear.top.length, 7); assert.ok(direct('blue pants').wear.bottom);
  assert.deepEqual(direct('sleepy'), { feel: 'sleepy' }); assert.equal(direct('sleeping').act, 'sleep'); assert.ok(direct('comes in').comes && direct('goes away').goes);
  assert.deepEqual(direct('sitting, crying'), { seat: true, act: 'cry', feel: 'crying' }); assert.deepEqual(direct('crying, sitting').act, 'cry');
  assert.deepEqual(direct('blorp').left, ['blorp']);
});
test('a story becomes scenes: who is there, what they do, and their clothes stay', () => {
  const { lines, notes } = readStory('[Place: kitchen]\nHajurba (sick, sitting): मलाई ज्वरो आयो।\nSita (comes in, worried, red kurta): के भयो?\nHajurba (coughing): खोकी पनि।\nHajurba (standing): अब ठिक छु।\n[Place: village]\nSita: नमस्ते!', WHO);
  assert.deepEqual(notes, []); assert.equal(lines.length, 5); assert.deepEqual(lines.map((l) => l.place), ['kitchen', 'kitchen', 'kitchen', 'kitchen', 'village']);
  assert.equal(of(lines[0], 'Sita'), undefined, 'not there before coming in'); assert.ok(of(lines[1], 'Sita').comes);
  assert.equal(of(lines[1], 'Hajurba').act, 'sit'); const cough = of(lines[2], 'Hajurba'); assert.ok(cough.seat && cough.act === 'cough', 'stays seated while coughing');
  assert.ok(!of(lines[3], 'Hajurba').seat, 'stands up'); assert.equal(of(lines[4], 'Sita').wear.top, of(lines[1], 'Sita').wear.top); assert.equal(of(lines[4], 'Sita').act, 'namaste');
});
test('extra pictures of a character are used when they fit, and only then', () => {
  const sita = { ...WHO[1], looks: [{ id: 'main', tag: '' }, { id: 'sad', tag: 'sad' }, { id: 'side', tag: 'side view' }] }, pics = (t) => readStory(t, [sita]).lines.map((l) => l.actors[0].look ?? 'main');
  assert.deepEqual(pics('Sita (sad): एक।\nSita (happy): दुई।\nSita (side view): तीन।\nSita: चार।\nSita (normal clothes): पाँच।'), ['sad', 'main', 'side', 'side', 'main']);
});
test('a story explains what is wrong', () => {
  assert.throws(() => readStory('Gita: नमस्ते', WHO), /no character called "Gita"/); assert.throws(() => readStory('[Place: home]\nSita (sad)', WHO), /what the characters say/); assert.throws(() => readStory('Sita: hi', []), /at least one character/);
  assert.match(readStory('[Place: moon base]\nSita: नमस्ते', WHO).notes.join(), /moon base/); assert.match(readStory('Sita (blorping): नमस्ते', WHO).notes.join(), /blorping/);
});
test('photos of real people are refused, drawn and 3D ones are not', () => {
  assert.ok(looksReal({ face: 0.9, kind: { people: 0.9 } })); assert.ok(looksReal({ camera: true })); assert.ok(!looksReal({ face: 0.9, kind: { people: 0.8, doll: 0.5 } })); assert.ok(!looksReal({}));
  const exif = Buffer.alloc(60); exif.write('Exif\0\0II', 4, 'latin1'); exif.writeUInt16LE(42, 12); exif.writeUInt32LE(8, 14); exif.writeUInt16LE(1, 18); exif.writeUInt16LE(0x010f, 20); assert.ok(fromCamera(exif)); assert.ok(!fromCamera(Buffer.from('plain')));
});
test('everyone fits on the stage and the camera never shows an edge', () => {
  for (const n of [1, 2, 3, 4]) { assert.equal(spots(n).length, n); assert.ok(tall(n) < FLOOR);
    for (let i = 0; i < n; i++) for (const cam of ['wide', 'near']) for (const u of [0, 0.5, 1]) { const { zoom, ox, oy } = camera({ count: n, cam, actors: Array.from({ length: n }, (_, k) => ({ spot: k, act: 'talk', say: k === i, puppet: { size: 1 } })) }, u, false); assert.ok(ox <= 0.5 && oy <= 0.5 && ox + 1080 * zoom >= 1079.5 && oy + 1920 * zoom >= 1919.5, `${n} ${i} ${cam} ${u}`); } }
  for (const id of Object.keys(PLACES)) assert.ok(fs.statSync(new URL(`../render/places/${id}.jpg`, import.meta.url)).size > 2000, id);
});
test('a character: read, corrected, saved, acted out, and removed', async () => {
  const pic = cartoon(path.join(tmp, 'c.png')), r = await post('/api/character', pic); assert.equal(r.code, 200, r.error);
  const { look, info } = r, j = info.joints; assert.ok(j.chin[1] > 200 && j.chin[1] < 420, `chin ${j.chin}`); assert.ok(j.hand[0][0] < j.shoulder[0][0] && j.hand[1][0] > j.shoulder[1][0]); assert.ok(j.foot[0][1] > j.knee[0][1] && j.knee[0][1] > j.hip[0][1]); assert.ok(info.face?.eyes.length === 2);
  assert.deepEqual((await post(`/api/look/${look}`, { joints: { chin: [j.chin[0], j.chin[1] + 5] } })).info.joints.chin, [j.chin[0], j.chin[1] + 5]);
  assert.equal((await post('/api/characters', { name: 'Gopal', looks: [{ id: look }] })).code, 400, 'must be confirmed'); const c = await post('/api/characters', { name: 'Gopal', size: 'child', allowed: true, looks: [{ id: look }] }); assert.equal(c.name, 'Gopal');
  assert.equal((await post('/api/characters', { name: 'gopal', allowed: true, looks: [{ id: look }] })).code, 400, 'one of each name');
  const png = await get(`/look/${look}`); assert.equal(png.type, 'image/png');

  // Every action and feeling keeps the figure whole: nothing empty, nothing torn off.
  const img = { w: info.w, h: info.h, data: new Uint8ClampedArray(execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { input: png.body, maxBuffer: 1e8 })) }, p = build(img, info), solid = (d) => { let n = 0; for (let i = 3; i < d.data.length; i += 4) if (d.data[i] > 128) n++; return n; };
  const plain = solid(draw(p, { act: 'idle', feel: 'neutral', t: 1, clock: 1, near: 1 }, 0.3)); assert.ok(plain > 3000);
  for (const [act, feel, seat] of [...Object.keys(ACTS).map((a) => [a, 'neutral']), ...Object.keys(FEELINGS).map((f) => ['talk', f]), ['cough', 'sick', true], ['cry', 'crying', true]]) { const n = solid(draw(p, { act, feel, seat, t: 1, clock: 1, near: 1, talk: 0.6 }, 0.3)); assert.ok(n > plain * 0.6 && n < plain * 1.25, `${act} ${feel} ${n} of ${plain}`); }

  const s = await post('/api/story/check', { text: '[Place: school]\nGopal (happy, green shirt): नमस्ते!' }); assert.equal(s.lines[0].place, 'school'); assert.equal(s.lines[0].actors[0].puppet.look, look); assert.equal(s.lines[0].actors[0].puppet.size, 0.68); assert.ok(s.lines[0].actors[0].puppet.wear.top);
  assert.equal((await post('/api/story/check', { text: 'Nobody: नमस्ते' })).code, 400); assert.match((await post('/api/story/check', { text: '' })).example, /Gopal/);
  assert.equal((await post(`/api/characters/${c.id}/remove`, {})).code, 200); assert.ok((await get(`/look/${look}`)).code >= 400);
});
test('the page gets the drawing code and the places, and nothing else', async () => {
  for (const f of ['/puppet.js', '/stage-paint.js']) assert.match((await get(f)).type, /javascript/); assert.equal((await get('/place/village')).type, 'image/jpeg');
  for (const u of ['/look/..%2f..%2fpackage', '/place/..%2fpuppet', '/look/zz', '/stage-places.js']) assert.ok((await get(u)).code >= 400, u);
  assert.equal((await post('/api/character', Buffer.from('not a picture'))).code, 400);
});

test('a 3D person can be added, saved, used in a story and removed', async () => {
  const face = cartoon(path.join(tmp, 'face.png')), model = await glb(), body = (m, f = face) => { const n = Buffer.alloc(4); n.writeUInt32LE(f.length); return Buffer.concat([n, f, m]); };
  const r = await post('/api/character3d', body(model)); assert.equal(r.code, 200, r.error); assert.ok(r.info.three);
  assert.equal((await post('/api/characters', { name: 'Ram', looks: [{ id: r.look }] })).code, 400, 'must be confirmed'); const c = await post('/api/characters', { name: 'Ram', size: 'adult', allowed: true, looks: [{ id: r.look }] }); assert.equal(c.name, 'Ram', c.error);
  const back = await get(`/model/${r.look}`); assert.equal(back.code, 200); assert.ok(back.body.equals(model)); assert.equal((await get(`/look/${r.look}`)).code, 200);
  const check = await post('/api/story/check', { text: '[Place: kitchen]\nRam (happy, red shirt): नमस्ते' }); assert.match(check.notes.join(), /3D character/);
  assert.equal((await post(`/api/look/${r.look}`, { spot: 'chin', x: 1, y: 1 })).code, 400, 'there are no dots');
  assert.equal((await post(`/api/characters/${c.id}/remove`, {})).code, 200); assert.ok((await get(`/model/${r.look}`)).code >= 400);
});
test('a 3D file that is damaged, has no bones, or points outside itself is refused', async () => {
  const face = cartoon(path.join(tmp, 'face2.png')), body = (m) => { const n = Buffer.alloc(4); n.writeUInt32LE(face.length); return Buffer.concat([n, face, m]); };
  const change = (m, fn) => { const n = m.readUInt32LE(12), j = JSON.parse(m.toString('utf8', 20, 20 + n)); fn(j); let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)]); const out = Buffer.concat([m.subarray(0, 20), t, m.subarray(20 + n)]); out.writeUInt32LE(out.length, 8); out.writeUInt32LE(t.length, 12); return out; }, model = await glb();
  for (const [bad, why] of [[Buffer.from('not a model at all, really not'), /damaged/], [model.subarray(0, 5000), /damaged/], [await glb({ bones: false }), /bones/], [change(model, (j) => { j.buffers[0].uri = 'http://example.com/a.bin'; }), /other files/], [change(model, (j) => { j.materials[0].name = 'nude_body'; }), /not used here/]]) { const r = await post('/api/character3d', body(bad)); assert.equal(r.code, 400); assert.match(r.error, why); }
  assert.equal((await post('/api/character3d', Buffer.from('x'))).code, 400); assert.equal((await post('/api/character3d', body(change(model, () => {})))).code, 200);
});
test('the page can load the 3D library from this computer, and nothing else from that folder', async () => {
  for (const u of ['/three/build/three.module.js', '/three/build/three.core.js', '/three/examples/jsm/loaders/FBXLoader.js', '/figure3d.js', '/bones.js', '/convert3d.js']) { const r = await get(u); assert.equal(r.code, 200, u); assert.match(r.type, /javascript/, u); }
  for (const u of ['/three/package.json', '/three/build/../package.json', '/three/examples/jsm/..%2f..%2f..%2fpackage.json', '/three/src/Three.js', '/render/figure3d.js']) assert.notEqual((await get(u)).code, 200, u);
});
