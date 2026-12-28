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
const { direct, ideas, lines } = await import('../src/director.js');
const { conceptFor } = await import('../src/lexicon.js');
const { usable, fit } = await import('../src/photos.js');
const { validateScript, wants } = await import('../src/script.js');
const { restyle } = await import('../src/animations.js');
const { buildTimeline, cuts } = await import('../src/timeline.js');
const { voiceText } = await import('../src/tts.js');
const { captionFor } = await import('../src/pack.js');
const p = await import('../src/pipeline.js');
const jobs = await import('../src/jobs.js');
const { readJSON, run } = await import('../src/util.js');
const pics = (t, l = 'ne') => ideas(t, l).map((x) => x.visual);
const graphs = (t, l) => pics(t, l).filter((v) => v.type === 'diagram');
const own = (...n) => ({ source: 'own', language: 'ne', question: 'परीक्षण भिडियो', take: '', title: 'परीक्षण भिडियो', cover: { title: 'परीक्षण', subtitle: '' }, captions: { youtube: 'a', tiktok: 'a', facebook: 'a', instagram: 'a' }, hashtags: ['#a'], facts: [], scenes: n.map((narration) => ({ beat: 'own', narration, on_screen: 'शीर्षक', visual: { type: 'icons', names: ['bulb'] } })) });

test('words are recognised with endings and spelling variants', () => {
  for (const [w, en] of [['जर्मनीमा', 'Germany'], ['नेपालबाट', 'Nepal'], ['कम्पनीको', 'Company'], ['हिमालहरूले', 'Himalayas'], ['अस्पतालमा', 'Hospital'], ['IT', 'IT'], ['Nurses', 'Nursing']]) assert.equal(conceptFor(w)?.en, en, w);
  for (const w of ['It', 'it', 'राम्रो', 'सक्नुहुन्छ', 'the', 'बस']) assert.equal(conceptFor(w), null, w);
});
test('graphs use only numbers that are spoken', () => {
  assert.deepEqual(graphs('यो दुई देखि साढे तीन वर्षसम्मको हुन्छ।')[0], { type: 'diagram', style: 'range', from: 2, to: 3.5, max: 5, unit: 'वर्ष' });
  assert.deepEqual(graphs('It takes 2 to 3 years.', 'en')[0].to, 3);
  const g = graphs('2020 मा 45 प्रतिशत, 2022 मा 60 प्रतिशत र 2024 मा 80 प्रतिशत।')[0];
  assert.equal(g.style, 'bars'); assert.deepEqual(g.data.map((d) => [d.label, d.value]), [['2020', 45], ['2022', 60], ['2024', 80]]); assert.equal(g.unit, '%');
  assert.equal(graphs('रु. 5 लाख लाग्छ')[0].to, 500000); assert.equal(graphs('30% बचत हुन्छ')[0].suffix, '%');
  assert.deepEqual(graphs('जर्मन भाषा बी वान वा बी टु स्तर चाहिन्छ')[0].on, [2, 3]);
  for (const t of ['यो राम्रो कुरा छ। वर्ष दिन लाग्छ।', 'एक जना मान्छे आयो', 'सन् 2024 मा सुरु भयो', 'एउटा कुरा']) assert.deepEqual(graphs(t), [], t);
});
test('a spoken list becomes one photo per item, in order', () => {
  const v = pics('यसमा नर्सिङ, होटल म्यानेजमेन्ट, आईटी, अटोमोबाइल लगायत क्षेत्र छन्।').find((x) => x.type === 'photos');
  assert.deepEqual(v.items.map((t) => t.label), ['नर्सिङ', 'होटल', 'आईटी', 'अटोमोबाइल']);
});
test('every scene is valid and shots start on words that are in it', async () => {
  const s = await direct(own('के तपाईंको सपना जर्मनी गएर काम गर्ने हो? त्यसका लागि नर्सिङ तालिम राम्रो अवसर हो।', 'यो कुरा सबैलाई थाहा छैन।', 'सिक्नुहोस्, काम गर्नुहोस्, कमाउनुहोस्।'), { find: async () => new Map() });
  assert.deepEqual(validateScript(s), []);
  for (const x of s.scenes) { assert.deepEqual(x.shots[0].visual, x.visual); x.shots.forEach((h, k) => assert.ok(k ? x.narration.includes(h.on) : !h.on)); }
  assert.equal(s.scenes[1].visual.type, 'photo'); assert.equal(s.scenes[2].visual.style, 'steps');
});
test('unknown words are looked up; being offline is fine', async () => {
  const text = 'पुङमाङ बजाउने कला हराउँदै छ।';
  const s = await direct(own(text), { find: async (w) => new Map([[w[0], 'Pungmang']]), real: async () => true }); assert.equal(s.scenes[0].visual.name, 'Pungmang');
  assert.equal((await direct(own(text))).scenes[0].visual.type, 'icons');
});
test('photos named after the subject come first', () => {
  assert.equal(fit('nurse stethoscope', 'Young nurse holding a stethoscope'), 2); assert.equal(fit('carpenter working', "Carpenters' tools"), 1); assert.equal(fit('nurse', 'Opening ceremony 2012'), 0);
  assert.equal(ideas('यसमा नर्सिङ, होटल, आईटी जस्ता क्षेत्र छन्।', 'ne').find((x) => x.visual.type === 'photos').label, 'क्षेत्रहरू');
});
test('only free, modern, suitable photos are used', () => {
  const page = (title, license, year = '2020', extra = {}) => ({ pageid: 1, title: `File:${title}.jpg`, imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', width: 2000, height: 1000, descriptionurl: 'https://commons.wikimedia.org/x', extmetadata: { LicenseShortName: { value: license }, DateTimeOriginal: { value: `${year}-01-01` }, Artist: { value: '<a href="x">Asha</a>' } }, ...extra }] });
  assert.equal(usable(page('Hotel lobby', 'CC BY 4.0')).by, 'Asha');
  for (const l of ['CC0', 'Public domain', 'CC BY 2.0']) assert.ok(usable(page('Hotel', l)), l);
  assert.equal(usable(page('Nurse in ward', 'CC0', '')), null); assert.equal(usable(page('Sailor teaches nurses', 'CC0')), null);
  for (const l of ['CC BY-SA 4.0', 'CC BY-NC 2.0', 'CC BY-ND 2.0', 'GFDL', '']) assert.equal(usable(page('Hotel', l)), null, l);
  assert.equal(usable(page('Airplane engine fire', 'CC0')), null); assert.equal(usable(page('Nurse', 'CC0', '1942')), null);
});
test('pictures change when their words are spoken, and CC BY photos are credited', async () => {
  const s = own('पहिला यो सबै कुरा सुन्नुहोस्। जर्मनी जानुहोस्। अनि अन्तिममा नेपाल फर्किनुहोस्।');
  s.scenes[0].shots = [{ visual: { type: 'icons', names: ['bulb'] } }, { on: 'जर्मनी जानुहोस्', label: 'जर्मनी', visual: { type: 'photo', query: 'a' } }, { on: 'नेपाल', visual: { type: 'photo', query: 'b' } }];
  assert.deepEqual(wants(s).map((w) => w.key), ['0.1', '0.2']);
  const job = jobs.createJob({ question: 'परीक्षण भिडियो', own: true }), vt = voiceText(s), chars = [...vt.text].map((_, i) => [i / 10, (i + 1) / 10]);
  const at = (f) => jobs.jobFile(job.id, f);
  await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=64x64', '-frames:v', '1', at('x.jpg')]); fs.copyFileSync(at('x.jpg'), at('voice.mp3'));
  const clip = { id: 'wc1', photo: true, file: 'x.jpg', ratio: 1.5, by: 'Asha', license: 'CC BY 4.0', page: 'https://commons.wikimedia.org/x', query: 'a' };
  const t = buildTimeline(job, s, { ...vt, chars, duration: chars.length / 10 }, { '0.1': clip, '0.2': { query: 'b', missing: 'none' } });
  const i = vt.scenes[0].display.indexOf('जर्मनी');
  assert.ok(Math.abs(t.shots[1].from / 30 - (i / 10 + 0.15)) < 0.2, String(t.shots[1].from)); assert.equal(t.shots[1].title, 'जर्मनी');
  assert.equal(t.shots.reduce((n, x) => n + x.frames, 0), t.frames); assert.equal(t.shots[2].visual.type, 'scene'); assert.match(t.warnings.join(), /no picture for "b"/);
  assert.match(captionFor('instagram', s, { a: clip }), /Asha \(CC BY 4\.0\)/); assert.doesNotMatch(captionFor('instagram', s, { a: { ...clip, license: 'CC0' } }), /Asha/);
});
test('anything that is named is shown for real, in Nepali or English', async () => {
  const { appsIn, maybeApps, pickApp } = await import('../src/apps.js'), { soundsLike } = await import('../src/director.js');
  assert.deepEqual(appsIn('तपाईंको इसेवा र Khalti मा पैसा').map((x) => x.name), ['eSewa', 'Khalti']);
  assert.deepEqual(maybeApps('मैले Honda Activa र iPhone 17 किनें, OTP आयो।').map((x) => x.name), ['Honda Activa', 'iPhone 17']);
  assert.deepEqual(maybeApps('Have you seen the Eiffel Tower? People love Starlink.').filter((x) => !x.weak).map((x) => x.name), ['Eiffel Tower', 'Starlink']);
  assert.ok(soundsLike('होन्डा', 'Honda')); assert.ok(soundsLike('पोखरा', 'Pokhara')); assert.ok(!soundsLike('पानी', 'Water'));
  const app = (trackName, userRatingCount = 900) => ({ trackId: 1, trackName, userRatingCount });
  assert.equal(pickApp('Honda', 'Honda', [app('HondaLink')], false), null); assert.equal(pickApp('Pathao', 'Pathao', [app('Other'), app('Pathao: Ride')], true).title, 'Pathao: Ride');
  const s = await direct(own('आज Honda Activa को कुरा गरौँ।'), { find: async () => new Map(), real: async () => true });
  assert.deepEqual(validateScript(s), []); assert.equal(s.scenes[0].visual.name, 'Honda Activa');
  assert.deepEqual((await direct(own('मैले Honda Activa चलाएँ, अनि Yeti Airlines बाट फर्किएँ।'), { find: async () => new Map(), real: async () => true })).scenes[0].shots.map((x) => x.visual.name), ['Honda Activa', 'Yeti Airlines']);
  assert.ok((await direct(own('आज Honda Activa को कुरा गरौँ।'), { find: async () => new Map(), real: async () => false })).scenes.every((x) => x.visual.type !== 'app'));
});
test('pictures change with the words and quoted messages arrive on a phone', async () => {
  const text = 'सोच्नुहोस्, तपाईंलाई एउटा मेसेज आउँछ, "तपाईंले हजार रुपैयाँ जित्नुभयो, यहाँ क्लिक गर्नुहोस्" अनि त्यसपछि बैंकको खाता खाली हुन्छ र पैसा फिर्ता आउँदैन, त्यसैले मोबाइलमा सावधान रहनुहोस्।';
  const s = await direct(own(text), { find: async () => new Map(), real: async () => false });
  assert.ok(s.scenes[0].shots.length >= 3); assert.ok(s.scenes[0].shots.some((x) => x.visual.type === 'message'));
  assert.ok(lines(text).every((l) => l.end - l.i <= 62));
  const c = cuts({ from: 10, frames: 300, visual: { type: 'photo' } }); assert.equal(c.length, 2); assert.equal(c.reduce((n, x) => n + x.frames, 0), 300); assert.equal(cuts({ from: 0, frames: 200, visual: { type: 'photo' } }).length, 1);
  for (const x of s.scenes[0].shots.slice(1)) assert.ok(text.includes(x.on));
});
test('animation style uses drawn scenes only and can be turned back', async () => {
  const text = 'जर्मनी जाने सपना धेरैको हुन्छ। अस्पतालमा काम गर्नुहोस्।', off = { find: async () => new Map(), real: async () => false };
  const s = await direct(own(text), { ...off, style: 'animation' }); assert.deepEqual(validateScript(s), []); assert.deepEqual(wants(s), []);
  assert.deepEqual(wants(restyle(s, 'photos')).map((w) => w.query), wants(await direct(own(text), off)).map((w) => w.query));
});
test('changing the style of an older reel matches it to the words again', async () => {
  const j = p.startOwn({ text: 'जर्मनी जाने सपना धेरैको हुन्छ।' }); await p.idle(); assert.equal(jobs.getJob(j.id).matched, p.MATCHING);
  jobs.updateJob(j.id, { matched: undefined }); const f = jobs.jobFile(j.id, 'script.json'), s = readJSON(f);
  s.scenes[0].visual = { type: 'icons', names: ['bulb'] }; delete s.scenes[0].shots; fs.writeFileSync(f, JSON.stringify(s));
  p.act(j.id, 'style', { style: 'photos' }); await p.idle(); assert.equal(readJSON(f).scenes[0].visual.type, 'photo'); assert.equal(jobs.getJob(j.id).status, 'script_review');
});
test('your own picture replaces one, and only real pictures are accepted', async () => {
  const { receiveImage } = await import('../src/own.js'), job = jobs.createJob({ question: 'परीक्षण भिडियो', own: true });
  const good = path.join(tmp, 'g.png'), bad = path.join(tmp, 'b.png'); await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=300x200', '-frames:v', '1', good]); fs.writeFileSync(bad, 'no');
  const { image } = await receiveImage(job.id, good); assert.ok(fs.existsSync(jobs.jobFile(job.id, 'broll', `own${image}.jpg`)));
  await assert.rejects(receiveImage(job.id, bad), /not a picture/);
});
test('an unfinished visual is refused with a clear message', async () => {
  const j = p.startOwn({ text: 'जर्मनी जाने सपना धेरैको हुन्छ।' }); await p.idle();
  const s = readJSON(jobs.jobFile(j.id, 'script.json')); assert.equal(s.scenes[0].visual.type, 'photo');
  s.scenes[0].shots.push({ on: '', visual: { type: 'photo', query: '' } }); assert.throws(() => p.act(j.id, 'edit_script', { script: s }), /say what to show/);
  s.scenes[0].shots[1] = { on: 'सपना', visual: { type: 'diagram', style: 'bars', data: [{ label: '2020', value: 1 }, { label: '2024', value: 3 }], unit: '' } }; p.act(j.id, 'edit_script', { script: s });
  const kept = readJSON(jobs.jobFile(j.id, 'script.json')); kept.cover.title = '"Where the world\'s highest mountains and'; fs.writeFileSync(jobs.jobFile(j.id, 'script.json'), JSON.stringify(kept));
  p.act(j.id, 'match_visuals'); await p.idle(); assert.equal(jobs.getJob(j.id).status, 'script_review');
  assert.equal(readJSON(jobs.jobFile(j.id, 'script.json')).cover.title, "Where the world's highest mountains");
});
test('every caption that is posted or sent carries the photo credits', () => {
  for (const f of ['bot', 'instagram', 'pack', 'dashboard']) for (const [call] of fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').matchAll(/(?<!function )captionFor\(.*/g)) assert.match(call, /broll\.json|clips/, f);
});
