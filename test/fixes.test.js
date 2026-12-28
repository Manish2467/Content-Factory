import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
test.after(() => fs.rmSync(tmp, { recursive: true }));
const f = await import('../src/fixes.js');
const jobs = await import('../src/jobs.js');
const p = await import('../src/pipeline.js');
const { writeJSON, readJSON, run, duration } = await import('../src/util.js');
const { makePosts, breakdown, topicTags, wordsNow } = await import('../src/posttext.js');
const { captionFor, youtubeTitle, savePostText } = await import('../src/pack.js');
const { receiveClip } = await import('../src/own.js');

const word = (text, from, to) => ({ text, from, to });
const plan = () => ({
  fps: 30, frames: 600, captionStyle: 'normal', voiceFrom: 4, voice: 'v.mp3', warnings: [],
  shots: [{ from: 0, frames: 300, scene: 0, visual: { type: 'scene', name: 'nepal' } }, { from: 300, frames: 300, scene: 1, visual: { type: 'photo', src: 'a.jpg' } }],
  scenes: [{ n: 0, from: 0, frames: 300 }, { n: 1, from: 300, frames: 300 }],
  captions: [{ from: 30, to: 90, words: [word('एक', 30, 60), word('दुई', 60, 90)] }, { from: 300, to: 390, words: [word('तीन', 300, 345), word('चार', 345, 390)] }],
  sfx: [{ name: 'whoosh', at: 295, src: 'w.wav', volume: 0.1 }, { name: 'chime', at: 500, src: 'c.wav', volume: 0.2 }],
});
const covered = (t) => { let at = 0; for (const s of t.shots) { assert.equal(s.from, at); assert.ok(s.frames > 0); at += s.frames; } assert.equal(at, t.frames); };

test('times are read the way people write them', () => {
  assert.equal(f.seconds('1:05.5'), 65.5); assert.equal(f.seconds('12'), 12); assert.equal(f.seconds('०:१२'), 12); assert.equal(f.seconds(7.25), 7.25);
  for (const bad of ['', 'abc', '1:75', '-3', '1:2:3']) assert.throws(() => f.seconds(bad), /not a time/);
});
test('a new picture covers only its part, and the old one goes on after it', () => {
  const t = plan(), words = structuredClone(t.captions); f.setPicture(t, 100, 200, { type: 'scene', name: 'dream' });
  covered(t); assert.deepEqual(t.shots.map((s) => s.visual.name ?? s.visual.src), ['nepal', 'dream', 'nepal', 'a.jpg']);
  assert.equal(t.shots[2].visual.offset, 200); assert.equal(t.frames, 600); assert.deepEqual(t.captions, words);
  const u = plan(); f.setPicture(u, 0, 600, { type: 'photo', src: 'b.jpg' }); covered(u); assert.ok(u.shots.every((s) => s.visual.src === 'b.jpg'));
});
test('corrected captions keep the time of each word', () => {
  const t = plan(), old = t.captions[0].words; f.setWords(t, 20, 100, f.retime(old, 'एक तीन', 20, 100));
  assert.deepEqual(t.captions[0].words, [word('एक', 30, 60), word('तीन', 60, 90)]); assert.equal(t.captions.length, 2);
  const more = f.retime(old, 'एक दुई तीन', 20, 100); assert.equal(more[0].from, 30); assert.equal(more.at(-1).to, 90); assert.ok(more.every((w, i) => !i || w.from >= more[i - 1].from));
  f.setWords(t, 20, 100, []); assert.equal(t.captions.length, 1);
  const u = plan(); u.captions = [{ from: 0, to: 90, words: [word('क', 0, 30), word('ख', 30, 60), word('ग', 60, 90)] }]; f.setWords(u, 30, 60, [word('नयाँ', 30, 60)]);
  assert.deepEqual(u.captions.map((c) => c.words.map((w) => w.text).join(' ')), ['क', 'नयाँ', 'ग']);
});
test('a removed part takes its words and pictures, and the rest moves up', () => {
  const t = plan(); f.resize(t, 60, 330, 0);
  assert.equal(t.frames, 330); covered(t); assert.deepEqual(t.captions.flatMap((c) => c.words.map((w) => w.text)), ['एक', 'चार']);
  assert.equal(t.captions[1].words[0].from, 75); assert.deepEqual(t.sfx.map((s) => [s.name, s.at]), [['chime', 230]]);
  const u = plan(); f.resize(u, 60, 90, 60); assert.equal(u.frames, 630); covered(u); assert.equal(u.captions.at(-1).words[0].from, 330);
});
test('the sound is cut and joined at the right place', async () => {
  const dir = path.join(tmp, 's'), a = path.join(dir, 'a.wav'), b = path.join(dir, 'b.wav'), out = path.join(dir, 'o.wav'); fs.mkdirSync(dir);
  await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=300:d=6', a]); await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=900:d=2', b]);
  await f.splice(a, out, 1, 3); assert.ok(Math.abs(await duration(out) - 4) < 0.02);
  await f.splice(a, out, 1, 3, { file: b, seconds: 2.5 }); assert.ok(Math.abs(await duration(out) - 6.5) < 0.02);
  await f.splice(a, out, 0, 2); assert.ok(Math.abs(await duration(out) - 4) < 0.02);
  const { audio, seconds } = await receiveClip(b); assert.match(audio, /^[a-f0-9]{24}$/); assert.ok(seconds > 1.8);
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc', '-t', '2', b]); await assert.rejects(receiveClip(b), /half a second/);
});

const ready = (status = 'final_review') => {
  const j = jobs.createJob({ question: 'परीक्षण भिडियो बनाउने', own: true }); jobs.updateJob(j.id, { status });
  writeJSON(jobs.jobFile(j.id, 'timeline.json'), plan()); writeJSON(jobs.jobFile(j.id, 'voice.json'), { key: 'k' }); return j.id;
};
test('fixes are checked before anything starts, and put in a safe order', () => {
  const id = ready(), read = (...x) => f.readFixes(id, x, 'k');
  assert.throws(() => read(), /at least one/); assert.throws(() => read({ from: '0:05', to: '0:02', kind: 'cut' }), /later/);
  assert.throws(() => read({ from: '0:30', to: '0:32', kind: 'cut' }), /ends at 0:20/); assert.throws(() => read({ from: 0, to: 19, kind: 'cut' }), /nothing/);
  assert.throws(() => read({ from: 1, to: 2, kind: 'picture', visual: { type: 'scene', name: 'constructor' } }), /what to show/);
  assert.throws(() => read({ from: 1, to: 2, kind: 'picture', visual: { type: 'own', image: '../../x' } }), /what to show/);
  assert.throws(() => read({ from: 1, to: 2, kind: 'voice', text: 'नमस्ते', audio: '../../etc/passwd' }), /Upload/);
  assert.throws(() => read({ from: 1, to: 4, kind: 'cut' }, { from: 3, to: 5, kind: 'cut' }), /overlap/);
  const r = read({ from: 1, to: 2, kind: 'cut' }, { from: 10, to: 11, kind: 'cut' }, { from: 5, to: 6, kind: 'caption', text: 'नयाँ' });
  assert.deepEqual(r.map((x) => [x.kind, x.from]), [['caption', 5], ['cut', 10], ['cut', 1]]); assert.equal(r[2].was, 'एक');
});
test('a fix can be made after posting, and undone', () => {
  const id = ready('posted'), job = () => jobs.getJob(id); assert.ok(p.actionsFor(job()).includes('fix')); assert.ok(!p.actionsFor(job()).includes('undo_fix'));
  f.saveFixes(id, f.readFixes(id, [{ from: 1, to: 2, kind: 'cut' }, { from: 5, to: 6, kind: 'caption', text: '' }], 'k')); f.saveFixes(id, f.readFixes(id, [{ from: 8, to: 9, kind: 'cut' }], 'k'));
  assert.ok(p.actionsFor(job()).includes('undo_fix')); f.undoFixes(id); assert.equal(f.listFixes(id).length, 2); f.undoFixes(id); assert.equal(f.listFixes(id).length, 0);
  assert.throws(() => f.undoFixes(id), /no fix/);
});
test('a fix made for other words is left out, and said so', async () => {
  const id = ready(); writeJSON(jobs.jobFile(id, 'fixes.json'), [{ batch: 'a', kind: 'cut', from: 1, to: 2, voice: 'old' }]);
  const t = await f.applyFixes(jobs.getJob(id), plan(), {}, 'k'); assert.equal(t.frames, 600); assert.match(t.warnings[0], /left out/);
});

const said = ['नेपालबाट जर्मनी Ausbildung गर्न कसरी जाने?', 'जर्मन भाषा सिक्नुहोस्। यो धेरै महत्त्वपूर्ण छ।', 'जर्मनी मा काम गर्नुहोस्।', 'धन्यवाद।'];
const script = { source: 'own', language: 'ne', title: said[0], question: said[0], scenes: said.map((narration) => ({ narration, on_screen: '' })), captions: Object.fromEntries(['youtube', 'tiktok', 'facebook', 'instagram'].map((x) => [x, said[0]])), hashtags: ['#TechNepali'], facts: [] };
const timed = { fps: 30, frames: 1500, scenes: [0, 360, 720, 1200].map((from, n) => ({ n, from, frames: 300 })) };
test('every platform gets its own text and hashtags', () => {
  const info = { timeline: timed, brand: '@Shop One' }, get = (x) => captionFor(x, script, {}, info);
  for (const x of ['youtube', 'tiktok', 'facebook', 'instagram']) assert.doesNotMatch(get(x), /\d:\d\d/); assert.match(get('youtube'), /#Shorts/); assert.match(get('tiktok'), /#fyp/); assert.match(get('facebook'), /#FacebookReels/);
  assert.doesNotMatch(get('facebook'), /#fyp|#Shorts/); assert.doesNotMatch(get('tiktok'), /#Shorts|TechNepali/); for (const x of ['youtube', 'tiktok', 'facebook']) assert.match(get(x), /#Ausbildung[\s\S]*#ShopOne|#ShopOne[\s\S]*#Ausbildung/);
  assert.ok(youtubeTitle(script, info).length <= 100); assert.doesNotMatch(captionFor('facebook', script, {}, { ...info, brand: '' }), /#Shop|@/);
  assert.equal(topicTags('I use Khalti for money', 'en')[0].tag, '#Khalti');
});
test('text follows the fixes, and never claims a removed part', () => {
  const fixes = [{ kind: 'caption', was: 'Ausbildung गर्न', text: 'पढ्न' }, { kind: 'cut', was: 'यो धेरै महत्त्वपूर्ण छ।' }];
  assert.equal(wordsNow(script, [{ kind: 'caption', was: 'Ausbildung गर्न', text: '' }])[0], wordsNow(script)[0]);
  assert.match(wordsNow(script, fixes)[0], /जर्मनी पढ्न कसरी/); assert.equal(wordsNow(script, fixes)[1], 'जर्मन भाषा सिक्नुहोस्।');
  assert.equal(breakdown(script, { ...timed, scenes: timed.scenes.filter((s) => s.n !== 1) }).length, 3);
});
test('your own text is kept, with the photo credit it needs', () => {
  const id = ready(), clip = { a: { id: 1, by: 'Asha', license: 'CC BY 4.0', page: 'x' } }; savePostText(id, 'tiktok', 'मेरो आफ्नै'); const saved = readJSON(jobs.jobFile(id, 'post.json'));
  assert.equal(captionFor('tiktok', script, {}, { saved }), 'मेरो आफ्नै'); assert.match(captionFor('tiktok', script, clip, { saved }), /^मेरो आफ्नै[\s\S]*Asha/);
  assert.throws(() => savePostText(id, '__proto__', 'x'), /Unknown/); assert.throws(() => savePostText(id, 'youtube_title', 'क'.repeat(101)), /limit/);
  savePostText(id, 'tiktok', ''); assert.deepEqual(readJSON(jobs.jobFile(id, 'post.json')), {});
});
