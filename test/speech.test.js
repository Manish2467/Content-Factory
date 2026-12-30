import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state'); process.env.VOICE_DIR = path.join(tmp, 'none');
const s = await import('../src/speech.js');
const { run } = await import('../src/util.js');
const { startDashboard } = await import('../src/dashboard.js');
const server = await startDashboard(0), base = `http://localhost:${server.address().port}`;
test.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); });
const voice = { name: 'Test', clips: { normal: { file: 'n.wav', text: 'न', speed: 1 }, happy: { file: 'h.wav', text: 'ह' }, laugh: { file: 'l.wav', text: '' } } };
const tone = async (name, seconds) => { const f = path.join(tmp, name); await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=f=220:d=${seconds}`, f]); return f; };

test('directions are understood the way people write them', () => {
  assert.deepEqual(s.direction('pause'), { pause: 0.6 }); assert.deepEqual(s.direction('Short pause'), { pause: 0.3 }); assert.deepEqual(s.direction('pause 2s'), { pause: 2 }); assert.deepEqual(s.direction('pause 60 seconds'), { pause: 5 });
  assert.deepEqual(s.direction('speaks slowly'), { speed: 0.8 }); assert.deepEqual(s.direction('happy, fast'), { speed: 1.2, mood: 'happy' }); assert.deepEqual(s.direction('laughs'), { sound: 'laugh' });
  assert.deepEqual(s.direction('normal'), { normal: true }); assert.deepEqual(s.direction('Warm, curious tone'), { mood: 'curious+warm' });
  assert.deepEqual(s.direction('whispers'), { mood: 'whisper' }); assert.deepEqual(s.direction('very sad'), { mood: 'sad', much: 1.35 }); assert.deepEqual(s.direction('दुःखी हुँदै'), { mood: 'sad' }); assert.deepEqual(s.direction('सानो रोकाइ'), { pause: 0.3 });
  for (const t of ['applause', 'French accent', 'not happy']) assert.equal(s.direction(t), null, t);
});
test('a direction holds until its line ends and is never spoken', () => {
  const { parts, notes } = s.planSpeech('[slow] नमस्ते साथी। [fast] छिटो आउनुहोस्।\n\nअब सामान्य। [happy] खुसी छु! [laughs] [sad] दुःख लाग्यो। [Curious tone] हो?', voice);
  assert.deepEqual(parts.map((p) => p.speed ?? p.sound), [0.8, 1.2, 1, 1, 'l.wav', 0.86, 0.97]);
  assert.deepEqual(parts.map((p) => p.ref), ['n.wav', 'n.wav', 'n.wav', 'h.wav', undefined, 'n.wav', 'n.wav']);
  assert.ok(parts.every((p) => !/[[\]]|slow|happy/.test(p.text ?? ''))); assert.equal(parts[1].gap, 0.6); assert.deepEqual(notes, []);
  assert.match(s.planSpeech('[applause] नमस्ते साथी।', voice).notes.join(), /applause/);
});
test('an excited voice is slower, lifts questions and exciting lines, and relaxes in between', () => {
  const text = 'के तपाईं जर्मनी जाँदै हुनुहुन्छ? पहिले यो कुरा बुझ्नुहोस्! हो। अनि सुरु गर्नुहोस्।', one = { name: 'Test', clips: { normal: { file: 'n.wav', text: 'न' } } };
  const { parts } = s.planSpeech(text, one, { style: 'excited' }); assert.equal(parts.length, 3); assert.equal(parts.map((p) => p.text).join(' '), text);
  assert.ok(parts.every((p) => p.speed < 1)); assert.ok(parts[0].lively[0] > parts[2].lively[0] && parts[1].lively[0] > parts[2].lively[0] && parts[2].lively[0] > 1); assert.ok(parts[0].gap > parts[1].gap); assert.ok(s.planSpeech(text, one, { style: 'plain' }).parts.every((p) => p.speed < 1 && !p.lively && p.db === 0), 'plain adds nothing'); assert.ok(s.planSpeech(text, one, { style: 'calm' }).parts.every((p) => p.lively[0] <= 1));
  const told = s.planSpeech('नमस्ते साथी। [excited] आज खुसीको दिन हो!\nफेरि सामान्य।', one, { style: 'plain' }).parts; assert.deepEqual(told.map((p) => Boolean(p.lively)), [false, true, false]);
  assert.ok(s.planSpeech(text, one).parts.every((p) => p.speed === 1 && !p.lively), 'stories stay as they were');
  const tag = s.planSpeech('[excited] वाह! [sad] दुःख लाग्यो।', one, { style: 'calm' }); assert.ok(tag.parts[0].lively[0] > 1.5 && tag.parts[1].lively[0] < 1); assert.equal(tag.notes.length, 0);
  assert.equal(s.planSpeech('[happy] वाह!', voice, { style: 'excited' }).parts[0].lively, undefined, 'a real happy recording is used as it is');
  assert.equal(s.planSpeech('नमस्ते साथी।', one, { style: 'constructor' }).parts[0].speed, 1);
});
test('whispers, sounds and trailing off work without extra recordings', () => {
  const one = { name: 'T', clips: { normal: { file: 'n.wav', text: 'न' } } }, { parts } = s.planSpeech('[whispers] सुन्नुहोस्... नजिक आउनुहोस्। [sighs] [laughs] [normal] ठीक छ।', one, { style: 'excited' });
  assert.deepEqual(parts.map((p) => p.make ?? p.fx ?? 'said'), ['whisper', 'whisper', 'sigh', 'laugh', 'said']);
  assert.ok(parts[0].gap >= 0.45); assert.ok(parts[3].say && !parts[2].say); assert.ok(parts.every((p) => !p.make || !p.text), 'a sound is never taken for a word');
  assert.equal(s.planSpeech('[slow] [sad] म जान्छु।', one).parts[0].speed, 0.69);
});
test('pauses add silence, also at the very start', () => {
  const { parts } = s.planSpeech('[pause] एक। [long pause] दुई।', voice); assert.equal(parts[0].gap, 0.6); assert.ok(Math.abs(parts[1].gap - 1.52) < 1e-9); assert.ok(parts.at(-1).gap <= 0.3);
});
test('long text is cut into short pieces and no word is lost', () => {
  const text = `${'यो एउटा लामो वाक्य हो जसमा धेरै शब्द छन्, '.repeat(9)}सकियो। छोटो वाक्य। अर्को?`, out = s.chunks(text);
  assert.ok(out.length > 3 && out.every((c) => c.length <= 110)); assert.equal(out.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' ').trim());
  assert.ok(s.chunks('शब्द '.repeat(80)).every((c) => c.length <= 110));
});
test('what cannot be spoken is refused in plain words', () => {
  assert.throws(() => s.planSpeech('[pause] 😂', voice), /Write the script/); assert.throws(() => s.planSpeech('你好，朋友', voice), /Nepali and English/); assert.throws(() => s.planSpeech('Привет, друзья', voice), /Nepali and English/); assert.throws(() => s.planSpeech('नमस्ते साथी। '.repeat(400), voice), /3000/);
  assert.doesNotThrow(() => s.planSpeech('आफ्नो OTP नदिनुहोस् 😂', voice)); assert.equal(s.canSpeak(), false); assert.deepEqual(s.listVoices(), []); assert.throws(() => s.startSpeech({ text: 'नमस्ते', voice: 'maya' }), /not installed/);
});
test('a voice needs permission, a normal recording and its words', async () => {
  const long = await s.receiveSample(await tone('a.wav', 15), { listenTo: async () => ({ text: 'सुनेको  कुरा' }) }), short = await s.receiveSample(await tone('b.wav', 1));
  assert.ok(long.cut && long.seconds <= 11.1); const ok = { name: 'Me', clip: long.clip, text: 'नमस्ते', allowed: true };
  await assert.rejects(s.saveVoice({ ...ok, allowed: undefined }), /own voice/); await assert.rejects(s.saveVoice({ ...ok, name: 'maya' }), /already/); await assert.rejects(s.saveVoice({ ...ok, text: ' ' }), /words/);
  await assert.rejects(s.saveVoice({ ...ok, clip: short.clip }), /3 seconds/); await assert.rejects(s.saveVoice({ ...ok, clip: '../../x' }), /again/); await assert.rejects(s.saveVoice({ ...ok, mood: 'happy' }), /normal/); await assert.rejects(s.saveVoice({ ...ok, mood: 'constructor' }), /kind/);
  const v = await s.saveVoice(ok); await s.saveVoice({ id: v.id, mood: 'laugh', clip: short.clip, allowed: true });
  const dir = path.join(tmp, 'state/voices'); assert.equal(fs.readdirSync(dir).length, 2); s.removeVoice(v.id); assert.equal(fs.readdirSync(dir).length, 0); assert.throws(() => s.removeVoice(v.id), /no longer/);
});
test('speech can only be started from this page', async () => {
  const post = (u, origin) => fetch(base + u, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{}' });
  for (const u of ['/api/speech', '/api/sample', '/api/voices', '/api/voices/x/remove', '/api/speech/x/stop']) { assert.equal((await post(u, 'https://evil.example')).status, 403, u); assert.equal((await post(u, base)).status, 400, u); }
  for (const u of ['/speech/..%2f..%2fpackage', '/api/speech/none']) assert.ok((await fetch(base + u)).status >= 400);
});

test('a long instruction sets the tone for the whole script and is never spoken or shown', async () => {
  const { withoutNotes, brief } = await import('../src/tones.js'), { sentencesOf } = await import('../src/coach.js');
  const told = '[Curious, energetic, and engaging tone. Start with a strong hook, speak naturally with expressive delivery,\nsmooth pacing... and clear pronunciation. Build excitement while keeping the voice conversational.]', script = 'के तपाईंलाई थाहा छ, अदुवाले कस्तो काम गर्छ? अदुवा हाम्रो भान्सामा सधैँ हुन्छ।\nयसलाई पानीमा उमालेर खान सकिन्छ।\nआजै घरमा बनाएर हेर्नुहोस्!';
  const clips = Object.fromEntries(['normal', 'curious', 'excited', 'happy', 'sad'].map((m) => [m, { file: m, text: 'न' }])), own = { trained: true, clips };
  for (const text of [`${told}\n${script}`, `"${told}"\n\n${script}`, `${told} ${script}`]) {
    const { parts, notes } = s.planSpeech(text, own, { style: 'plain' }); assert.doesNotMatch(parts.map((p) => p.text).join(' '), /[a-z[\]]/i);
    assert.deepEqual(parts.map((p) => p.ref), ['curious', 'happy', 'happy', 'excited']); assert.equal(notes.length, 1); assert.match(notes[0], /curious, excited tone/);
    assert.equal(withoutNotes(text).replace(/\s+/g, ' ').trim(), script.replace(/\s+/g, ' ')); assert.doesNotMatch(JSON.stringify(sentencesOf(text)), /Curious|hook/);
  }
  const bent = s.planSpeech(`${told}\n${script}`, { clips: { normal: clips.normal } }, { style: 'plain' }).parts; assert.ok(bent.every((p) => p.lively?.[0] > 1), 'a voice with one recording is bent to it');
  const mix = s.planSpeech('[sad]\nएक कुरा। [excited] दुई कुरा।\nतीन कुरा।\n[normal]\nचार कुरा।', own).parts; assert.deepEqual(mix.map((p) => p.ref), ['sad', 'excited', 'sad', 'normal'], 'a short note changes its own line only');
  const odd = s.planSpeech(`[Use a deep male American accent. Sound like a robot.]\n${script}`, own); assert.match(odd.notes[0], /was not spoken/); assert.ok(odd.parts.every((p) => p.ref === 'normal'));
  assert.deepEqual(brief('Do not sound sad or tired. Sound confident, crystal clear.').moods, ['confident']); assert.equal(brief('Start calm and end excited').end, 'excited'); assert.equal(brief('Encouraging, no danger').moods.join(), 'hopeful');
});
test('an English script is spoken, with its numbers in English; Nepali lines keep Nepali numbers', () => {
  const said = (t) => s.planSpeech(t, voice).parts.filter((p) => p.text).map((p) => p.text).join(' ');
  assert.equal(said('[excited] We have 25 students in 2026, and 50% off!'), 'We have twenty five students in twenty twenty six, and fifty percent off!');
  assert.equal(said('हामीसँग 25 विद्यार्थी छन्।\nCall us on 9801234567 today please.'), 'हामीसँग 25 विद्यार्थी छन्। Call us on nine eight zero one two, three four five six seven today please.');
  assert.match(said('यो सुन्नुहोस्।\nIELTS 25'), /IELTS 25$/, 'a name between Nepali lines stays as it is');
});
test('English signs are read as a person would', async () => {
  const { readEnglish: r } = await import('../src/read-english.js');
  for (const [a, b] of [['Rs. 1,500 or $20', 'one thousand five hundred rupees or twenty dollars'], ['at 10:30 AM, 9:00 and 7:05 pm.', "at ten thirty AM, nine o'clock and seven oh five PM."], ['the 21st, 3rd and 20th', 'the twenty first, third and twentieth'],
    ['Dr. Sharma & no. 5', 'Doctor Sharma and number five'], ['2-3 kg, 1 km', 'two to three kilograms, one kilometer'], ['3.5 hours in 1905, 2005 and the 1990s', 'three point five hours in nineteen oh five, two thousand and five and the nineteen nineties'], ['$2 million', 'two million dollars'], ['It is nice.', 'It is nice.']]) assert.equal(r(a), b);
});
test('the list of how English words sound is there, with its licence, and the speaking program uses it', async () => {
  const { gunzipSync } = await import('node:zlib'), { at } = await import('../src/config.js'), words = gunzipSync(fs.readFileSync(at('speech/words/cmudict.dict.gz'))).toString();
  assert.match(words, /^language L AE1 NG G W AH0 JH$/m); assert.match(fs.readFileSync(at('speech/words/cmudict.LICENSE'), 'utf8'), /Carnegie Mellon/); assert.match(fs.readFileSync(at('speech/speak.py'), 'utf8'), /"words", "cmudict\.dict\.gz"/);
});
