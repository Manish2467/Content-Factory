import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
globalThis.fetch = async () => { throw new Error('offline'); };
test.after(() => fs.rmSync(tmp, { recursive: true }));
const { alignToPauses, alignToSubtitles, parseSubtitles } = await import('../src/align.js');
const { run } = await import('../src/util.js');
const { receiveAudio, uploadFile } = await import('../src/own.js');
const { detectLanguage, speak } = await import('../src/normalize.js');
const { voiceText, makeVoice } = await import('../src/tts.js');
const { sceneWords } = await import('../src/timeline.js');
const p = await import('../src/pipeline.js');
const jobs = await import('../src/jobs.js');
const { readJSON } = await import('../src/util.js');
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m ?? ''} ${a} vs ${b}`);

test('sentence ends land on the real pauses, even at uneven speed', () => {
  const t = 'One two three four. Five six seven eight. Nine ten eleven twelve.';
  const c = alignToPauses(t, 12, [[0, 0.5], [3, 3.6], [5, 5.1], [8.2, 9], [11.8, 12]]);
  near(c[0][0], 0.5, 0.01); near(c[t.indexOf('Five')][0], 3.6, 0.05); near(c[t.indexOf('Nine')][0], 9, 0.05); near(c.at(-1)[1], 11.8, 0.01);
  assert.ok(c.every((x, i) => x && (!i || x[0] >= c[i - 1][0] - 1e-6)));
});
test('no pauses, or no punctuation, still gives ordered times', () => {
  for (const [t, s] of [['one two three four five six', []], ['एक दुई तीन चार पाँच छ सात आठ', [[2, 2.3], [4, 4.5]]], ['Hi. ' + 'word '.repeat(200) + 'end.', [[5, 5.5]]]]) {
    const c = alignToPauses(t, 10, s); assert.equal(c.length, t.length); assert.ok(c.every((x) => x && x[1] >= x[0] && x[0] >= 0 && x[1] <= 10.001));
  }
  assert.throws(() => alignToPauses('hello there', 10, [[0, 10]]), /No speech/);
});
test('subtitles keep their exact times until the text is changed', () => {
  const cues = parseSubtitles('1\r\n00:00:01,000 --> 00:00:02,500\r\nHello there\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n<i>friend</i> 42\r\n');
  assert.deepEqual(cues, [{ from: 1, to: 2.5, text: 'Hello there' }, { from: 3, to: 4, text: 'friend 42' }]);
  const c = alignToSubtitles('Hello there\n\nfriend 42', cues); near(c[0][0], 1, 0.001); near(c[13][0], 3, 0.001); near(c.at(-1)[1], 4, 0.001);
  assert.equal(alignToSubtitles('Hello friend', cues), null); assert.equal(parseSubtitles('Just a script.'), null);
  assert.equal(parseSubtitles('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nनमस्ते')[0].text, 'नमस्ते');
  assert.throws(() => parseSubtitles('00:05.0 --> 00:04.0\nx'), /out of order/);
});
test('language is detected and English numbers are left to the voice', () => {
  assert.equal(detectLanguage('यो phone को battery किन छिटो सकिन्छ?'), 'ne'); assert.equal(detectLanguage('Why does Nepal (नेपाल) use this?'), 'en');
  assert.equal(speak('I paid 500 in 2025', {}, 'en').spoken, 'I paid 500 in 2025');
  assert.match(voiceText({ language: 'ne', scenes: [{ narration: '500 जना' }] }).text, /पाँच सय/);
});
test('a recording and transcript become a timed reel in both languages', async () => {
  const src = path.join(tmp, 'me.m4a'); // tone, pause, tone
  await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', "aevalsrc='0.4*sin(880*t)*(lt(t,3)+gt(t,4)*lt(t,8))':d=8", src]);
  const { audio, seconds } = await receiveAudio(src); near(seconds, 8, 0.2);
  for (const [text, lang, second] of [['This is the first scene here.\n\nThis is the second and longer scene, right here.', 'en', 'This'], ['यो पहिलो दृश्य हो यहाँ।\n\nयो दोस्रो र अलि लामो दृश्य हो, यहाँ हेर्नुहोस्।', 'ne', 'यो']]) {
    const j = p.startOwn({ text, audio }); await p.idle();
    const s = readJSON(jobs.jobFile(j.id, 'script.json')); assert.equal(s.language, lang);
    const v = await makeVoice(j, s, { mode: 'own' }); assert.equal(v.kind, 'own');
    const w = sceneWords(v.scenes[1], v.chars); assert.equal(w[0].text, second); near(w[0].from, 4, 0.15, lang);
    assert.ok(!p.actionsFor({ ...j, status: 'final_review' }).includes('revoice'));
  }
});
test('unusable files and tokens are refused', async () => {
  const f = path.join(tmp, 'x.mp3'); fs.writeFileSync(f, 'not audio'); await assert.rejects(receiveAudio(f), /no readable sound/);
  for (const t of ['../../.env', 'a'.repeat(24), '']) assert.throws(() => uploadFile(t), /again/);
});
