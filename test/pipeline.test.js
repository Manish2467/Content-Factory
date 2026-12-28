import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
test.after(() => fs.rmSync(tmp, { recursive: true }));
const p = await import('../src/pipeline.js');
const jobs = await import('../src/jobs.js');
const { writeJSON } = await import('../src/util.js');
const { due, minutes } = await import('../src/schedule.js');
const { charTimes, voiceText, makeVoice } = await import('../src/tts.js');
const { pages, sceneWords, safeAsset, sceneSeconds } = await import('../src/timeline.js');
const { srt, captionFor } = await import('../src/pack.js');
const { judge } = await import('../src/qc.js');
const { scoreClip, bestFile } = await import('../src/broll.js');
const { parseJSON } = await import('../src/llm.js');
const demo = JSON.parse(fs.readFileSync(new URL('../samples/demo-script.json', import.meta.url)));

// Real state machine, fake heavy stages.
let renders = 0, qc = 'pass';
Object.assign(p.stages, {
  makeVoice: async () => ({ scenes: [{ start: 0 }], chars: [[0, 1]], duration: 1 }), fetchClips: async () => ({}),
  buildTimeline: () => ({ look: 0, musicFile: 'x' }), renderReel: async () => { renders++; }, renderCover: async () => {},
  qualityCheck: async () => ({ result: qc }), buildPack: () => {},
});

test('a reel goes from idea to ready, and stale taps do nothing', async () => {
  const j = p.start({ question: demo.question, demo: true }); await p.idle();
  assert.equal(jobs.getJob(j.id).status, 'script_review');
  p.act(j.id, 'approve_script');
  assert.throws(() => p.act(j.id, 'approve_script'), /no longer applies/);
  await p.idle(); assert.equal(renders, 1); assert.equal(jobs.getJob(j.id).status, 'final_review');
  p.act(j.id, 'approve_video'); assert.throws(() => p.act(j.id, 'revoice'));
  assert.throws(() => p.act(j.id, 'posted'), /Demo/); assert.throws(() => p.act(j.id, 'post_instagram'), /Demo/);
  assert.throws(() => p.act(j.id, 'constructor'), /Unknown/);
});
test('a failed quality check needs a deliberate override', async () => {
  qc = 'fail'; const j = p.start({ question: demo.question, demo: true }); await p.idle(); p.act(j.id, 'approve_script'); await p.idle(); qc = 'pass';
  assert.throws(() => p.act(j.id, 'approve_video'), /quality check failed/);
  assert.equal(p.act(j.id, 'approve_video', { force: true }).status, 'ready_to_post');
});
test('a crash mid-render becomes a failure that can be retried', async () => {
  const j = p.start({ question: demo.question, demo: true }); await p.idle();
  jobs.updateJob(j.id, { status: 'producing' });
  assert.equal(p.recover().length, 1); assert.equal(jobs.getJob(j.id).status, 'failed');
  p.act(j.id, 'retry'); await p.idle(); assert.equal(jobs.getJob(j.id).status, 'final_review');
});
test('an error in a stage is kept and shown', async () => {
  const keep = p.stages.renderReel; p.stages.renderReel = async () => { throw new Error('disk full'); };
  const j = p.start({ question: demo.question, demo: true }); await p.idle(); p.act(j.id, 'approve_script'); await p.idle(); p.stages.renderReel = keep;
  assert.equal(jobs.getJob(j.id).error, 'disk full'); assert.equal(p.busy(), false);
});
test('an unconfirmed Instagram post is never repeated by accident', async () => {
  const j = jobs.createJob({ question: 'Is this a real question?' });
  jobs.updateJob(j.id, { status: 'ready_to_post' });
  p.stages.postReel = async (id) => { jobs.updateJob(id, { posts: { instagram: { state: 'publishing' } } }); throw new Error('timed out'); };
  p.act(j.id, 'post_instagram'); await p.idle();
  assert.match(jobs.getJob(j.id).error, /did not confirm/); assert.throws(() => p.act(j.id, 'post_instagram'), /may already be/);
});

test('captions follow the voice even when numbers are read as words', () => {
  const vt = voiceText({ scenes: [{ narration: 'करिब 16,096 जना छन्।' }, { narration: 'अनि app छ।' }] });
  const chars = [...vt.text].map((_, i) => [i, i + 1]);
  const w = sceneWords(vt.scenes[0], chars);
  assert.deepEqual(w.map((x) => x.text), ['करिब', '16,096', 'जना', 'छन्।']);
  assert.ok(w[1].to - w[1].from > 15); assert.ok(w.every((x, i) => !i || x.from >= w[i - 1].to));
  assert.equal(sceneWords(vt.scenes[1], chars)[0].from, vt.scenes[1].start);
  assert.deepEqual(pages(w).map((g) => g.length), [4]);
});
test('voice timings tolerate small differences and reject large ones', () => {
  const a = (s) => ({ characters: [...s], character_start_times_seconds: [...s].map((_, i) => i), character_end_times_seconds: [...s].map((_, i) => i + 1) });
  assert.equal(charTimes('ab cd', a('ab cd'))[3][0], 3); assert.equal(charTimes('abcd', a('ab cd')).length, 4);
  assert.throws(() => charTimes('hello there', a('xyz')), /do not match/);
});
test('an unchanged script is not voiced twice; silence matches scene count', async () => {
  const j = jobs.createJob({ question: 'Does silence work here?' });
  const v = await makeVoice(j, demo, { mode: 'silent' }); const before = fs.statSync(jobs.jobFile(j.id, 'voice.mp3')).mtimeMs;
  await makeVoice(j, demo, { mode: 'silent' }); assert.equal(fs.statSync(jobs.jobFile(j.id, 'voice.mp3')).mtimeMs, before);
  assert.equal(sceneSeconds(v).length, 7); assert.ok(Math.abs(sceneSeconds(v).reduce((a, b) => a + b) - v.duration - 1.05) < 0.01);
});
test('scripts cannot show files from outside assets', () => {
  const j = jobs.createJob({ question: 'Can it read my secrets?' });
  for (const f of ['.env.example', 'package.json', '../../.ssh/id_rsa', '/etc/hosts']) assert.throws(() => safeAsset(j.id, f));
});
test('clip choice prefers vertical and skips brands', () => {
  const v = (w, h, tags = 'x') => ({ tags, duration: 20, videos: { large: { url: 'https://x', width: w, height: h } } });
  assert.ok(scoreClip(v(1080, 1920), 5) > scoreClip(v(1920, 1080), 5)); assert.equal(scoreClip(v(1080, 1920, 'iphone, hand'), 5), -1);
  assert.equal(bestFile({ videos: { large: { url: 'a', width: 3840, height: 2160 }, medium: { url: 'b', width: 1920, height: 1080 } } }).url, 'a');
});
test('subtitles and captions are well formed', () => {
  assert.equal(srt({ fps: 30, captions: [{ from: 0, to: 45, words: [{ text: 'नमस्ते' }] }] }), '1\n00:00:00,000 --> 00:00:01,500\nनमस्ते\n');
  const c = captionFor('instagram', { ...demo, captions: { ...demo.captions, instagram: 'क'.repeat(2200) } }); assert.ok(c.length <= 2200 && c.includes('#'));
  assert.match(captionFor('youtube', demo), /emvco/);
});
test('quality check catches real problems', () => {
  const base = { probe: { format: { duration: '55' }, streams: [{ codec_type: 'video', width: 1080, height: 1920, r_frame_rate: '30/1' }, { codec_type: 'audio' }] }, log: '    I:         -14.2 LUFS\n', timeline: { frames: 1650, fps: 30, captions: [], scenes: [], warnings: [] }, script: demo, voice: { kind: 'elevenlabs' }, review: { score: 9 }, job: {} };
  assert.equal(judge(base).result, 'pass', JSON.stringify(judge(base)));
  assert.equal(judge({ ...base, log: base.log + 'black_duration:2.0' }).result, 'fail');
  assert.equal(judge({ ...base, log: '    I:         -70.0 LUFS\n' }).result, 'fail');
  assert.equal(judge({ ...base, timeline: { ...base.timeline, scenes: [{ visual: { type: 'empty' } }] } }).result, 'fail');
  assert.equal(judge({ ...base, probe: { ...base.probe, format: { duration: '20' } } }).result, 'fail');
});
test('times and model answers parse', () => {
  assert.equal(minutes('6:00 PM'), 1080); assert.equal(minutes('12:05 am'), 5); assert.throws(() => minutes('25:00'));
  const d = new Date(2026, 11, 23, 8, 5);
  assert.ok(due('08:00', null, d)); assert.ok(!due('08:00', '2026-12-23', d)); assert.ok(!due('01:00', null, d)); assert.ok(!due('', null, d));
  assert.deepEqual(parseJSON('```json\n{"a":1}\n```'), { a: 1 });
});

test('one recording in several styles: a video each, the voice is timed once, and one failure does not stop the rest', async (t) => {
  const { startStyles } = await import('../src/batch.js'), { uploadFile } = await import('../src/own.js');
  const token = randomBytes(12).toString('hex'), dir = new URL('../.cache/uploads/', import.meta.url), file = new URL(`${token}.mp3`, dir); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, 'x'); t.after(() => fs.rmSync(file, { force: true })); assert.ok(uploadFile(token));
  const was = { ...p.stages }; let heard = 0; const made = [];
  p.stages.makeVoice = async (job) => { if (!jobs.has(job.id, 'voice.json')) { heard++; writeJSON(jobs.jobFile(job.id, 'voice.json'), { key: 'k' }); fs.writeFileSync(jobs.jobFile(job.id, 'voice.mp3'), 'x'); } return { scenes: [{ start: 0 }], chars: [[0, 1]], duration: 1 }; };
  p.stages.renderReel = async (id) => { const { style } = jobs.getJob(id); if (style === 'vox') throw new Error('no'); made.push(style); };
  const own = { text: 'अदुवा खानुहोस्। यो शरीरका लागि राम्रो हुन्छ।', audio: token };
  assert.throws(() => startStyles({ ...own, styles: [] }), /styles/); assert.throws(() => startStyles({ ...own, styles: ['zach', 'nope'] }), /styles/); assert.throws(() => startStyles({ ...own, audio: null, styles: ['zach', 'vox'] }), /audio/);
  const before = jobs.listJobs().length, r = startStyles({ ...own, styles: ['zach', 'vox', 'sims', 'zach'] }); assert.equal(jobs.listJobs().length, before + 3);
  await p.idle(); while (p.busy()) await p.idle();
  const all = r.ids.map(jobs.getJob); assert.ok(r.set && all.every((j) => j.set === r.set)); assert.deepEqual(all.map((j) => [j.style, j.status]), [['zach', 'final_review'], ['vox', 'failed'], ['sims', 'final_review']]);
  assert.deepEqual(made, ['zach', 'sims']); assert.equal(heard, 1);
  const one = startStyles({ ...own, styles: ['sims'] }); assert.equal(one.set, undefined); await p.idle(); while (p.busy()) await p.idle(); assert.equal(jobs.getJob(one.id).status, 'script_review');
  Object.assign(p.stages, was);
});
