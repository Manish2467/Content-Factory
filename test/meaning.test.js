import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.CF_NO_DOTENV = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-en-'));
process.env.CF_OUTPUT_DIR = path.join(tmp, 'out'); process.env.CF_STATE_DIR = path.join(tmp, 'state');
test.after(() => fs.rmSync(tmp, { recursive: true }));
const { direct, fromVoice } = await import('../src/director.js');
const { hiddenEnglish } = await import('../src/meaning.js');
const { conceptFor } = await import('../src/lexicon.js');
const { createJob, jobFile, updateJob } = await import('../src/jobs.js');
const own = (...t) => ({ source: 'own', scenes: t.map((narration) => ({ narration, on_screen: 'x', visual: { type: 'icons', names: ['bulb'] } })), cover: { title: 'x' } });
const off = { style: 'photos', find: async () => new Map(), things: async () => new Map(), real: async () => false };

test('a borrowed word is understood from the recording, and the words of the script stay as they are', async () => {
  const text = 'आज हामी क्याङ्गरु हेर्न जाँदैछौं।', english = [{ from: 0, to: 4, text: 'Today we are going to see a kangaroo.' }];
  const without = await direct(own(text), off), s = await direct(own(text), { ...off, english });
  assert.doesNotMatch(JSON.stringify(without), /kangaroo/i); assert.match(JSON.stringify(s.scenes[0].shots), /kangaroo/i);
  assert.equal(s.scenes[0].narration, text); assert.equal(s.scenes[0].on_screen, 'x');
  assert.doesNotMatch(JSON.stringify(s), /going to see/);
});
test('what the recording was misheard as never becomes a picture', async () => {
  const at = (text) => [{ from: 0, to: 5, text }];
  for (const [ne, en] of [['यो सौन्दर्य राम्रो छ।', 'This country is good.'], ['उनले भन्दै गए।', 'He opened it.'], ['पहिले यो गर्नुहोस्।', 'Apply this.'], ['स्वस्थ बोसोले ऊर्जा दिन्छ।', 'Healthy bones give energy.'], ['पुष्टि भयो।', 'It must be.'], ['बिहान हिँड्दा मुटु बलियो हुन्छ।', 'If you walk in the forest you will get fat.']]) assert.equal(fromVoice([ne], at(en)).size, 0, ne);
  // jaggery was heard as a knife
  const s = await direct(own('चाकुले शरीरलाई ऊर्जा दिन्छ।'), { ...off, english: at('Knives give energy to the body.') }); assert.doesNotMatch(JSON.stringify(s), /knife|knives/i); assert.equal(conceptFor('चाकुले').en, 'Jaggery');
  // the right word, but said a minute later
  assert.equal(fromVoice(['क्याङ्गरु आयो। '.padEnd(400, 'यो राम्रो छ। ')], [{ from: 0, to: 60, text: 'x'.repeat(5) }, { from: 60, to: 70, text: 'A kangaroo.' }]).size, 0);
  assert.equal(fromVoice(['क्याङ्गरु'], []).size, 0);
});
test('a recording is read once, also for several styles, and nothing breaks without it', async () => {
  let heard = 0; const listen = async () => { heard++; return [{ from: 0, to: 2, text: 'Hello' }]; }, yes = () => true;
  const make = (set) => { const j = createJob({ question: 'पहिलो भिडियो', own: true, ...(set && { set }) }); fs.writeFileSync(jobFile(j.id, 'own-audio.mp3'), 'same'); return set ? updateJob(j.id, { set }) ?? { ...j, set } : j; };
  const a = make('s1'); await hiddenEnglish(a, listen, yes); await hiddenEnglish(a, listen, yes); await hiddenEnglish(make('s1'), listen, yes); assert.equal(heard, 1);
  fs.writeFileSync(jobFile(a.id, 'own-audio.mp3'), 'another recording'); await hiddenEnglish(a, listen, yes); assert.equal(heard, 2);
  assert.deepEqual(await hiddenEnglish(make(), async () => { throw new Error('no'); }, yes), []); assert.deepEqual(await hiddenEnglish(make(), listen, () => false), []);
  assert.deepEqual(await hiddenEnglish(createJob({ question: 'अर्को भिडियो', own: true }), listen, yes), []); assert.equal(heard, 2);
});
test('words found missing in real scripts are known', () => {
  for (const [ne, en] of [['जनसंख्याको', 'Population'], ['घाँटीमा', 'Throat'], ['वृद्धवृद्धालाई', 'Elderly'], ['बुढीऔँलाले', 'Hands'], ['बसाइँसराइका', 'Migration'], ['खेलौनाबाट', 'Toys'], ['जन्मदर', 'Birth'], ['पसिना', 'Sweat']]) assert.equal(conceptFor(ne)?.en, en, ne);
});
test('iron in food is not a clothes iron', async () => {
  const name = async (t) => JSON.stringify((await direct(own(t), off)).scenes[0].shots);
  assert.match(await name('यसमा आइरन र क्याल्सियम पाइन्छ।'), /spinach/i); assert.doesNotMatch(await name('आइरनले रगत बनाउन मद्दत गर्छ।'), /iron(?!-)|इस्त्री/i);
  assert.doesNotMatch(await name('लुगामा आइरन लगाउनुहोस्।'), /spinach/i);
});
