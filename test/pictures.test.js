// The owner's own pictures: sorted offline and used before the web.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../src/util.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-pictures-')), dir = path.join(tmp, 'mine');
process.env.CF_NO_DOTENV = '1'; process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state'); process.env.CF_PICTURES_DIR = dir;
globalThis.fetch = async () => { throw new Error('no internet'); };
const m = await import('../src/pictures.js'), { direct } = await import('../src/director.js'), { fetchClips } = await import('../src/broll.js');
const { createJob } = await import('../src/jobs.js'), { CONCEPTS } = await import('../src/lexicon.js');
let n = 0;
const paint = async (name, size = '400x700') => { const f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=0x${(0x204060 + 0x050709 * ++n).toString(16)}:s=${size}`, '-frames:v', '1', '-update', '1', f]); return f; };
const pic = (x) => ({ id: 'a'.repeat(16), words: [], tags: [], text: '', off: false, ...x });
const query = (en) => CONCEPTS.find((c) => c.en === en).query;

test('names, then writing, then what is seen decide what a picture is for', () => {
  assert.deepEqual(m.wordsOf('IMG_2041 Everest-Momo (copy)'), ['Everest', 'Momo']); assert.deepEqual(m.wordsOf('WhatsApp Image 2026-12-23 at 4.52 PM'), []);
  const seen = pic({ tags: [['baby', 0.6]] }), named = pic({ words: ['शिशु'] }), other = pic({ words: ['doctor'], tags: [['baby', 0.9]] });
  assert.ok(m.suits(named, query('Baby')) > m.suits(seen, query('Baby'))); assert.ok(m.suits(seen, query('Baby')) > 0);
  assert.equal(m.suits(other, query('Baby')), 0); assert.equal(m.suits(seen, query('Hospital')), 0);
  for (const [en, ne] of [['momo', 'मोमो'], ['aama', 'आमालाई'], ['chatpate', 'चटपटे'], ['khana', 'खाना'], ['gundruk', 'गुन्द्रुक'], ['mandir', 'मन्दिरमा']]) assert.ok(m.namedAfter([pic({ words: [en] })])(ne), en);
  assert.ok(!m.namedAfter([pic({ words: ['man'] })])('मन') && !m.namedAfter([pic({ words: ['momo'] })])('मम्मी')); assert.ok(m.suits(pic({ words: ['इसेवा'] }), 'eSewa') > 0 && m.suits(pic({ words: ['esewa'] }), 'eSewa') > 0);
  assert.ok(m.suits(pic({ text: 'Welcome to eSewa' }), 'eSewa') > 0); assert.equal(m.suits(pic({ words: ['eSewa'], off: true }), 'eSewa'), 0);
  assert.equal(m.suits(pic({ tags: [['people', 0.99], ['clothing', 0.9]] }), query('Clothes')), 0);
});
test('a folder is sorted once, keeps the files as they are, and skips what must not be used', async () => {
  const a = await paint('momo.png'); await paint('आमा/x.jpg', '900x500'); await paint('nude_01.jpg'); fs.writeFileSync(path.join(dir, 'bad.jpg'), 'not a picture'); fs.writeFileSync(path.join(dir, 'note.txt'), 'x');
  const before = fs.readFileSync(a); await m.sortPictures();
  const list = m.listPictures(), by = (f) => list.find((p) => p.file.endsWith(f));
  assert.equal(list.length, 4); assert.equal(by('x.jpg').group, 'Mother'); assert.ok(by('nude_01.jpg').off && by('nude_01.jpg').never); assert.ok(by('bad.jpg').error); assert.equal(by('momo.png').off, false);
  assert.ok(fs.readFileSync(a).equals(before)); m.editPicture(by('nude_01.jpg').id, { off: false }); assert.ok(m.listPictures().find((p) => p.file === 'nude_01.jpg').off);
  assert.throws(() => m.pictureFile('../../etc/passwd')); assert.throws(() => m.editPicture('zz', {}));
});
test('a word with a picture shows it, with no internet, and a swap moves on', async () => {
  const text = ['आज हामी मोमो खान्छौं र रमाउँछौं।', 'आमाले धेरै माया गर्नुहुन्छ।'];
  const s = await direct({ source: 'own', scenes: text.map((narration) => ({ narration, on_screen: 'x', visual: { type: 'icons', names: ['bulb'] } })) }, { find: async () => new Map(), real: async () => false });
  const job = createJob({ question: 'Script: momo', own: true }), clips = await fetchClips(job, s, [4, 4]), files = Object.values(clips).filter((c) => c.mine).map((c) => c.title);
  assert.ok(files.includes('momo.png') && files.includes('x.jpg'), JSON.stringify(clips));
  const [key, c] = Object.entries(clips).find(([, x]) => x.title === 'momo.png'); assert.ok(fs.existsSync(path.join(process.env.CF_OUTPUT_DIR, job.id, c.file)));
  await paint('momo 2.png'); const next = await fetchClips(job, s, [4, 4], { only: key }); assert.equal(next[key].title, 'momo 2.png');
  assert.ok((await fetchClips(job, s, [4, 4], { fresh: true }))[key].mine);
});
test('drawn styles stay drawn, and removed files are forgotten', async () => {
  const s = await direct({ source: 'own', scenes: [{ narration: 'मोमो मिठो छ।', on_screen: 'x', visual: { type: 'icons', names: ['bulb'] } }] }, { find: async () => new Map(), real: async () => false, style: '3d' });
  assert.equal(s.scenes[0].visual.type, 'scene'); fs.rmSync(path.join(dir, 'momo.png')); await m.sortPictures(); assert.ok(!m.listPictures().some((p) => p.file === 'momo.png'));
});
test('uploads keep their name, never replace a file, and cannot leave the folder', async () => {
  const a = await paint('../a.png'), b = await paint('../b.png');
  assert.equal(m.receivePicture(a, '../../चिया.png').file, 'चिया.png'); assert.equal(m.receivePicture(b, 'चिया.png').file, 'चिया 2.png'); assert.ok(m.receivePicture(a, 'चिया.png').again);
  assert.ok(fs.existsSync(path.join(dir, 'चिया 2.png'))); assert.throws(() => m.receivePicture(a, 'x.html'), /Use pictures/);
});
