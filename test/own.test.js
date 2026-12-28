import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
Object.assign(process.env, { CF_NO_DOTENV: '1', GEMINI_API_KEY: 'g', SCRIPT_PROVIDER: 'gemini', GEMINI_TIER: 'free' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
const real = globalThis.fetch;
test.after(() => { globalThis.fetch = real; fs.rmSync(tmp, { recursive: true }); });
const { readOwn, splitScenes } = await import('../src/own.js');
const p = await import('../src/pipeline.js');
const jobs = await import('../src/jobs.js');
const { readJSON } = await import('../src/util.js');
const squash = (s) => s.replace(/\s+/g, '');
const TEXT = 'Scene 1: भाषा किन हराउँछ?\n\nनेपालमा धेरै भाषा बोलिन्छन्.\nतर सबै सुरक्षित छैनन्।\n\nतपाईंको मातृभाषा कुन हो? Comment गर्नुहोस्।';

test('an empty line starts a scene and labels are not spoken', () => {
  const s = splitScenes(TEXT); assert.equal(s.length, 3); assert.equal(s[0], 'भाषा किन हराउँछ?'); assert.equal(s[1], 'नेपालमा धेरै भाषा बोलिन्छन्. तर सबै सुरक्षित छैनन्।');
});
test('any shape of text is split without losing a character', () => {
  const block = 'यो एउटा लामो वाक्य हो जसमा रु. 500 र 3.5 GB छ। अर्को वाक्य पनि छ? हो! '.repeat(12);
  const many = Array.from({ length: 25 }, (_, i) => `यो दृश्य हो भाग ${i} को लागि।`).join('\n\n');
  for (const t of [block, many, block + '\n\n' + many.slice(0, 300), 'no punctuation here at all just words']) {
    const s = splitScenes(t); assert.equal(squash(s.join('')), squash(t)); assert.ok(s.length <= 12 && s.every((x) => x.length <= 500 && !/रु\.$/.test(x)), JSON.stringify(s));
  }
  assert.throws(() => splitScenes('छोटो')); assert.throws(() => splitScenes('क '.repeat(2000)), /under 3000/);
});
test('own scripts need no AI, keep every word, and can be edited but not rewritten', async () => {
  globalThis.fetch = async () => { throw new Error('no network expected'); };
  const j = p.startOwn({ text: TEXT }); await p.idle();
  assert.equal(jobs.getJob(j.id).status, 'script_review', jobs.getJob(j.id).error);
  const s = readJSON(jobs.jobFile(j.id, 'script.json')); assert.deepEqual(s.scenes.map((x) => x.narration), splitScenes(TEXT));
  assert.throws(() => p.act(j.id, 'rewrite', { note: 'funnier' }), /by hand/);
  s.scenes[0].visual = { type: 'stock', query: 'old book' }; p.act(j.id, 'edit_script', { script: s });
  assert.equal(readJSON(jobs.jobFile(j.id, 'script.json')).scenes[1].narration, splitScenes(TEXT)[1]);
});
test('AI may choose visuals but cannot change the words; if it fails, the words choose them', async () => {
  const good = { scenes: [1, 2, 3].map((n) => ({ on_screen: `Point ${n}`, narration: 'CHANGED', visual: { type: 'stock', query: 'old books' } })), cover: { title: 'भाषा', subtitle: '' }, captions: { youtube: 'a', tiktok: 'b', facebook: 'c', instagram: 'd' }, hashtags: ['#Nepali'] };
  const reply = (o) => { globalThis.fetch = async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(o) }] } }] }); };
  reply(good); const a = p.startOwn({ text: TEXT, dress: true }); await p.idle();
  const s = readJSON(jobs.jobFile(a.id, 'script.json')); assert.equal(s.scenes[0].on_screen, 'Point 1'); assert.deepEqual(s.scenes.map((x) => x.narration), splitScenes(TEXT));
  reply({ scenes: [] }); const b = p.startOwn({ text: TEXT, dress: true }); await p.idle();
  assert.equal(readJSON(jobs.jobFile(b.id, 'script.json')).scenes[0].shots[0].visual.query.includes('language'), true); assert.match(readJSON(jobs.jobFile(b.id, 'review.json')).problems.join(), /could not choose/);
});
test('quotes and emoji stay in the words but not in titles or speech', async () => {
  const { voiceText } = await import('../src/tts.js'); const { sceneWords } = await import('../src/timeline.js');
  const j = p.startOwn({ text: '"Where the highest mountains touch the sky, lies Nepal. 🇳🇵\n\nSmall in size, extraordinary in soul ❤️"' }); await p.idle();
  const s = readJSON(jobs.jobFile(j.id, 'script.json')); assert.equal(s.language, 'en'); assert.match(s.title, /^Where/); assert.match(s.scenes[0].on_screen, /^Where the highest mountains$|^Where/);
  assert.match(s.scenes[0].narration, /^"Where.*🇳🇵$/u);
  const v = voiceText({ scenes: s.scenes }); assert.doesNotMatch(v.text, /\p{RI}|❤/u);
  const chars = [...Array(v.text.length)].map((_, i) => [i, i + 1]);
  for (const x of v.scenes) for (const w of sceneWords(x, chars)) { assert.ok(w.to >= w.from, w.text); assert.doesNotMatch(w.text, /\p{RI}|❤/u); }
});
test('an amount does not cut a title short', async () => {
  const j = p.startOwn({ text: 'तपाईंले रु. 500 हालेर PIN थिच्नुहोस्। अनि app ले काम गर्छ।' }); await p.idle();
  assert.match(readJSON(jobs.jobFile(j.id, 'script.json')).scenes[0].on_screen, /रु\. 500/);
});
test('marks for bold and headings are not words', () => { assert.equal(readOwn('# शीर्षक\n\n**चुनौती आउँछन्।** 5 * 3 हुन्छ').text, 'शीर्षक\n\nचुनौती आउँछन्। 5 * 3 हुन्छ'); });
test('each video can carry its own business name', async () => {
  const a = p.startOwn({ text: TEXT, brand: '  @Himal   Cafe ' }), b = p.startOwn({ text: TEXT }), c = p.startOwn({ text: TEXT, brand: '' }); await p.idle();
  assert.equal(jobs.getJob(a.id).brand, '@Himal Cafe'); assert.equal(jobs.getJob(b.id).brand, undefined); assert.equal(jobs.getJob(c.id).brand, '');
  p.act(a.id, 'brand', { brand: 'नयाँ पसल' }); assert.equal(jobs.getJob(a.id).brand, 'नयाँ पसल'); assert.equal(jobs.getJob(a.id).status, 'script_review');
  const before = jobs.listJobs().length; assert.throws(() => p.startOwn({ text: TEXT, brand: 'x'.repeat(41) }), /40 characters/); assert.equal(jobs.listJobs().length, before);
});
test('notes for the voice are not words', () => {
  assert.equal(readOwn('[Warm, curious tone]\n\nसपना देख्नुहोस्।\n\n[Short pause]\n\nतयारी [softly] गर्नुहोस्।').text, 'सपना देख्नुहोस्।\n\nतयारी गर्नुहोस्।');
});
