import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state'); process.env.MONTHLY_BUDGET_USD = '1';
test.after(() => fs.rmSync(tmp, { recursive: true }));

const { validateScript, sanitizeScript, narrationLength } = await import('../src/script.js');
const usage = await import('../src/usage.js');
const jobs = await import('../src/jobs.js');
const { rank, ideas, find, loadBank, pillarWeights } = await import('../src/bank.js');
const demo = () => JSON.parse(fs.readFileSync(new URL('../samples/demo-script.json', import.meta.url)));

test('the demo script is valid', () => assert.deepEqual(validateScript(demo()), [], `length ${narrationLength(demo())}`));
test('bad scripts are explained', () => {
  const s = demo(); s.scenes[0].beat = 'answer'; s.scenes[1].narration = 'छोटो छ।'.repeat(60);
  const p = validateScript(s).join('\n');
  assert.match(p, /scene 1 must be "hook"/); assert.match(p, /characters; it must be/);
  const v = demo(); v.scenes[2].visual = { type: 'hologram' };
  assert.match(validateScript(v).join(), /visual/);
});
test('sentence endings follow the last word', () => {
  const s = demo(); s.scenes[0].narration = 'यो एउटा app।'; s.scenes[1].narration = 'यो राम्रो छ. रु. 500 लाग्छ.';
  const t = sanitizeScript(s);
  assert.equal(t.scenes[0].narration, 'यो एउटा app.'); assert.equal(t.scenes[1].narration, 'यो राम्रो छ। रु. 500 लाग्छ।');
});
test('the monthly cap stops paid work', () => {
  usage.assertBudget(0.9, 'voice'); usage.record('r', 'voice', 0.6);
  assert.throws(() => usage.assertBudget(0.5, 'voice'), usage.BudgetError);
  assert.equal(usage.summary('r').total, 0.6);
});
test('job ids are safe, unique and fit in a Telegram button', () => {
  const a = jobs.createJob({ question: 'Why do browsers use so much memory these days?' });
  const b = jobs.createJob({ question: 'Why do browsers use so much memory these days?' });
  const c = jobs.createJob({ question: 'मोबाइल किन तात्छ?' });
  assert.notEqual(a.id, b.id); for (const j of [a, b, c]) { assert.match(j.id, jobs.ID); assert.ok(j.id.length <= 44); }
  assert.throws(() => jobs.jobDir('../../etc')); assert.throws(() => jobs.createJob({ question: 'x' }));
});
test('topics avoid used questions, recent pillars and a second career reel', () => {
  const bank = loadBank(); const now = new Date();
  const j = (t, views) => ({ ...t, createdAt: now.toISOString(), views });
  const career = bank.find((t) => t.pillar === 'career');
  const left = rank({ bank, jobs: [j(career)], now });
  assert.ok(!left.some((t) => t.pillar === 'career'));
  assert.equal(new Set(ideas(3, { bank, jobs: [] }).map((t) => t.pillar)).size, 3);
  assert.match(find('qr', 1, { bank, jobs: [] })[0].question, /QR/);
  const w = pillarWeights([j({ pillar: 'a' }, 900), j({ pillar: 'b' }, 100), j({ pillar: 'b' }, 100)]);
  assert.ok(w.a > 1 && w.b < 1);
});
