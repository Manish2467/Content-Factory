import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-folders-')); Object.assign(process.env, { CF_NO_DOTENV: '1', CF_OUTPUT_DIR: path.join(tmp, 'out'), CF_STATE_DIR: path.join(tmp, 'state') });
const p = await import('../src/profiles.js'), jobs = await import('../src/jobs.js'), shelf = await import('../src/shelf.js'), pipe = await import('../src/pipeline.js');
const { reachLines, writeCaptions } = await import('../src/caption.js'), { startDashboard } = await import('../src/dashboard.js');
const put = (question, patch = {}) => { const j = jobs.createJob({ question, own: true }); return jobs.updateJob(j.id, { status: 'final_review', ...patch }); };
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const health = p.saveProfile({ name: '@HealthSphere', phone: '9800000000', place: 'New Road, Kathmandu', end: true });
test('a video is in the folder it was made in, and an older one is placed by its name', () => {
  assert.equal(p.folderOf({ biz: health.id, brand: 'x' }), health.id);
  assert.equal(p.folderOf({ brand: '@healthsphere', kit: { id: 'main' } }), health.id, 'the name on it counts more than an old setting');
  for (const j of [{}, { brand: '' }, { brand: '@someone' }, { biz: 'gone' }]) assert.equal(p.folderOf(j), 'main');
  assert.equal(p.folderOf({ brand: '@Health_Sphere_Official' }), health.id);
});
test('wrong folder details are refused', () => {
  assert.throws(() => p.saveProfile({ name: 'X', phone: '1'.repeat(41) }), /phone number/); assert.throws(() => p.saveProfile({ name: 'X', place: 'a'.repeat(61) }), /location/);
});
test('a video takes what its folder says when it is made again, but keeps a name typed by hand', () => {
  const job = put('first health video', { biz: health.id }), kit = p.useProfile(job.id, health.id); jobs.updateJob(job.id, { kit, brand: kit.name });
  assert.equal(p.outOfDate(jobs.getJob(job.id)), false);
  p.saveProfile({ ...health, phone: '9811111111' }); assert.equal(p.outOfDate(jobs.getJob(job.id)), true);
  assert.equal(p.refreshKit(job.id).kit.phone, '9811111111'); assert.equal(p.outOfDate(jobs.getJob(job.id)), false);
  jobs.updateJob(job.id, { brand: 'By Hand' }); assert.equal(p.refreshKit(job.id).brand, 'By Hand');
  const old = put('a video with no business'); assert.equal(p.refreshKit(old.id).kit, undefined);
  const t = p.dressUp(jobs.getJob(job.id), { fps: 30, frames: 300, shots: [{ from: 0, frames: 300 }] }); assert.equal(t.end.phone, '9811111111'); assert.equal(t.end.place, 'New Road, Kathmandu'); assert.equal(t.frames, 408);
});
test('a finished video can move to another folder without being made again', () => {
  const j = put('moving video', { status: 'posted' }); assert.equal(p.folderOf(j), 'main');
  pipe.act(j.id, 'move', { profile: health.id }); const now = jobs.getJob(j.id); assert.equal(now.biz, health.id); assert.equal(now.status, 'posted'); assert.equal(now.kit, undefined);
  assert.throws(() => pipe.act(j.id, 'move', { profile: 'nope' }), /Choose a business/);
});
test('the phone number and location go under the post', () => {
  assert.equal(reachLines({ phone: '98', contact: 'shop.com', place: 'Thamel' }, 'en'), '📞 Contact: 98, shop.com\n📍 Location: Thamel'); assert.equal(reachLines(null, 'en'), ''); assert.match(reachLines({ place: 'Thamel' }, 'ne'), /ठेगाना: Thamel/);
  const c = writeCaptions({ texts: ['Do you sleep badly?', 'Keep your phone out of the bedroom at night.'], title: 'x', lang: 'en', kit: { phone: '98', place: 'Thamel' } }); assert.match(c.youtube, /📞 Contact: 98\n📍 Location: Thamel/); assert.doesNotMatch(c.tiktok, /📞/);
});
test('search looks at the title, the words said, and what a word means', () => {
  const j = put('winter tea'); fs.writeFileSync(jobs.jobFile(j.id, 'script.json'), JSON.stringify({ title: 'Winter tea', scenes: [{ narration: 'अदुवा चिया पिउनुहोस्।' }] }));
  for (const q of ['winter', 'WINTER tea', 'अदुवा', 'adhuwa', 'ginger']) assert.deepEqual(shelf.findVideos(q), [j.id], q);
  for (const q of ['', '  ', '?!', 'winter kangaroo']) assert.deepEqual(shelf.findVideos(q), [], q);
});
test('a deleted video can be put back, and goes for good after 30 days', () => {
  const j = put('please delete me'), n = jobs.listJobs().length;
  assert.throws(() => shelf.deleteVideo(j.id, true), /being worked on/); jobs.updateJob(j.id, { status: 'producing' }); assert.throws(() => shelf.deleteVideo(j.id), /being worked on/); jobs.updateJob(j.id, { status: 'final_review' });
  shelf.deleteVideo(j.id); assert.equal(jobs.listJobs().length, n - 1); assert.deepEqual(shelf.listDeleted().map((x) => x.id), [j.id]); assert.notEqual(jobs.newId('please delete me'), j.id, 'its name is not used again meanwhile');
  shelf.restoreVideo(j.id); assert.equal(jobs.getJob(j.id).deletedAt, undefined); assert.equal(jobs.listJobs().length, n); assert.throws(() => shelf.restoreVideo(j.id), /no longer/);
  shelf.deleteVideo(j.id); shelf.emptyOld(Date.now() + 29 * 864e5); assert.equal(shelf.listDeleted().length, 1); shelf.emptyOld(Date.now() + 31 * 864e5); assert.equal(shelf.listDeleted().length, 0);
  for (const id of ['../../etc', '.deleted', 'x']) for (const f of [shelf.deleteVideo, shelf.restoreVideo, shelf.eraseVideo]) assert.throws(() => f(id));
});
test('folders, search and delete work through the dashboard, for this page only', async () => {
  const server = await startDashboard(0), port = server.address().port, base = `http://127.0.0.1:${port}`, j = put('through the page', { biz: health.id });
  try {
    const post = (u, headers = {}) => fetch(base + u, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...headers }, body: '{}' }), state = async () => (await fetch(`${base}/api/state`)).json();
    assert.equal((await state()).jobs.find((x) => x.id === j.id).biz, health.id); assert.deepEqual(await (await fetch(`${base}/api/find?q=through`)).json(), [j.id]);
    assert.equal((await post(`/api/jobs/${j.id}/delete`, { origin: 'https://evil.example' })).status, 403); assert.ok((await state()).jobs.some((x) => x.id === j.id));
    assert.equal((await post(`/api/jobs/${j.id}/delete`)).status, 200); const s = await state(); assert.ok(!s.jobs.some((x) => x.id === j.id)); assert.equal(s.deleted[0].biz, health.id);
    assert.equal((await post(`/api/deleted/${j.id}/restore`)).status, 200); assert.ok((await state()).jobs.some((x) => x.id === j.id));
  } finally { server.closeAllConnections?.(); server.close(); }
});
test('the page opens on the businesses, and shows only the videos of the one chosen', () => {
  const page = fs.readFileSync(new URL('../dashboard/index.html', import.meta.url), 'utf8');
  assert.match(page, /<main id="bizView"/); assert.match(page, /<div id="homeView" hidden>/); assert.match(page, /ourJobs = \(\) => state\.jobs\.filter\(\(j\) => j\.biz === pickedBiz\)/);
  assert.doesNotMatch(page, /Name on the video/);
});
