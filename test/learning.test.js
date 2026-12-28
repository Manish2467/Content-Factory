import test from 'node:test';
import assert from 'node:assert/strict';
import { isScene } from '../src/library.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
globalThis.fetch = async () => { throw new Error('offline'); };
test.after(() => fs.rmSync(tmp, { recursive: true }));
const { coach, hookOf } = await import('../src/coach.js');
const L = await import('../src/learn.js');
const { startBatch, MAX_BATCH } = await import('../src/batch.js');
const { direct, ideas, puzzled, explained } = await import('../src/director.js');
const { conceptFor, nepaliWords } = await import('../src/lexicon.js');
const { DRAWINGS } = await import('../render/drawings.js');
const { SCENES } = await import('../render/scene-names.js');
const { validateScript } = await import('../src/script.js');
const { saveProfile } = await import('../src/profiles.js');
const { WORDS } = await import('../src/words.js');
const own = (...n) => ({ source: 'own', language: 'ne', question: 'परीक्षण भिडियो', take: '', title: 'परीक्षण भिडियो', cover: { title: 'परीक्षण', subtitle: '' }, captions: { youtube: 'a', tiktok: 'a', facebook: 'a', instagram: 'a' }, hashtags: ['#a'], facts: [], scenes: n.map((narration) => ({ beat: 'own', narration, on_screen: 'शीर्षक', visual: { type: 'icons', names: ['bulb'] } })) });
const names = (s) => JSON.stringify(s.scenes);

test('script tips are suggestions and leave a good script alone', () => {
  const weak = coach('नमस्कार साथीहरू। आज म तपाईंलाई अदुवाको बारेमा बताउनेछु। अदुवा धेरै राम्रो हुन्छ।');
  assert.ok(weak.tips.length); assert.ok(weak.tips.every((t) => t.id && t.title && t.why)); assert.ok(weak.tips.some((t) => ['greeting', 'announce'].includes(t.id)));
  assert.ok(weak.tips.some((t) => t.id === 'no-ask'));
  assert.ok(coach('Hello guys. '.repeat(60)).tips.length <= 6);
  assert.equal(hookOf('के तपाईंको दाँत दुख्छ?'), 'question');
  assert.doesNotThrow(() => coach(''));
});
test('ginger and other everyday Nepali words are understood', () => {
  for (const [w, en] of [['अदुवा', 'Ginger'], ['अदुवाको', 'Ginger'], ['लसुन', 'Garlic'], ['कुकुर', 'Dog'], ['adhuwa', 'Ginger']]) {
    const got = conceptFor(w)?.en ?? ideas(w, 'ne')[0]?.concept?.en ?? JSON.stringify(ideas(w, 'ne')[0] ?? null);
    assert.match(got.toLowerCase(), new RegExp(en.toLowerCase()), `${w} gave ${got}`);
  }
  assert.ok(nepaliWords().length > 500 || nepaliWords().size > 500);
});
test('every word row is complete and every drawing named in it exists', () => {
  for (const row of WORDS.trim().split('\n').filter(Boolean)) {
    const [w, ne, en, weight, search, drawing] = row.split('|');
    assert.ok(w && ne && en && Number(weight) && search, row); if (drawing) assert.ok(isScene(drawing), `${row}: no drawing`);
  }
  for (const [name, d] of Object.entries(DRAWINGS)) { assert.ok(d.title && 'kobh'.includes(d.place) && d.art.length, name); assert.ok(SCENES[name], name); }
});
test('each part between commas gets its own picture', async () => {
  for (const style of ['animation', '3d', 'photos']) {
    const s = await direct(own('अदुवा मिसाएको चिया पिउनुहोस्, बदाम र ओखर खानुहोस्, अनि सुन्तला र स्याउ खानुहोस्।'), { style });
    assert.deepEqual(validateScript(s, { strictLength: false }), [], style);
    for (const w of [/ginger/i, /almond|walnut/i, /orange|apple/i]) assert.match(names(s), w, `${style} ${w}`);
  }
});
test('an unknown word is listed, and once explained it is pictured', async () => {
  const s = own('आज हामी क्याङ्गरु हेर्न जाँदैछौं, त्यसैले तयार हुनुहोस्।'), list = puzzled(s);
  assert.ok(list.includes('क्याङ्गरु'), list.join()); assert.ok(!list.includes('त्यसैले'));
  assert.deepEqual(puzzled(own('क्याङ्गरु अष्ट्रेलियामा पाइन्छ, यो धेरै छिटो उफ्रन्छ।')), ['क्याङ्गरु']); // also when the phrase has something else to show
  L.teach('main', 'क्याङ्गरु', 'kangaroo');
  const { means } = L.memory('main');
  assert.ok(explained('क्याङ्गरुलाई', means)); assert.ok(!puzzled(s, means).includes('क्याङ्गरु'));
  assert.match(names(await direct(s, { style: 'photos', means, find: async () => ({}), things: async () => ({}) })), /kangaroo/i);
  assert.deepEqual(L.memory('other').means, {});
  assert.throws(() => L.teach('main', 'दुई शब्द', 'two words')); assert.throws(() => L.teach('main', 'अदुवा', 'अदुवा'));
  const item = L.remembered('main').find((x) => x.kind === 'means'); assert.equal(item.text, 'क्याङ्गरु is kangaroo');
  L.forget('main', item.kind, item.key); assert.deepEqual(L.memory('main').means, {});
});
test('corrections stay with their own business and can be removed', () => {
  L.learnWords('shop', 'यो सरी हो', 'यो सारी हो');
  assert.equal(L.applyWords('shop', 'राम्रो सरी').text, 'राम्रो सारी'); assert.equal(L.applyWords('main', 'राम्रो सरी').text, 'राम्रो सरी');
  L.learnStyle('shop', '3d'); assert.equal(L.memory('shop').style, '3d'); assert.equal(L.memory('main').style, '');
  for (const x of L.remembered('shop')) L.forget('shop', x.kind, x.key);
  assert.deepEqual(L.remembered('shop'), []); assert.throws(() => L.forget('shop', '__proto__', 'x')); assert.throws(() => L.forget('shop', 'words', 'constructor'));
});
test('nothing is claimed from views until enough videos have them', () => {
  const r = L.results('main', []); assert.equal(r.need, L.NEED); assert.equal(r.counted, 0); assert.deepEqual(r.found, []);
  const v = L.varied('main', 6, []); assert.equal(v.length, 6); assert.ok(new Set(v).size > 1);
});
test('a batch with one mistake starts nothing', () => {
  const p = saveProfile({ name: 'Batch Shop' }), made = [], begin = (x) => { made.push(x); return { id: `j${made.length}` }; };
  const good = { title: 'A', text: 'अदुवा खानुहोस्। यो शरीरका लागि राम्रो हुन्छ।', profile: p.id, style: 'vary', refs: '' };
  assert.throws(() => startBatch({ items: [good] }, begin), /recording|voice/); assert.throws(() => startBatch({ items: [{ ...good, audio: '0'.repeat(24) }] }, begin));
  assert.throws(() => startBatch({ items: [{ ...good, profile: 'nope' }] }, begin), /business/); assert.throws(() => startBatch({ items: [{ ...good, audio: '../../etc/passwd' }] }, begin));
  assert.throws(() => startBatch({ items: [{ ...good, voice: 'x' }], captionLook: 'nope' }, begin), /words look/); assert.throws(() => startBatch({ items: [] }, begin)); assert.throws(() => startBatch({}, begin)); assert.throws(() => startBatch({ items: Array(MAX_BATCH + 1).fill(good) }, begin), /at most/);
  assert.equal(made.length, 0);
});
