import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
process.env.TELEGRAM_BOT_TOKEN = 'test'; process.env.TELEGRAM_CHAT_ID = '42';
const { startDashboard } = await import('../src/dashboard.js');
const { handle, allowed, split } = await import('../src/bot.js');
const server = await startDashboard(0); const port = server.address().port;
test.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); });
const ask = (method, url, headers = {}, body = '') => new Promise((ok) => {
  const r = http.request({ port, host: '127.0.0.1', method, path: url, headers: { host: `localhost:${port}`, ...headers } }, (res) => { let t = ''; res.on('data', (d) => (t += d)); res.on('end', () => ok({ code: res.statusCode, text: t })); });
  r.end(body);
});
const json = { 'content-type': 'application/json' };

test('the dashboard answers this computer only', async () => {
  assert.equal(server.address().address, '127.0.0.1');
  assert.equal((await ask('GET', '/api/state')).code, 200);
  assert.equal((await ask('GET', '/api/state', { host: 'evil.example' })).code, 403);
  assert.equal((await ask('GET', '/api/state', { 'sec-fetch-site': 'cross-site' })).code, 403);
});
test('other websites cannot start or change reels', async () => {
  for (const h of [{ ...json, origin: 'https://evil.example' }, json, { origin: `http://localhost:${port}`, 'content-type': 'text/plain' }]) assert.equal((await ask('POST', '/api/jobs', h, '{"question":"Would this cost money?"}')).code, 403);
});
test('files outside a reel cannot be read', async () => {
  for (const u of ['/media/..%2f..%2f/reel.mp4', '/media/r_2026_01_01_x/job.json', '/font/..%2fpackage.json', '/.env', '/api/jobs/..%2f..']) { const r = await ask('GET', u); assert.ok(r.code >= 400, `${u} ${r.code}`); assert.doesNotMatch(r.text, /API_KEY/); }
});
test('secrets never reach the dashboard page', async () => assert.doesNotMatch((await ask('GET', '/api/state')).text, /"test"|TELEGRAM_BOT_TOKEN/));

test('only the owner can use the bot', async () => {
  assert.ok(allowed(42)); assert.ok(!allowed(43)); assert.ok(!allowed(undefined, '')); assert.ok(!allowed('', ''));
  const calls = []; const real = globalThis.fetch;
  globalThis.fetch = async (u, i) => { calls.push([u, i.body]); return new Response('{"ok":true,"result":{}}'); };
  try {
    await handle({ message: { chat: { id: 99 }, text: 'Make me a free video please' } });
    await handle({ callback_query: { id: '1', data: 'approve_script:r_2026_01_01_x', message: { chat: { id: 99 } } } });
    assert.equal(calls.length, 0);
    await handle({ message: { chat: { id: 42 }, text: '/bank' } });
    assert.equal(calls.length, 1); assert.match(calls[0][1], /questions left/);
  } finally { globalThis.fetch = real; }
});
test('long messages are split under the Telegram limit', () => assert.ok(split(Array(500).fill('नमस्ते संसार, यो लामो लाइन हो').join('\n')).every((p) => p.length <= 4096)));
