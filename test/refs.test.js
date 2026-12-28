import test from 'node:test';
import assert from 'node:assert/strict';
import { isHealth, readRefs, refsLine, refsText } from '../src/refs.js';
import { captionFor, sourcesMarkdown } from '../src/pack.js';
import { previewKey } from '../src/preview.js';
import { readJSON } from '../src/util.js';
import { at } from '../src/config.js';
const script = { ...readJSON(at('samples/demo-script.json')), language: 'ne', facts: [] };

test('sources are read as a name, a link, or both', () => {
  assert.deepEqual(readRefs('WHO: Pneumonia in children https://www.who.int/x).\n\nhttps://www.unicef.org/nepal/a\nhttps://example.org/b\nडा. राम, कान्ति अस्पताल'), [{ name: 'WHO: Pneumonia in children', url: 'https://www.who.int/x' }, { name: 'UNICEF', url: 'https://www.unicef.org/nepal/a' }, { name: 'example.org', url: 'https://example.org/b' }, { name: 'डा. राम, कान्ति अस्पताल', url: '' }]);
  assert.deepEqual(readRefs(undefined), []); assert.deepEqual(readRefs('WHO\nWHO'), [{ name: 'WHO', url: '' }]);
  assert.throws(() => readRefs('a\nb\nc\nd\ne'), /up to 4/); assert.throws(() => readRefs('x'.repeat(121)), /120/); assert.equal(readRefs('<b>WHO</b> javascript:alert(1)')[0].url, '');
  const r = readRefs('WHO https://who.int/a'); assert.deepEqual(readRefs(refsText(r)), r);
});
test('a lookalike site is not called WHO', () => { assert.equal(readRefs('https://notwho.int/a')[0].name, 'notwho.int'); assert.equal(readRefs('https://who.int.evil.example/a')[0].name, 'who.int.evil.example'); });
test('the line on the video is short', () => {
  assert.equal(refsLine(readRefs('WHO: Pneumonia https://who.int/a\nWHO: Cough\nUNICEF Nepal'), 'ne'), 'स्रोत: WHO, UNICEF Nepal'); assert.equal(refsLine([], 'ne'), '');
  assert.ok(refsLine(readRefs(['a', 'b', 'c', 'd'].map((x) => x.repeat(60)).join('\n')), 'en').length < 70);
});
test('health videos are noticed, others are not', () => {
  assert.ok(isHealth('बच्चालाई ज्वरो आयो भने डाक्टरलाई देखाउनुहोस्')); assert.ok(isHealth('Fever and cough can be signs'));
  assert.ok(!isHealth('जर्मनी जाने सोचमा हुनुहुन्छ भने भाषा सिक्नुहोस्')); assert.ok(!isHealth('eSewa को लिंकमा क्लिक नगर्नुहोस्')); assert.ok(!isHealth(undefined)); assert.ok(!isHealth('यो विरोग शब्द हो'));
});
test('links go under every post, also when the owner wrote the text', () => {
  const refs = readRefs('WHO: Pneumonia https://who.int/a');
  for (const p of ['youtube', 'tiktok', 'facebook', 'instagram']) { assert.match(captionFor(p, script, {}, { refs }), /स्रोत:\nWHO: Pneumonia https:\/\/who\.int\/a/); assert.doesNotMatch(captionFor(p, script, {}, {}), /स्रोत/); }
  assert.match(captionFor('tiktok', script, {}, { refs, saved: { tiktok: 'मेरो' } }), /^मेरो\n\nस्रोत/); assert.equal(captionFor('tiktok', script, {}, { refs, saved: { tiktok: 'x https://who.int/a' } }), 'x https://who.int/a');
  assert.ok(captionFor('tiktok', script, {}, { refs, saved: { tiktok: 'x'.repeat(2200) } }).length <= 2200);
  assert.match(sourcesMarkdown({ refs }, script, {}), /Named by you/);
});
test('changing the sources redraws the pictures, and older videos stay as they are', () => {
  assert.equal(previewKey({ brand: 'a' }, script), previewKey({ brand: 'a', refs: [] }, script)); assert.notEqual(previewKey({ brand: 'a' }, script), previewKey({ brand: 'a', refs: [{ name: 'WHO' }] }, script));
});
