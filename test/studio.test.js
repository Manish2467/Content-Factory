import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
const { pieces, respell, doubtful, knownWords } = await import('../src/listen.js');
const b = await import('../src/profiles.js');
const { previewKey } = await import('../src/preview.js');
const { run } = await import('../src/util.js');
const { startDashboard } = await import('../src/dashboard.js');
const server = await startDashboard(0), base = `http://localhost:${server.address().port}`;
test.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); });
const post = (url, body, headers = {}) => fetch(base + url, { method: 'POST', headers: { origin: base, 'content-type': 'application/json', ...headers }, body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body) });

test('a recording is cut in the pauses and nothing is lost', () => {
  const cuts = pieces(46, [[9, 9.6], [12, 12.1], [21, 21.8], [33, 33.5]]);
  assert.equal(cuts[0][0], 0); assert.equal(cuts.at(-1)[1], 46);
  cuts.forEach(([from, to], i) => { assert.ok(to > from && to - from <= 24); if (i) assert.equal(from, cuts[i - 1][1]); });
  assert.ok(cuts.slice(0, -1).every(([, to]) => [9.3, 12.05, 21.4, 33.25].some((m) => Math.abs(m - to) < 0.01)));
  const flat = pieces(100, []); assert.equal(flat.at(-1)[1], 100); assert.ok(flat.every(([x, y]) => y - x <= 24));
  assert.deepEqual(pieces(4, []), [[0, 4]]);
});
test('misheard spelling is corrected, known words and punctuation stay', () => {
  const known = knownWords();
  const right = 'तपाईंको पैसा कहाँ गयो?'; assert.equal(respell(right, known), right);
  assert.match(respell('तपाइको पैसा', known), /^तपाईंको पैसा$/);
  assert.equal(respell('', known), '');
  assert.deepEqual(doubtful('तपाईंको पैसा झ्यम्पुङ्गा hello', known), ['झ्यम्पुङ्गा']);
});
test('there is always one business, and wrong details are refused', () => {
  assert.equal(b.listProfiles().length, 1); assert.throws(() => b.removeProfile('main'), /at least one/);
  const p = b.saveProfile({ name: '@Himal_Cafe', color: '#ff7a1a', tags: 'Himal #Coffee, #Coffee', contact: 'Thamel', line: 'आजै आउनुहोस्', end: true });
  assert.deepEqual(p.tags, ['#Himal', '#Coffee']); assert.equal(b.listProfiles().length, 2);
  assert.throws(() => b.saveProfile({ name: '@himal_cafe' }), /already/); assert.throws(() => b.saveProfile({ name: ' ' }), /name/);
  assert.throws(() => b.saveProfile({ name: 'X', color: 'red;}' }), /colour/); assert.throws(() => b.saveProfile({ name: 'X', logo: '../../etc' }), /logo/);
  assert.throws(() => b.saveProfile({ name: 'X', contact: 'a'.repeat(61) }), /60/); assert.throws(() => b.saveProfile({ id: 'gone', name: 'X' }), /no longer/);
  assert.equal(b.saveProfile({ ...p, line: 'नयाँ' }).id, p.id); assert.equal(b.listProfiles().length, 2);
  b.removeProfile(p.id); assert.equal(b.listProfiles().length, 1);
});
test('a video gets the colour and closing screen of its business', () => {
  const job = { id: 'r_2026_01_01_x', brand: '@Himal' }, dir = path.join(process.env.CF_OUTPUT_DIR, job.id); fs.mkdirSync(dir, { recursive: true });
  const plan = () => ({ fps: 30, frames: 300, shots: [{ from: 0, frames: 300 }] });
  assert.deepEqual(b.dressUp(job, plan()), plan());
  const t = b.dressUp({ ...job, kit: { name: '@Himal', color: '#ffee00', line: 'l', contact: 'c', end: true } }, plan());
  assert.deepEqual(t.brand, { accent: '#ffee00', on: '#0a0a0a' }); assert.equal(t.end.from, 300); assert.equal(t.frames, 384); assert.equal(t.end.name, 'Himal'); assert.equal(t.end.logo, null);
  assert.equal(b.dressUp({ ...job, kit: { name: 'x', color: '', end: false } }, plan()).frames, 300);
  assert.equal(b.inkOn('#08733a'), '#ffffff'); assert.equal(b.inkOn('#2ee67a'), '#0a0a0a');
});
test('the pictures shown are out of date once the script, name or business changes', () => {
  const s = { scenes: [{ say: 'a' }] }, j = { brand: 'x', kit: { name: 'x' } }, k = previewKey(j, s);
  assert.equal(previewKey(structuredClone(j), structuredClone(s)), k);
  for (const [job, script] of [[{ ...j, brand: 'y' }, s], [{ ...j, kit: { name: 'y' } }, s], [j, { scenes: [{ say: 'b' }] }]]) assert.notEqual(previewKey(job, script), k);
});
test('businesses and logos work through the dashboard, for this page only', async () => {
  const evil = { origin: 'https://evil.example' };
  for (const [u, body] of [['/api/profiles', { name: 'Evil' }], ['/api/profiles/main/remove', {}], ['/api/listen', { audio: 'x' }], ['/api/logo', 'x']]) assert.equal((await post(u, body, evil)).status, 403, u);
  assert.equal(b.listProfiles().length, 1);
  const png = path.join(tmp, 'logo.png'); await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=80x40', '-frames:v', '1', png]);
  const r = await post('/api/logo', fs.readFileSync(png), { 'content-type': 'application/octet-stream' }); assert.equal(r.status, 200); const { logo } = await r.json();
  const back = await fetch(`${base}/logo/${logo}`); assert.equal(back.status, 200); assert.match(back.headers.get('content-type'), /image\/png/); await back.arrayBuffer();
  assert.ok((await post('/api/logo', 'not a picture', { 'content-type': 'application/octet-stream' })).status >= 400);
  const saved = await (await post('/api/profiles', { name: '@New', logo })).json(); assert.equal(saved.logo, logo);
  const state = await (await fetch(`${base}/api/state`)).json(); assert.deepEqual(state.profiles.map((p) => p.name).slice(1), ['@New']); assert.equal(typeof state.canListen, 'boolean');
  assert.equal((await post(`/api/profiles/${saved.id}/remove`, {})).status, 200);
  for (const u of ['/logo/..%2fprofiles.json', '/media/r_2026_01_01_x/stills/..%2fjob.json', '/media/r_2026_01_01_x/stills/abc.jpg']) assert.ok((await fetch(base + u)).status >= 400, u);
  assert.ok((await post('/api/listen', { audio: '../../x' })).status >= 400);
});
test('the page has no outside files, and every element its code uses exists', () => {
  const page = fs.readFileSync(new URL('../dashboard/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /(?:src|href)="https?:|@import|url\(['"]?https?:/);
  const ids = new Set([...page.matchAll(/\bid[=:] ?["']([\w-]+)["']/g)].map((m) => m[1])); for (const m of page.matchAll(/f\('([\w-]+)',/g)) ids.add(m[1]);
  for (const m of page.matchAll(/time\('(\w+)',/g)) ids.add(`fix-${m[1]}`);
  for (const [, id] of page.matchAll(/\$\('#([\w-]+)'\)/g)) assert.ok(ids.has(id), `#${id}`);
});
test('light and dark can be chosen from every page, and the choice is remembered', () => {
  const page = fs.readFileSync(new URL('../dashboard/index.html', import.meta.url), 'utf8'), head = page.slice(page.indexOf('<header>'), page.indexOf('</header>'));
  for (const t of ['light', 'dark']) assert.match(head, new RegExp(`data-t="${t}" aria-pressed`));
  assert.match(page, /:root\[data-theme=dark\]\{/); assert.match(page, /localStorage\.setItem\('theme'/);
  for (const m of head.matchAll(/data-to="(\w+)"/g)) assert.ok(m[1] === 'make' || page.includes(`id="${m[1]}View"`) || page.includes(`id="${m[1]}sView"`) || page.includes(`id="${m[1]}"`), m[1]);
});

test('the first page is in English and has no microphone', () => {
  const page = fs.readFileSync(new URL('../dashboard/index.html', import.meta.url), 'utf8'), home = page.slice(page.indexOf('<body>'), page.indexOf('<script>', page.indexOf('<body>')));
  assert.doesNotMatch(home, /[\u0900-\u097f]/); assert.doesNotMatch(home, /id="mic"|I will speak/); assert.match(home, /Upload audio \+ script/); assert.match(page, /No script yet\?/);
});
