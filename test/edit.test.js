// Editing a finished video: the animation library, typed changes, captions and the cover.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-edit-'));
process.env.CF_NO_DOTENV = '1'; process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
test.after(() => fs.rmSync(tmp, { recursive: true }));
const { OBJECTS, catalogue, drawnScene, findScenes, isScene, sceneTitle } = await import('../src/library.js');
const { readWish } = await import('../src/wish.js');
const { tagsFor, writeCaptions } = await import('../src/caption.js');
const { countOf, coverArt, coverShot, hooksFor, markOf } = await import('../src/hook.js');
const { maybeApps } = await import('../src/apps.js');

const GERMANY = ['Germany मा Ausbildung Apply गर्न School Certificate मात्रै पर्याप्त हुन्छ भन्ने सोच्नुभएको छ? तर एउटा महत्त्वपूर्ण कुरा छ।', 'पहिलो, तपाईंको Academic Qualification कुन Ausbildung का लागि उपयुक्त छ भन्ने कुरा।', 'दोस्रो, German Language राम्रोसँग सिक्नुहोस्।', 'तेस्रो, School Certificates र Transcripts तयार गर्नुपर्ने हुन सक्छ।', 'सही जानकारीले तपाईंको तयारीलाई अझ प्रभावकारी बनाउँछ।', 'थप जानकारीका लागि Bhasika लाई फलो गर्नुहोस्।'];
const HEATER = ['जाडोमा न्यानो हुन हिटर बाल्दै हुनुहुन्छ? तर सावधान! गलत तरिकाले प्रयोग गर्दा ज्यानकै लागि खतरा बन्न सक्छ!', 'सुत्नुअघि हिटर अनिवार्य रूपमा बन्द गर्नुहोस्।'];

test('there are thousands of animations, each with a name that can be typed', () => {
  const all = catalogue(); assert.ok(all.total > 9000); assert.ok(Object.keys(OBJECTS).length > 1000);
  for (const [name, title] of all.scenes) { assert.ok(isScene(name), name); assert.ok(title && title !== name, name); }
  const nurse = findScenes('nurse in a hospital')[0]; assert.match(sceneTitle(nurse.name ?? nurse), /Nurse/);
  const person = findScenes('nurse talking in a hospital').map((x) => x.name ?? x).find((x) => x.startsWith('do.')); assert.ok(person); assert.ok(drawnScene('it.apple', 1).art); for (const bad of ['do.nurse.fly.hospital', 'it.nothing-like-this', '__proto__', '']) assert.equal(isScene(bad), false, bad);
});
const ctx = { style: 'animation', seconds: 60, said: () => 'जर्मनी जाने सपना', shotAt: (x) => [x, x + 3] };
test('typed changes become separate changes with their own times', () => {
  const list = readWish('0:05 to 0:08 show a nurse in a hospital\n0:12-0:14 remove this', null, ctx);
  assert.deepEqual(list.map((x) => [x.from, x.to, x.kind]), [[5, 8, 'picture'], [12, 14, 'cut']]); assert.ok(isScene(list[0].visual.name));
  assert.equal(readWish('यो भाग हटाउनुहोस्', [3, 5], ctx)[0].kind, 'cut');
  assert.ok(readWish('blah', [3, 5], ctx)[0].problem);
});
test('captions say what the video covers, end with a call, and never have times', () => {
  const c = writeCaptions({ texts: GERMANY, title: 'x', lang: 'ne', handle: '@Bhasika' });
  for (const [name, text] of Object.entries(c)) { assert.doesNotMatch(text, /\d:\d\d/, name); assert.match(text, /^Germany मा Ausbildung[^\n]*\? 🇩🇪/, name); assert.match(text, /German Language/, name); assert.match(text, /@Bhasika/, name); assert.ok(text.length > 250, name); }
  const tags = tagsFor('tiktok', { text: GERMANY.join(' '), hook: GERMANY[0], lang: 'ne', brand: ['#Bhasika'] }).split(' ');
  for (const t of ['#Ausbildung', '#Germany', '#GermanLanguage', '#Bhasika', '#fyp', '#foryou']) assert.ok(tags.includes(t), t);
  assert.equal(new Set(tags.map((t) => t.toLowerCase())).size, tags.length); assert.ok(!tags.includes('#TechNepali'));
  assert.match(writeCaptions({ texts: ['Do you sleep badly?', 'Always keep your phone out of the bedroom at night.'], title: 'x', lang: 'en' }).tiktok, /Do you sleep badly\?[\s\S]*phone out of the bedroom/);
});
test('the cover hook is short, whole, and warns only when the video does', () => {
  const g = hooksFor({ texts: GERMANY, title: GERMANY[0].slice(0, 90), lang: 'ne' }), k = hooksFor({ texts: HEATER, title: HEATER[0].slice(0, 90), lang: 'ne' });
  assert.equal(g[0].title, 'School Certificate मात्रै पर्याप्त?'); assert.doesNotMatch(g[0].subtitle, /खतरा|सावधान/);
  assert.equal(k[0].title, 'हिटर बाल्दै हुनुहुन्छ?'); assert.equal(k[0].subtitle, 'ज्यानकै लागि खतरा!');
  for (const x of [...g, ...k]) { assert.ok(x.title.length <= 40 && x.subtitle.length <= 50); assert.ok(x.title.includes(markOf(x.title))); }
  assert.deepEqual(hooksFor({ texts: [''], title: '' }), []);
  assert.equal(countOf(GERMANY.join(' ')), 3); assert.equal(countOf('पहिलो, क। दोस्रो, ख। तेस्रो, ग। साथै, घ।'), 0);
});
test('the cover picture is one of the video, and the owner can choose it', () => {
  const v = (visual, title = '') => ({ visual, title }), shots = [v({ type: 'app', name: 'Isolated system' }), v({ type: 'icons' }), v({ type: 'photo', src: 'a.jpg' }), v({ type: 'scene', name: 'fire' }, 'हिटर')];
  assert.equal(coverShot(shots, 'हिटर बाल्दै?').name, 'fire'); assert.equal(coverShot(shots, 'x').src, 'a.jpg'); assert.equal(coverShot(shots, 'x', 0).type, 'app');
  assert.equal(coverShot(shots, 'x', 1).src, 'a.jpg'); assert.equal(coverShot([], 'x'), undefined);
  const plan = { fps: 30, cover: { title: 'x' }, shots: shots.map((s, i) => ({ ...s, from: i * 60 })) };
  assert.equal(coverArt(plan, 7).cover.scene.name, 'fire'); assert.equal(coverArt(plan, 4.5).cover.back, 'a.jpg'); assert.equal(plan.cover.scene, null);
  assert.deepEqual(maybeApps('यो एउटा System हो, जहाँ Practical Training हुन्छ।'), []);
});
