import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
const s = await import('../src/skills.js');
const f = await import('../src/fixes.js');
const p = await import('../src/pipeline.js');
const { getJob, jobFile } = await import('../src/jobs.js');
const { writeJSON } = await import('../src/util.js');
const { startDashboard } = await import('../src/dashboard.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
const short = Object.keys(s.SKILLS).filter((id) => !s.SKILLS[id].finished);

test('all fifteen skills are in the list, each with a preview', () => {
  const list = s.skillList(), folders = fs.readdirSync(new URL('../skills/animation-skills/skills', import.meta.url)).filter((x) => !x.startsWith('.'));
  assert.equal(list.length, 15); assert.equal(short.length, 13); assert.deepEqual(folders.filter((x) => !list.some((y) => y.id === x)), ['zach-d-films']); // the engine that Zach 3D runs on
  for (const x of list) { assert.ok(fs.statSync(s.previewFile(x.id)).size > 20_000, x.id); assert.ok(x.finished || x.fields.length > 1); }
  assert.throws(() => s.previewFile('../.env'), /Choose a skill/); assert.throws(() => s.previewFile('constructor'), /Choose a skill/);
});

test('the first words of every skill make a page with nothing from outside', () => {
  for (const id of short) {
    const made = s.readSkill(id, s.startValues(id)), page = s.scenePage(id, made);
    assert.ok(made.seconds > 3 && made.seconds < 6, id); assert.ok(!page.includes('__SPEC__') && !page.includes('__DURATION__'), id);
    assert.ok(!/(?:src|href)="https?:|url\(['"]?https?:|from ['"]https?:/.test(page), id); assert.match(page, /mukta-devanagari/);
  }
});

test('inside a video, a scene makes room for the captions, and nowhere else', () => {
  for (const id of short) {
    const made = s.readSkill(id), plain = s.scenePage(id, made), moved = s.scenePage(id, { ...made, lifted: true }), a = s.prepareSkill(id, {}, 0), b = s.prepareSkill(id, {}, 0, true);
    assert.equal(plain !== moved, Boolean(s.SKILLS[id].lift), id); assert.equal(a.key !== b.key, Boolean(s.SKILLS[id].lift), id);
  }
});

test('Nepali words are kept whole, and counted as people count letters', () => {
  const { spec } = s.readSkill('graph', { label: '  नयाँ   विद्यार्थी ', final: '१,२५,०००', values: '१, २, ५', labels: 'असार, साउन, भदौ' });
  assert.equal(spec.label, 'नयाँ विद्यार्थी'); assert.equal(spec.final, 125000); assert.deepEqual(spec.values, [1, 2, 5]); assert.deepEqual(spec.labels, ['असार', 'साउन', 'भदौ']);
  assert.match(s.scenePage('graph', s.readSkill('graph', {})), /en-IN/); assert.match(s.scenePage('graph', s.readSkill('graph', { commas: 'en' })), /en-US/);
});

test('wrong words are explained, and a script cannot be slipped into a scene', () => {
  const bad = (id, v, why, hold) => assert.throws(() => s.readSkill(id, v, hold), why);
  bad('graph', { label: 'x'.repeat(31) }, /Title: use 30 letters/); bad('graph', { label: ' ' }, /write something/); bad('graph', { values: '5' }, /2 to 24 numbers/); bad('graph', { values: '1, 2', labels: 'a' }, /one for each number/);
  bad('map-route', { minutes: '2.5' }, /whole number/); bad('map-route', { accent: 'red;}' }, /choose a colour/); bad('roblox', { 'board.0': 'नमस्ते' }, /English letters/); bad('vox', { highlight: 'Nepal' }, /exactly as in the headline/);
  bad('anthropic', { worlds: ['ice'] }, /./); bad('stick-figure', {}, /finished video/); bad('nope', {}, /Choose a skill/); bad('graph', {}, /0 to 5 seconds/, 9);
  const page = s.scenePage('dan-koe', s.readSkill('dan-koe', { 'lines.0': '</script><b>$& $1' })); assert.ok(!page.includes('</script><b>')); assert.ok(page.includes('\\u003c/script>\\u003cb>$& $1') || page.includes('\\u003c/script'));
});

test('an opening clip is checked, and ends where a picture changes', () => {
  assert.equal(s.readUse(null), null); assert.equal(s.readUse({}), null);
  assert.deepEqual(s.readUse({ skill: 'dan-koe', values: { 'lines.0': 'एक', nonsense: 1 }, hold: '1' }), { skill: 'dan-koe', values: { 'lines.0': 'एक' }, hold: 1 });
  assert.throws(() => s.readUse({ skill: 'zach-3d-films' }), /finished video/);
  const at = (...x) => x.map((from) => ({ from }));
  assert.equal(s.openingEnd(at(0, 60, 130, 300), 120, 600), 130); assert.equal(s.openingEnd(at(0, 300), 120, 600), 120); assert.equal(s.openingEnd(at(0), 120, 90), 90);
});

test('a clip is made once for the same words, and an error can be tried again', async () => {
  let n = 0; const fake = (p, out, { onProgress }) => { n++; onProgress(50); if (n === 1) throw new Error('no browser'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, 'clip'); };
  const words = { 'lines.0': `test ${process.pid}` }, one = s.makeSkill('dan-koe', words, 0, { render: fake });
  await assert.rejects(one.work, /no browser/); assert.match(s.skillClips().making.find((x) => x.key === one.key).error, /Try again/);
  const two = s.makeSkill('dan-koe', words, 0, { render: fake }); await two.work; assert.equal(two.key, one.key); assert.ok(s.skillClips().clips.some((x) => x.key === two.key));
  await s.makeSkill('dan-koe', words, 0, { render: fake }).work; assert.equal(n, 2);
  s.removeSkillClip(two.key); assert.ok(!s.skillClips().clips.some((x) => x.key === two.key)); assert.throws(() => s.skillClip('../../../.env'), /No such clip/); assert.throws(() => s.sceneFile(two.key, ['..', 'x']), /No such file/);
});

test('a skill can be put on a line, and a new video keeps its opening', async () => {
  const raw = [{ from: '0:01', to: '0:04', kind: 'picture', visual: { type: 'skill', skill: 'graph', values: { label: 'बिक्री' }, hold: 0 } }], id = 'r_2026_01_01_abcdef12'; writeJSON(jobFile(id, 'timeline.json'), { fps: 30, frames: 600, shots: [{ from: 0, frames: 600, visual: { type: 'scene', name: 'nepal' } }], captions: [], sfx: [] });
  const read = f.readFixes(id, raw, 'k');
  assert.equal(read[0].visual.skill, 'graph'); assert.equal(read[0].visual.values.label, 'बिक्री'); assert.throws(() => f.readFixes(id, [{ ...raw[0], visual: { type: 'skill', skill: 'graph', values: { label: '' } } }], 'k'), /write something/);
  assert.throws(() => p.startOwn({ title: 'x', text: 'नमस्ते साथी। यो परीक्षण हो।', opening: { skill: 'graph', values: { final: 'x' } } }), /write a number/);
  const job = p.startOwn({ title: 'Opening test', text: 'नमस्ते साथी। यो एउटा परीक्षण हो।', style: 'animation', opening: { skill: 'minecraft', values: { 'lines.1': 'घर' } } });
  assert.equal(getJob(job.id).opening.skill, 'minecraft'); await p.idle();
});

test('the page can ask for the list, a live look, and only its own files', async () => {
  const server = await startDashboard(0);
  try {
    const home = `http://localhost:${server.address().port}`, ask = (u, b) => fetch(home + u, b && { method: 'POST', headers: { 'content-type': 'application/json', origin: home }, body: JSON.stringify(b) });
    assert.equal((await (await ask('/api/skills')).json()).skills.length, 15);
    const clip = await ask('/skill-preview/graph'); assert.equal(clip.headers.get('content-type'), 'video/mp4'); await clip.arrayBuffer();
    const look = await (await ask('/api/skill/look', { skill: 'minimalistic-graphics', values: { 'lines.0': 'सानो पाइला' }, hold: 1 })).json(), page = await ask(`/skill-scene/${look.key}/index.html`);
    assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'self'/); assert.match(await page.text(), /सानो पाइला/);
    assert.match((await ask('/')).headers.get('content-security-policy'), /frame-ancestors 'none'/);
    const wrong = await ask('/api/skill/look', { skill: 'graph', values: { label: '' } }); assert.equal(wrong.ok, false); assert.match((await wrong.json()).error, /Title: write something/);
    assert.equal((await ask(`/skill-scene/${look.key}/..%2f..%2findex.html`)).ok, false);
  } finally { server.closeAllConnections?.(); server.close(); }
});
