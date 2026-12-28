import test from 'node:test';
import assert from 'node:assert/strict';
import { bookOf, namebook, namesIn } from '../src/namebook.js';
import { direct } from '../src/director.js';
import { restyle } from '../src/animations.js';
import { wants } from '../src/script.js';

const names = (t) => namesIn(t).map((n) => n.name);
const has = (t, ...want) => { const got = names(t); for (const w of want) assert.ok(got.includes(w), `${w} in "${t}": ${got.join(', ') || 'nothing'}`); };
const scene = (narration) => direct({ scenes: [{ narration, visual: { type: 'icons', items: [] } }] }, { style: 'photos', real: async () => false, things: async () => new Map() });

test('the name book holds Nepal, and no politics or flags of other countries', () => {
  const { list } = namebook(), count = (f) => list.filter(f).length;
  assert.ok(list.length > 5000, `${list.length} names`);
  assert.ok(count((e) => e.kind === 'person' && e.np) > 300); assert.ok(count((e) => e.flag) >= 5);
  assert.ok(count((e) => e.kind === 'party') > 15); assert.ok(count((e) => e.kind === 'culture') > 150);
  for (const n of ['Donald Trump', 'Narendra Modi', 'Xi Jinping', 'Vladimir Putin', 'Barack Obama', 'Adolf Hitler', 'Elizabeth II', 'Bharatiya Janata Party', 'Democratic Party', 'Japan', 'India', 'Flag of Japan', 'Flag of India']) assert.equal(bookOf(n), null, n);
  for (const e of list) if (e.flag || e.kind === 'party') assert.ok(e.np || /nepal/i.test(e.about), `${e.en} is not of Nepal`);
  for (const e of list) for (const k of ['pic', 'logo', 'flag']) if (e[k]) assert.ok(e[k].file && e[k].license && e[k].by, e.en);
});
test('people, parties, dress, food and places are known by the names people use', () => {
  has('केपी शर्मा ओली र पुष्पकमल दाहाल प्रचण्डले भेटघाट गरे।', 'K. P. Sharma Oli', 'Pushpa Kamal Dahal');
  has('नेपाली कांग्रेस, एमाले र रास्वपाले चुनाव लडे।', 'Nepali Congress', 'Communist Party of Nepal (Unified Marxist–Leninist)', 'Rastriya Swatantra Party');
  has('दौरा सुरुवाल र ढाका टोपी लगाउनुहोस्।', 'Daura-Suruwal', 'Dhaka topi');
  has('लियोनेल मेस्सी महान् खेलाडी हुन्।', 'Lionel Messi');
  has('Balendra Shah met Gagan Thapa.', 'Balendra Shah', 'Gagan Kumar Thapa');
});
test('a flag belongs to every party in the list before the word, and other countries get none', () => {
  assert.deepEqual(names('नेपाली कांग्रेस र राप्रपाको झण्डा हेर्नुहोस्।').map((n) => n.replace(/^Logo/, 'Flag')), ['Flag of Nepali Congress', 'Flag of Rastriya Prajatantra Party']);
  assert.deepEqual(names('नेपालको झण्डा राम्रो छ।'), ['Flag of Nepal']);
  assert.deepEqual(names('जापान, अमेरिका र भारतको झण्डा हेर्नुहोस्।'), []);
  assert.equal(bookOf('Flag of Nepal').view, 'flag');
});
test('only the surname, after the full name, is still the same person', () => {
  assert.deepEqual(namesIn('मेस्सीले गोल गरे।', 'लियोनेल मेस्सी आए। मेस्सीले गोल गरे।').map((n) => n.name), ['Lionel Messi']);
});
test('ordinary words and namesakes are no names', () => {
  for (const t of ['मेरो साथी सुनिल थापा बैंकमा काम गर्छ।', 'राम र सीता बजार गए। हरि घर फर्कियो।', 'अदुवा, लसुन र बेसारले रुघाखोकी ठीक हुन्छ।', 'बिहान उठेर तातो पानी पिउनुहोस्, शरीर स्वस्थ रहन्छ।', 'प्रकाश र आशा जीवनमा चाहिन्छ।', 'ओलीले आज तरकारी किने।', 'Put your trust in a good plan and drink water every day.']) assert.deepEqual(names(t), [], t);
});
test('names said as a quick list share the screen, each with its own picture, also in an animation', async () => {
  const s = await scene('नेपाली कांग्रेस, एमाले र रास्वपा ठूला पार्टी हुन्।'), v = s.scenes[0].visual;
  assert.equal(v.type, 'photos'); assert.deepEqual(v.items.map((t) => t.name), ['Nepali Congress', 'Communist Party of Nepal (Unified Marxist–Leninist)', 'Rastriya Swatantra Party']);
  assert.ok(wants(s).every((w) => w.kind === 'app'));
  assert.equal(restyle(s, 'animation').scenes[0].visual.type, 'photos');
});
test('leaders, parties and flags of other countries are not looked up elsewhere either', async () => {
  const { foreignPolitics } = await import('../src/context.js'), { ideas } = await import('../src/director.js');
  for (const [t, a] of [['Donald Trump', 'President of the United States (2017–2021, 2025–present)'], ['Narendra Modi', 'Prime Minister of India since 2014'], ['Bharatiya Janata Party', 'Political party in India'], ['Flag of Japan', 'National flag'], ['Elizabeth II', 'Queen of the United Kingdom from 1952 to 2022']]) assert.ok(foreignPolitics(t, a), t);
  for (const [t, a] of [['KP Sharma Oli', 'Prime Minister of Nepal'], ['Flag of Nepal', 'National flag'], ['Bill Gates', 'American businessman (born 1955)'], ['Burger King', 'American fast food chain'], ['The Crown', '2016 television series about Queen Elizabeth'], ['Lionel Messi', 'Argentine footballer (born 1987)']]) assert.ok(!foreignPolitics(t, a), t);
  const flag = (l, lang = 'ne') => ideas(l, lang).some((x) => /flag of Nepal/.test(JSON.stringify(x.visual)));
  for (const l of ['जापानको झण्डा सेतो र रातो छ।', 'जापान, अमेरिका र भारतको झण्डा हेर्नुहोस्।', 'फ्रान्सको राष्ट्रिय झण्डा तीन रङको छ।']) assert.ok(!flag(l), l);
  for (const l of ['नेपालको झण्डा हाम्रो गौरव हो।', 'हाम्रो झण्डा हेर्नुहोस्।', 'भारतमा नेपालको झण्डा फहरियो।']) assert.ok(flag(l), l);
  assert.ok(!flag('Look at the flag of Japan.', 'en')); assert.ok(flag('Look at the flag of Nepal.', 'en'));
});
