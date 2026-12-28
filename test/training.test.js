import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state'); process.env.VOICE_DIR = path.join(tmp, 'none');
const t = await import('../src/training.js');
const { LINES } = await import('../src/reading-lines.js');
const { keepTrained, planSpeech, removeVoice, MOODS } = await import('../src/speech.js');
const { run } = await import('../src/util.js');
const { startDashboard } = await import('../src/dashboard.js');
const server = await startDashboard(0), base = `http://localhost:${server.address().port}`;
test.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); });
const first = LINES[0].map((l, i) => ({ ...l, id: String(i) }));
/** Spoken lines as sound: a tone for each, with silence after it. */
const speech = async (name, lengths, gap = 1) => { const f = path.join(tmp, name); await run('ffmpeg', ['-v', 'error', '-y', ...lengths.flatMap((s) => ['-f', 'lavfi', '-t', String(s), '-i', 'sine=f=200', '-f', 'lavfi', '-t', String(gap), '-i', 'anullsrc=r=44100:cl=mono']), '-filter_complex', `concat=n=${lengths.length * 2}:v=0:a=1`, f]); return f; };

test('the lines can only be said in one way, and every feeling is there in every part', () => {
  const all = LINES.flat(); assert.equal(all.length, 80); assert.equal(new Set(all.map((l) => l.text)).size, 80);
  for (const l of all) { assert.ok(!/[A-Za-z0-9०-९%]/.test(l.text), l.text); assert.ok(l.text.length >= 55 && l.text.length <= 130, l.text); assert.ok(Object.hasOwn(MOODS, l.mood), l.mood); }
  for (const p of LINES) assert.deepEqual(new Set(p.map((l) => l.mood)), new Set(Object.keys(MOODS)));
});
test('a recording is matched to its lines: one left out, one started twice, a cough in between', () => {
  const say = (text, at) => ({ from: at, to: at + 5, text }), rough = (s) => s.replace(/छ/g, 'च').replace(/ी/g, 'ि'), pieces = [say(rough(first[0].text), 0), say(first[1].text.split(' ').slice(0, 3).join(' '), 8), say(first[1].text, 15), say('हम्', 22), say(first[3].text.split('! ')[0], 29), say(first[3].text.split('! ')[1], 35)];
  const got = t.matchLines(pieces, first.slice(0, 5)); assert.deepEqual([...got.keys()].sort(), [0, 1, 3]);
  assert.equal(got.get(1).from, 15); assert.deepEqual([got.get(3).from, got.get(3).to], [29, 40]);
  assert.equal(t.matchLines([say('यो अर्कै कुरा हो', 0)], first).size, 0); assert.equal(t.matchLines([], first).size, 0);
});
test('numbers the listener writes as digits still fit, and another sentence does not', () => {
  const l = 'एक, दुई, तीन, अनि सुरु! बस् यति गर्नुहोस्।'; assert.ok(t.unlike('1, 2, 3 अनि सुरु बस यति गर्नुहोस्', l) < 0.1); assert.ok(t.unlike('आज मौसम निकै राम्रो छ होला', l) > 0.5);
  const all = LINES.flat(); assert.ok(all.every((x, i) => t.unlike(all[(i + 7) % 80].text, x.text) > 0.42), 'two different lines are never taken for each other');
  const short = first[0].text.split(' ').slice(0, 9).join(' '); assert.equal(t.matchLines([{ from: 0, to: 5, text: short }], [first[0]]).size, 0, 'half a line is not enough');
});
test('speech is cut at real pauses, and a lone short word stays with its sentence', () => {
  assert.deepEqual(t.stretches(10, [[0, 0.5], [1, 1.4], [4, 4.2], [6, 7], [9.5, 10]]), [{ from: 0.5, to: 6 }, { from: 7, to: 9.5 }]);
});
test('lines from the owner\'s scripts leave out numbers, English and notes in brackets', () => {
  const text = '[excited] यो वाक्य राम्रो छ र यसमा धेरै शब्दहरू छन्, त्यसैले पढ्न मिल्छ।\nतपाईंको OTP कसैलाई नदिनुहोस् किनकि त्यो गोप्य कुरा हो है।\n५० जना मानिस त्यहाँ आएका थिए भनेर उनीहरूले भने।\nके हो? के तपाईंलाई यो कुरा पहिले नै थाहा थियो होला त?', out = t.fromScripts([text, text]);
  assert.deepEqual(out.map((l) => l.mood), ['normal', 'curious']); assert.ok(out.every((l) => !/[[\]A-Za-z०-९]/.test(l.text)));
});
test('noise behind the voice and a voice that is too loud are noticed', () => {
  const make = (noise, gain) => Int16Array.from({ length: 48000 }, (_, i) => Math.max(-32767, Math.min(32767, (i < 30000 ? Math.sin(i / 9) * gain : 0) + (((i * 7919) % 200) / 100 - 1) * noise)));
  assert.ok(t.soundness(make(20, 9000)).clear > 30); assert.ok(t.soundness(make(1500, 9000)).clear < 22); assert.ok(t.soundness(make(20, 60000)).tooLoud); assert.equal(t.soundness(make(20, 9000)).tooLoud, false);
});
test('a person needs a name and permission; recordings are kept, replaced and deleted', async () => {
  assert.throws(() => t.addPerson({ name: 'A' }), /permission|agreed/); assert.throws(() => t.addPerson({ name: ' ', allowed: true }), /name/);
  const p = t.addPerson({ name: 'Practice', allowed: true }); assert.throws(() => t.addPerson({ name: 'practice', allowed: true }), /already/);
  const lines = p.parts[0], file = await speech('part.wav', [4, 5, 4]), said = [lines[0].text, lines[2].text, 'अर्कै कुरा'], able = () => true;
  const r = await t.takeRecording(p.id, file, { part: 0 }, { able, listenTo: async (_, cuts) => cuts.map((c, i) => ({ text: said[i] })) });
  assert.deepEqual(r.found, [lines[0].id, lines[2].id]); assert.equal(r.missed.length, 18); assert.ok(r.seconds >= 8 && r.seconds <= 11); assert.equal(fs.readdirSync(path.join(tmp, 'state/training', p.id)).length, 2);
  const one = await speech('one.wav', [3], 0.4), other = { able, listenTo: async () => [{ text: 'पूरै फरक कुरा भनियो यहाँ' }] };
  await assert.rejects(t.takeRecording(p.id, one, { line: lines[1].id }, other), (e) => e.ask === 'keep'); assert.equal((await t.takeRecording(p.id, one, { line: lines[1].id, sure: true }, other)).read, 3);
  await assert.rejects(t.takeRecording(p.id, one, { line: '../../x' }, other), /not there/); await assert.rejects(t.takeRecording(p.id, one, { part: 99 }, other), /not there/); await assert.rejects(t.takeRecording(p.id, file, { part: 0 }, { able, listenTo: async (_, c) => c.map(() => ({ text: 'केही' })) }), /None of the lines/);
  assert.equal(t.dropLine(p.id, lines[1].id).read, 2); assert.throws(() => t.startTraining(p.id), /not installed/); assert.throws(() => t.trainingOf('../..'), /no longer/);
  assert.equal(fs.readdirSync(path.join(tmp, 'state/training', p.id)).filter((f) => f.startsWith('.in')).length, 0, 'nothing is left behind');
  t.removePerson(p.id); assert.equal(t.trainings().people.length, 0); assert.ok(!fs.existsSync(path.join(tmp, 'state/training', p.id)));
});
test('some lines are kept out of the training, and each feeling gets its clearest clip', () => {
  const list = LINES.flat().map((l, i) => ({ ...l, id: String(1000 + i), file: `${i}.wav`, seconds: 6 + (i % 3), off: (i % 5) / 20 })), out = t.holdOut(list), held = out.filter((l) => l.held);
  assert.equal(held.length, 7); assert.ok(held.every((l) => l.mood !== 'whisper')); assert.deepEqual(t.holdOut(list), out);
  const s = t.samplesOf(list); assert.deepEqual(new Set(Object.keys(s)), new Set(Object.keys(MOODS))); assert.equal(t.samplesOf([{ mood: 'normal', seconds: 2, off: 0 }]).normal, undefined);
});
test('the tone is compared line by line, and silent lines are left out', () => { assert.equal(t.apart([10, 8, null, 6], [12, 8, 5, null]), 1); assert.equal(t.apart([null], [3]), null); });
test('a trained voice uses the person\'s own feelings and its own model', async () => {
  const c = await speech('c.wav', [4], 0.2), clips = Object.fromEntries(['normal', 'excited', 'curious'].map((m) => [m, { file: c, text: 'नमस्ते' }])), model = path.join(tmp, 'm.pt'); fs.writeFileSync(model, 'x');
  const v = keepTrained({ from: 'aaaaaaaa', name: 'Maya', clips, model }), dir = path.join(tmp, 'state/voices'); assert.equal(v.name, 'Maya 2'); assert.ok(fs.existsSync(path.join(dir, `${v.id}.pt`)));
  assert.equal(keepTrained({ from: 'aaaaaaaa', name: 'Maya', clips, model: null }).id, v.id); assert.equal(fs.readdirSync(dir).length, 3, 'the earlier one is replaced'); removeVoice(v.id); assert.equal(fs.readdirSync(dir).length, 0);
  const voice = { trained: true, model: '/m.pt', clips: { normal: { file: 'n', text: 'न' }, curious: { file: 'q', text: 'न' }, excited: { file: 'e', text: 'न' } } }, text = 'के तपाईंलाई यो कुरा थाहा छ? यो साधारण कुरा हो भन्ने लाग्छ। तर यो साँच्चै गजबको कुरा हो!';
  const lively = planSpeech(text, voice, { style: 'lively' }).parts; assert.deepEqual(lively.map((p) => p.ref), ['q', 'n', 'e']); assert.ok(lively.every((p) => p.model === '/m.pt')); assert.ok(!lively[0].lively && !lively[2].lively);
  const plain = planSpeech(text, voice, { style: 'plain' }).parts; assert.ok(plain.every((p) => p.ref === 'n' && p.speed === 1)); assert.ok(planSpeech('[excited] वाह, कस्तो राम्रो!', voice, { style: 'plain' }).parts.every((p) => p.ref === 'e'));
});
test('training can only be asked for from this page', async () => {
  const post = (u, origin) => fetch(base + u, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{}' });
  for (const u of ['/api/training', '/api/training/aaaaaaaa/start', '/api/training/aaaaaaaa/part', '/api/training/aaaaaaaa/line', '/api/training/aaaaaaaa/remove', '/api/training/aaaaaaaa/use']) { assert.equal((await post(u, 'https://evil.example')).status, 403, u); assert.equal((await post(u, base)).status, 400, u); }
  for (const u of ['/training-sound/aaaaaaaa/..%2f..%2fpeople.json', '/training-sound/..%2f/old.mp3', '/api/training/x']) assert.ok((await fetch(base + u)).status >= 400, u);
  assert.equal((await (await fetch(`${base}/api/training`)).json()).can, false); assert.equal((await fetch(`${base}/train-voice.js`)).status, 200);
});
test('a refresh of the page never redraws the name box while someone types in it', async () => {
  const code = fs.readFileSync(new URL('../dashboard/train-voice.js', import.meta.url), 'utf8'); let draws = 0, fails = true;
  const page = new Function('addEventListener', 'call', 'saved', 'fill', '$', 'h', `${code}; return { showTrain, leaveTrain };`)(() => {}, async () => { if (fails) throw new Error('no answer'); return { can: true, people: [] }; }, () => null, () => { draws++; }, () => ({ replaceChildren() {} }), () => ({}));
  await assert.rejects(page.showTrain()); fails = false;
  await page.showTrain(); assert.equal(draws, 1, 'it is drawn once the program answers'); await page.showTrain(); await page.showTrain(); assert.equal(draws, 1);
  page.leaveTrain(); await page.showTrain(); assert.equal(draws, 2, 'and again when the page is opened again');
});
