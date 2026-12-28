// The 3D cartoon style: a place for every scene, the same words and timing as the flat style, and nothing from the web.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-three-'));
process.env.CF_NO_DOTENV = '1'; process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
const { DRAWINGS } = await import('../render/drawings.js');
const { SCENES } = await import('../render/scene-names.js');
const { STYLES, isDrawn, restyle, styleOf } = await import('../src/animations.js');
const dir = new URL('../render/three/', import.meta.url), read = (f) => fs.readFileSync(new URL(f, dir), 'utf8');

test('every scene name has its own 3D place, and no place is left over', () => {
  const made = [...read('places.js').matchAll(/^(?:out|room|abroad|phoneBeside)\('(\w+)'/gm)].map((m) => m[1]);
  assert.match(read('places.js'), /of Object\.entries\(DRAWINGS\)/); // everyday things share one place each
  assert.deepEqual([...made, ...Object.keys(DRAWINGS)].sort(), Object.keys(SCENES).sort());
});
test('the 3D code loads nothing: no addresses, no fetching, no picture or model files', () => {
  for (const f of ['places.js', 'things.js', 'world.js', 'Three.jsx', ...fs.readdirSync(new URL('engine/', dir)).filter((x) => x.endsWith('.ts')).map((x) => `engine/${x}`)]) {
    const code = read(f).replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    assert.doesNotMatch(code, /https?:|fetch\(|XMLHttpRequest|(?:Texture|GLTF|File)Loader|new Image\(|staticFile|\.(?:png|jpe?g|glb|gltf|hdr)['"]/, f);
  }
});
test('the engine keeps its licence', () => assert.match(read('engine/LICENSE'), /MIT License[\s\S]*Copyright/));
test('3D uses exactly the scenes of the full animation, so changing between them keeps everything', () => {
  assert.equal(STYLES['3d'], '3D cartoon'); assert.equal(styleOf('3d'), '3d'); assert.ok(isDrawn('3d') && isDrawn('animation') && !isDrawn('mix') && !isDrawn('photos'));
  const s = { scenes: [{ narration: 'बच्चालाई ज्वरो आयो।', visual: { type: 'photo', query: 'sick child' } }, { narration: 'अस्पताल जानुहोस्।', visual: { type: 'icons', names: ['bulb'] } }] };
  const flat = restyle(s, 'animation'), three = restyle(s, '3d');
  assert.deepEqual(three, flat); assert.ok(three.scenes.every((x) => x.visual.type === 'scene' && SCENES[x.visual.name])); assert.deepEqual(restyle(flat, '3d'), flat);
});
test('previews made before 3D stay valid, and a 3D one is never mistaken for a flat one', async () => {
  const { previewKey } = await import('../src/preview.js'), script = { scenes: [] };
  assert.equal(previewKey({ style: 'animation' }, script), previewKey({}, script)); assert.notEqual(previewKey({ style: '3d' }, script), previewKey({ style: 'animation' }, script));
});
