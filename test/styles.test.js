// The styles of a whole video: every one is complete, every line is drawn in it, and changing between them keeps the words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-styles-'));
process.env.CF_NO_DOTENV = '1'; process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state'); process.env.CF_PICTURES_DIR = path.join(tmp, 'pictures');
const { STYLES, STYLE_GROUPS, TURNS, isDrawn, isThree, skinOf, styleOf } = await import('../src/styles.js');
const { createJob, jobFile } = await import('../src/jobs.js'), { makeOwnScript } = await import('../src/own.js'), { readJSON } = await import('../src/util.js'), { restyle } = await import('../src/animations.js'), { makeVoice } = await import('../src/tts.js'), { buildTimeline } = await import('../src/timeline.js'), { previewKey } = await import('../src/preview.js');
const { CAPTION_LOOKS, KEEPS_WORDS, captionLook, readLook } = await import('../src/captionlooks.js');
const { SOUNDS, mixOf } = await import('../src/formats.js');
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), looks = Object.keys(STYLES).filter(skinOf);

test('every style is in one group, and older videos keep theirs', () => {
  assert.deepEqual(STYLE_GROUPS.flatMap((g) => g.styles).sort(), Object.keys(STYLES).sort());
  assert.equal(looks.length, 19); assert.equal(styleOf('nothing'), 'photos'); assert.equal(styleOf(undefined), 'photos'); assert.equal(styleOf('toString'), 'photos');
  assert.ok(!isDrawn(undefined) && !isDrawn('photos') && !isDrawn('mix') && looks.every(isDrawn)); assert.equal(skinOf('3d'), null); assert.equal(skinOf('animation'), null);
  assert.ok(TURNS.every((s) => STYLES[s]));
});
test('every look exists where it is drawn, has its own colours and a sample to watch', () => {
  const three = read('render/three/skins.js'), flat = read('render/skins2d.jsx'), theme = read('render/theme.js');
  for (const s of looks.filter((x) => x !== 'combine')) {
    assert.match(isThree(s) ? three : flat, new RegExp(`^  ${s}: \\{`, 'm'), s); assert.match(theme, new RegExp(`\\b${s}: \\{ bg:`), s);
  }
  for (const s of Object.keys(STYLES).filter(isDrawn)) for (const end of ['mp4', 'jpg']) assert.ok(fs.statSync(new URL(`../dashboard/styles/${s}.${end}`, import.meta.url)).size > 3000, `${s}.${end}`);
});
test('the whole script is drawn in the chosen look, with the same scenes in every look', async () => {
  const text = 'डाक्टर भन्छन्, हरेक दिन हिँड्नुहोस्।\n\nखानामा स्याउ थप्नुहोस्।\n\nराति समयमै सुत्नुहोस्।', names = new Set();
  const first = createJob({ question: 'Style test', own: true, language: 'ne', style: 'animation' }); fs.writeFileSync(jobFile(first.id, 'own.txt'), text); await makeOwnScript(first);
  const written = readJSON(jobFile(first.id, 'script.json')), voice = await makeVoice(first, written, { mode: 'silent' });
  for (const style of ['animation', '3d', ...looks]) {
    const t = buildTimeline({ ...first, style }, restyle(written, style), voice);
    assert.equal(t.skin, skinOf(style) ?? undefined, style); assert.equal(Boolean(t.three), isThree(style), style);
    assert.ok(t.shots.length >= 3 && t.shots.every((s) => s.visual.type === 'scene'), style); names.add(t.shots.map((s) => s.visual.name).join());
  }
  assert.equal(names.size, 1);
});
test('every look tells the story in its own way, with its own sounds', () => {
  const index = read('render/formats/index.jsx'), list = /FORMATS = \{([^}]*)\}/.exec(index)[1], single = looks.filter((x) => x !== 'combine');
  for (const s of single) { assert.match(list, new RegExp(`\\b${s}: `), s); assert.ok(SOUNDS[s], s); }
  assert.equal(new Set(single.map((s) => JSON.stringify(SOUNDS[s]))).size, single.length);
  for (const f of ['common', 'three', 'drawn', 'craft', 'index']) assert.doesNotMatch(read(`render/formats/${f}.jsx`).replaceAll('http://www.w3.org/', ''), /https?:|fetch\(/, f);
});
test('the mix uses many styles, changes only between lines and never too fast', () => {
  const names = ['heart', 'food', 'phone', 'sleep', 'crowd', 'market', 'family', 'doctor', 'idea', 'nepal'], lines = names.map((name, i) => ({ n: i, from: i * 100, frames: 100, visual: { type: 'scene', name } }));
  const mix = mixOf(lines, 30), used = lines.map((l) => mix[l.n]);
  assert.ok(used.every((s) => looks.includes(s) && s !== 'combine')); assert.ok(new Set(used).size >= 6, used.join()); assert.deepEqual(mixOf(lines, 30), mix);
  const quick = mixOf(lines.map((l, i) => ({ ...l, from: i * 30, frames: 30 })), 30), turns = lines.filter((l, i) => i && quick[l.n] !== quick[lines[i - 1].n]).length;
  assert.ok(turns <= 3, `${turns} changes in 10 s`);
});
test('a preview in one style is never shown for another', () => {
  const keys = Object.keys(STYLES).filter(isDrawn).map((style) => previewKey({ style }, { scenes: [] })); assert.equal(new Set(keys).size, keys.length);
});
test('the new looks load nothing from the web', () => {
  for (const f of ['render/skins2d.jsx', 'render/three/skins.js', 'render/three/figures.js', 'render/three/solids.js']) assert.doesNotMatch(read(f).replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '').replaceAll('http://www.w3.org/', ''), /https?:|fetch\(|(?:Texture|GLTF|File)Loader|new Image\(|staticFile/, f);
});
test('every sound of a style and every paper room is on this computer', () => {
  for (const [s, set] of Object.entries(SOUNDS)) for (const [name] of Object.values(set)) assert.ok(fs.existsSync(new URL(`../brand/sfx/${name}.wav`, import.meta.url)), `${s}: ${name}`);
  const files = [...read('render/formats/rooms.js').matchAll(/assets\/paper\/([a-z-]+\.jpg)/g)].map((m) => m[1]); assert.equal(new Set(files).size, 24);
  for (const f of files) assert.ok(fs.statSync(new URL(`../render/assets/paper/${f}`, import.meta.url)).size > 10000, f);
});
test('the look of the words is checked, drawn and shown on the page, and reaches the video', async () => {
  const drawn = read('render/captions.jsx'), ids = Object.keys(CAPTION_LOOKS).filter((x) => x !== 'own');
  for (const id of ids) { assert.match(drawn, new RegExp(`\\b${id}\\b`), id); assert.ok(fs.statSync(new URL(`../dashboard/captions/${id}.jpg`, import.meta.url)).size > 1000, id); assert.equal(captionLook(id), id); assert.equal(readLook(id), id); }
  for (const x of [undefined, null, '', 'own']) assert.equal(readLook(x), undefined); for (const x of ['nope', 'toString', '__proto__', 7]) { assert.equal(captionLook(x), null); assert.throws(() => readLook(x), /words look/); }
  assert.ok(KEEPS_WORDS.every((s) => STYLES[s]));
  const job = createJob({ question: 'Words test', own: true, language: 'ne', style: 'chalk' }); fs.writeFileSync(jobFile(job.id, 'own.txt'), 'खानामा स्याउ थप्नुहोस्।\n\nराति समयमै सुत्नुहोस्।'); await makeOwnScript(job);
  const script = readJSON(jobFile(job.id, 'script.json')), voice = await makeVoice(job, script, { mode: 'silent' });
  assert.equal(buildTimeline({ ...job, captionLook: 'punch' }, script, voice).captionLook, 'punch'); for (const x of [undefined, 'nope']) assert.ok(!buildTimeline({ ...job, captionLook: x }, script, voice).captionLook);
});
