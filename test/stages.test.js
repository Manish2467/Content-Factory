import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
Object.assign(process.env, { CF_NO_DOTENV: '1', GEMINI_API_KEY: 'g', OPENAI_API_KEY: 'o', RESEARCH: 'off', ELEVENLABS_API_KEY: 'e', ELEVENLABS_VOICE_ID: 'v', ANTHROPIC_API_KEY: '', CLAUDE_PROVIDER: 'api', SCRIPT_PROVIDER: 'gemini', GEMINI_TIER: 'free', MONTHLY_BUDGET_USD: '5' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
const real = globalThis.fetch;
test.after(() => { globalThis.fetch = real; fs.rmSync(tmp, { recursive: true }); });
const { makeScript } = await import('../src/write.js');
const { makeVoice } = await import('../src/tts.js');
const jobs = await import('../src/jobs.js');
const usage = await import('../src/usage.js');
const { readJSON } = await import('../src/util.js');
const demo = JSON.parse(fs.readFileSync(new URL('../samples/demo-script.json', import.meta.url)));
const gem = (o) => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: typeof o === 'string' ? o : JSON.stringify(o) }] } }], usageMetadata: {} });
const oai = (n, problems) => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ scores: { accuracy: n, clarity: n }, problems }) }] }], usage: { input_tokens: 1000, output_tokens: 200 } });
const script = (answers) => { const seen = []; globalThis.fetch = async (url, init) => { seen.push({ url: String(url), body: JSON.parse(init.body) }); const a = answers.shift(); if (!a) throw new Error('unexpected call'); return Response.json(a); }; return seen; };

test('bad output is retried, must-fix problems are revised, and the final verdict is saved', async () => {
  const job = jobs.createJob({ question: demo.question });
  const seen = script([gem('sorry, no'), gem(demo), oai(6, [{ scene: 5, severity: 'must_fix', issue: 'unsupported number' }]), gem({ ...demo, title: 'Better title' }), oai(9, [])]);
  const s = await makeScript(job);
  assert.equal(s.title, 'Better title'); assert.equal(seen.length, 5);
  assert.match(seen[1].body.contents[0].parts[0].text, /rejected/); assert.match(seen[3].body.contents[0].parts[0].text, /unsupported number/);
  assert.doesNotMatch(seen[0].body.systemInstruction.parts[0].text, /\{\{(?!n:)/);
  const r = readJSON(jobs.jobFile(job.id, 'review.json'));
  assert.equal(r.score, 9); assert.match(r.problems[0], /No web research/); assert.ok(usage.summary(job.id).by.review > 0);
});
test('an unfixed low-confidence claim is shown to the owner', async () => {
  const weak = { ...demo, facts: [{ claim: 'QR reads minds', confidence: 'low', source: '' }] };
  script([gem(weak), oai(9, []), gem(weak), oai(9, []), gem(weak), oai(9, [])]);
  const job = jobs.createJob({ question: demo.question }); await makeScript(job);
  assert.match(readJSON(jobs.jobFile(job.id, 'review.json')).problems.join(), /QR reads minds/);
});
test('the voice request uses Nepali and is blocked by the cap before it is sent', async () => {
  const mp3 = path.join(tmp, 'a.mp3');
  const { run } = await import('../src/util.js'); await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=d=1', mp3]);
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, body: JSON.parse(init.body) }; const c = [...sent.body.text]; return Response.json({ audio_base64: fs.readFileSync(mp3).toString('base64'), alignment: { characters: c, character_start_times_seconds: c.map((_, i) => i / c.length), character_end_times_seconds: c.map((_, i) => (i + 1) / c.length) } }); };
  const job = jobs.createJob({ question: demo.question });
  const v = await makeVoice(job, demo);
  assert.equal(sent.body.language_code, 'ne'); assert.equal(sent.body.model_id, 'eleven_v4'); assert.match(sent.body.text, /तीस प्रतिशत/); assert.equal(v.kind, 'elevenlabs');
  process.env.MONTHLY_BUDGET_USD = '0.01'; sent = null;
  await assert.rejects(makeVoice(job, demo, { force: true }), /Monthly cap/); assert.equal(sent, null);
});
test('a topic is refused with a clear reason when nothing can research or write it', async () => {
  const { start } = await import('../src/pipeline.js');
  const { missingSetup } = await import('../src/llm.js');
  const keep = { ...process.env }; const before = jobs.listJobs().length;
  Object.assign(process.env, { RESEARCH: 'on', GEMINI_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', HOME: tmp });
  assert.throws(() => start({ question: 'How does rain form?' }), /research needs ANTHROPIC_API_KEY.*script writing needs GEMINI_API_KEY/);
  assert.equal(jobs.listJobs().length, before);
  Object.assign(process.env, { CLAUDE_PROVIDER: 'claude-code', SCRIPT_PROVIDER: 'claude-code' }); assert.deepEqual(missingSetup(), []);
  delete process.env.ANTHROPIC_AUTH_TOKEN; Object.assign(process.env, keep);
});
