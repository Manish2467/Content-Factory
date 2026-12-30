// A video from a Telegram message. Telegram and the voice are pretend: nothing leaves this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
Object.assign(process.env, { CF_OUTPUT_DIR: path.join(tmp, 'out'), CF_STATE_DIR: path.join(tmp, 'state'), VOICE_DIR: path.join(tmp, 'voice'), TELEGRAM_BOT_TOKEN: 'test', TELEGRAM_CHAT_ID: '42' });
const { pythonIn } = await import('../src/platform.js'), put = (f, t = 'x') => { f = path.join(tmp, 'voice', f); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
for (const f of ['model/podvoices_ema.pt', 'model/vocab.txt', 'src/swar/pipeline/clone.py', 'hf/x', 'env/all-parts-are-in.txt', path.relative(path.join(tmp, 'voice'), pythonIn(path.join(tmp, 'voice/env')))]) put(f);
for (const v of ['maya', 'aarav']) put(`model/presets/${v}/voice.json`, JSON.stringify({ prompts: [{ wav: 'a.wav', text: 'नमस्ते', speed: 1 }] }));
const { handle, isScript } = await import('../src/bot.js'), { idle } = await import('../src/pipeline.js'), { listJobs } = await import('../src/jobs.js'), { saveProfile } = await import('../src/profiles.js');
const real = globalThis.fetch, calls = []; let n = 0;
globalThis.fetch = async (u, i) => { calls.push({ method: String(u).split('/').at(-1), ...(typeof i.body === 'string' ? JSON.parse(i.body) : {}) }); return new Response(JSON.stringify({ ok: true, result: { message_id: ++n } })); };
test.after(() => { globalThis.fetch = real; fs.rmSync(tmp, { recursive: true, force: true }); });
const chat = { id: 42 }, say = (text) => handle({ message: { chat, text, message_id: ++n } }), said = () => calls.findLast((c) => c.text), keys = () => (said().reply_markup?.inline_keyboard ?? []).flat();
const tap = (re, from = keys()) => { const b = from.find((x) => re.test(x.text)); assert.ok(b, `no button ${re}`); return handle({ callback_query: { id: '1', data: b.callback_data, message: { chat, message_id: 7 } } }); };
const script = '[Curious, energetic tone. Start with a strong hook.]\nके तपाईंलाई थाहा छ, पानी किन चाहिन्छ? शरीरले पानी गुमाउँछ।\nSource: WHO';

test('a script is told from a question', () => { assert.ok(isScript(script)); assert.ok(isScript('पहिलो कुरा। दोस्रो कुरा।')); assert.ok(!isScript('How does a QR payment work?')); });
test('a message becomes a video: business, voice, style, and one video for a double tap', async () => {
  saveProfile({ name: 'Second shop' });
  await say(script); assert.match(said().text, /Which business/); assert.match(said().text, /curious, excited tone/); assert.match(said().text, /Sources: 1/);
  await tap(/Second shop/); assert.equal(calls.at(-1).method, 'editMessageText'); assert.match(said().text, /Which style/); assert.ok(keys().every((b) => Buffer.byteLength(b.callback_data) <= 64));
  await tap(/Change voice/); await tap(/Aarav/); assert.match(said().text, /Voice: <b>Aarav/);
  const styles = keys(); await tap(/Stick figure/, styles); await tap(/Stick figure/, styles); assert.match(said().text, /used already/);
  const [job, ...more] = listJobs(); assert.equal(more.length, 0); assert.equal(job.style, 'stick'); assert.equal(job.speak, 'aarav'); assert.ok(job.phone); assert.equal(job.kit.name, 'Second shop'); assert.equal(job.refs[0].name, 'WHO'); assert.doesNotMatch(job.question, /Curious|WHO/);
  await idle(); await say(script); assert.match(said().text, /Second shop[\s\S]*Aarav/, 'the last choices are kept'); await tap(/Cancel/); assert.match(said().text, /Cancelled/); assert.equal(listJobs().length, 1);
});
test('the look of the words is chosen on the phone and remembered', async () => {
  const made = listJobs().length; await say(script); await tap(/How the words look/); assert.ok(keys().every((b) => Buffer.byteLength(b.callback_data) <= 64)); await tap(/Punch/); assert.match(said().text, /Punch/); await tap(/Stick figure/);
  assert.equal(listJobs().length, made + 1); assert.ok(listJobs().some((j) => j.captionLook === 'punch')); await idle();
  await say(script); assert.match(said().text, /Punch/, 'the last look is kept'); await tap(/How the words look/); await tap(/own/); assert.doesNotMatch(said().text, /Punch/); await tap(/Cancel/);
});
test('what cannot be made is said at once', async () => {
  await say('Привет, друзья. Это сценарий для видео.'); assert.match(said().text, /Nepali and English/); await say('नमस्ते'); assert.match(said().text, /too short/); await say('How does it work?'); assert.match(said().text, /Send me the script/); assert.equal(listJobs().length, 2);
  await handle({ callback_query: { id: '1', data: 'd:zz:style=stick', message: { chat, message_id: 7 } } }); assert.match(said().text, /used already/);
  const before = calls.length; await handle({ message: { chat: { id: 99 }, text: script } }); assert.equal(calls.length, before, 'a stranger gets nothing');
});
