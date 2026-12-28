import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { features, fromWords, matchSounds, matchVoice, sentences, speakWithTimes, VOICES } from '../src/voicematch.js';
import { findPauses } from '../src/align.js';
import { duration, run } from '../src/util.js';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
test.after(() => fs.rmSync(tmp, { recursive: true }));

test('sentences keep their place in the text', () => {
  const t = 'Hi there. It cost 3.5 lakh, ok? नमस्ते।\n\nके छ? ' + 'लामो वाक्य, '.repeat(40), s = sentences(t);
  for (const [i, x] of s) assert.equal(t.slice(i, i + x.length), x);
  assert.equal(s.map((x) => x[1]).join('').trim(), t.trim()); assert.ok(s.every((x) => x[1].length <= 181)); assert.ok(s.some((x) => x[1].startsWith('It cost 3.5 lakh')));
});
test('character times are complete and in order', () => {
  const t = 'एक दुई, तीन।', c = fromWords(t, [{ i: 0, n: 2, from: 0.5, to: 0.8 }, { i: 3, n: 3, from: 0.9, to: 1.4 }, { i: 8, n: 4, from: 2, to: 2.5 }], 3);
  assert.equal(c.length, t.length); assert.equal(c[3][0], 0.9); assert.equal(c[8][0], 2);
  c.forEach(([a, b], i) => { assert.ok(b >= a); if (i) assert.ok(a >= c[i - 1][0]); });
});
test('silence is not matched to anything', () => { assert.equal(matchSounds('a b', [[0, 1, 0], [2, 1, 1]], new Float32Array(32000), new Float32Array(32000), 2), null); assert.equal(features(new Float32Array(100)).n, 0); });
test("the built-in voice's word times fall where the words are heard", async (t) => {
  // On Windows many voices count time at their own sound rate: words then came up to a second late.
  const text = 'Wash your hands with soap and clean water, then drink two glasses of warm water slowly, and sleep early.', f = path.join(tmp, 'clock.caf'), marks = await speakWithTimes(text, VOICES.en, f);
  if (!marks) return t.skip('no voice here');
  const { silences } = await findPauses(f);
  for (const word of ['then', 'and sleep']) { const told = marks.find(([i]) => i === text.indexOf(word))[2], off = Math.min(...silences.map(([, end]) => Math.abs(end - told))); assert.ok(off < 0.12, `${word}: ${off.toFixed(2)} s away`); }
});
test('words are found in another voice, with pauses the reading does not have', { skip: process.platform !== 'darwin' }, async (t) => {
  const text = 'One morning, you receive a strange message. It says that you have won a thousand rupees! Never tell anyone your secret code. Always use the official application.';
  const f = path.join(tmp, 'other.caf'), marks = await speakWithTimes(text, ['Daniel', 'en-GB'], f);
  if (!marks) return t.skip('no Mac voice here');
  // A long pause in the middle of a sentence, where no punctuation is.
  const cut = marks[4][2], gap = 1.2, out = path.join(tmp, 'other.wav');
  await run('ffmpeg', ['-v', 'error', '-y', '-i', f, '-filter_complex', `[0]asplit[a][b];[a]atrim=0:${cut},apad=pad_dur=${gap}[x];[b]atrim=${cut},asetpts=PTS-STARTPTS[y];[x][y]concat=n=2:v=0:a=1`, out]);
  const m = await matchVoice(text, 'en', out, tmp, await duration(out));
  const off = marks.map(([i, , s]) => Math.abs(m.chars[i][0] - (s >= cut ? s + gap : s))).sort((a, b) => a - b);
  assert.ok(off[Math.floor(off.length / 2)] < 0.08, `typical ${off[Math.floor(off.length / 2)]}`); assert.ok(off[Math.floor(off.length * 0.9)] < 0.2, `most ${off[Math.floor(off.length * 0.9)]}`);
});
test('speech that is not in the script is stepped over, and another script is not accepted', { skip: process.platform !== 'darwin' }, async (t) => {
  const A = 'One morning, you receive a strange message. It says that you have won a thousand rupees! ', X = 'My grandmother grows potatoes and yellow flowers behind the old wooden house. Every summer we visit her by train and eat mangoes near the river. ', B = 'Never tell anyone your secret code. Always use the official application, and think twice before every click.';
  const f = path.join(tmp, 'more.caf'), marks = await speakWithTimes(A + X + B, ['Daniel', 'en-GB'], f);
  if (!marks) return t.skip('no Mac voice here');
  const sec = await duration(f), m = await matchVoice(A + B, 'en', f, tmp, sec), at = (i) => marks.find((x) => x[0] >= i)[2];
  assert.equal(m.how, 'partly'); assert.equal(m.extra.length, 1);
  assert.ok(Math.abs(m.extra[0][0] - at(A.length)) < 0.6 && Math.abs(m.extra[0][1] - at((A + X).length)) < 0.6, JSON.stringify([m.extra, at(A.length), at((A + X).length)]));
  assert.ok(Math.abs(m.chars[A.length][0] - at((A + X).length)) < 0.3);
  assert.equal((await matchVoice(X + X.replace('potatoes', 'onions'), 'en', path.join(tmp, 'other.caf'), tmp, await duration(path.join(tmp, 'other.caf')))).how, null);
});
test('a deeper voice still matches its own script', { skip: process.platform !== 'darwin' }, async (t) => {
  const text = 'One morning, you receive a strange message. Never tell anyone your secret code. Always use the official application.', f = path.join(tmp, 'deep.caf'), marks = await speakWithTimes(text, ['Rishi', 'en-IN'], f);
  if (!marks) return t.skip('no Mac voice here');
  assert.equal((await matchVoice(text, 'en', f, tmp, await duration(f))).how, 'matched');
});
test('a caption does not wait through speech that is not in the script', async () => {
  const { pages } = await import('../src/timeline.js');
  assert.deepEqual(pages([['a', 1, 1.4], ['b', 1.5, 2], ['c', 14, 14.5]].map(([text, from, to]) => ({ text, from, to }))).map((p) => p.length), [2, 1]);
});
