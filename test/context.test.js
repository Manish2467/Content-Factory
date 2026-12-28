// The meaning comes first: what a word means in its own script, then a picture that really shows it.
// Most cases here are real ones that once put a wrong photo in a video.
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
const { fits, kindOf, peopleIn, senseOf, shows, study, sentenceAt } = await import('../src/context.js');
const { direct, ideas } = await import('../src/director.js');
const { catsOf, usable } = await import('../src/photos.js');
const { suits, namedAfter, belongs } = await import('../src/pictures.js');
const { shotsOf, wants } = await import('../src/script.js');
const { readThings, lookThing } = await import('../src/apps.js');

const PAGES = { Zinc: 'Chemical element with atomic number 30 (Zn)', Noun: 'Part of speech that names an object or set of objects', Bastu: 'Village in the Lumbini Zone of central Nepal', Chakkar: 'Village development committee in Janakpur Zone, Nepal', Risk: 'Possibility of something bad happening', Carbon: 'Chemical element with atomic number 6 (C)', Hope: 'Optimistic state of mind', Ginger: 'Species of plant used as a spice', Israel: 'Country in West Asia', 'Dhyana in Hinduism': 'Term for contemplation and meditation in Hinduism', Pungmang: 'Curved horn instrument of Nepal', 'Honda Activa': 'Scooter produced by Honda' };
const own = (...t) => ({ source: 'own', scenes: t.map((narration) => ({ narration, on_screen: 'x', visual: { type: 'icons', names: ['bulb'] } })) });
const real = async (name, weak, said) => Boolean(PAGES[name] && fits({ title: name, about: PAGES[name] }, said));
const visuals = (s) => s.scenes.flatMap((x) => shotsOf(x)).flatMap((x) => x.visual.items ?? [x.visual]);
const shown = (s) => visuals(s).map((v) => v.name ?? v.query).join(' | ');
const find = (map) => async (list) => new Map(list.filter((w) => map[w]).map((w) => [w, map[w]]));

test('everyday words are not taken for things of the same name', async () => {
  const map = { जस्ता: 'Zinc', नाम: 'Noun', वस्तु: 'Bastu', चक्कर: 'Chakkar', जोखिम: 'Risk', कार्बन: 'Carbon', आशा: 'Hope', ध्यान: 'Dhyana in Hinduism', अपेक्षा: 'Hope' };
  const text = ['आगो लाग्न सक्ने वस्तुहरूबाट हिटर टाढा राख्नुहोस्, यसबाट दुर्घटना हुने जोखिम हुन्छ।', 'कार्बन मोनोअक्साइड नामको विषालु ग्यास निस्कन सक्छ।', 'चक्कर लाग्ने जस्ता लक्षण देखिएमा बाहिर जानुहोस्।', 'एउटा कुरामा विशेष ध्यान दिनुहोस्।'];
  for (const style of ['photos', '3d', 'animation', 'mix']) {
    const s = await direct(own(...text), { find: find(map), real, style });
    assert.doesNotMatch(shown(s), /Zinc|Noun|Bastu|Chakkar|Risk|Hope|Dhyana|\bCarbon\b/, `${style}: ${shown(s)}`);
    assert.ok(!wants(s).some((w) => w.kind === 'app'), style);
  }
});
test('the words around it decide between two meanings', () => {
  const at = (text, w) => senseOf(w, text, text.indexOf(w)), en = (text, w) => at(text, w)?.en ?? at(text, w);
  assert.equal(en('चक्कर लाग्ने हुन्छ', 'चक्कर'), 'Dizziness'); assert.equal(en('कार्बन मोनोअक्साइड', 'कार्बन'), 'Carbon monoxide');
  assert.equal(en('समस्या पर्दा फोन गर्नुहोस्', 'पर्दा'), null); assert.equal(en('हिटरलाई पर्दा र सिरकबाट टाढा', 'पर्दा'), undefined);
  assert.equal(en('यो कुरा सुन, अनि बुझ', 'सुन'), null); assert.equal(en('सुनको भाउ बढ्यो', 'सुनको'), undefined);
  assert.equal(en('हड्डीलाई बल दिन्छ', 'बल'), null); assert.equal(en('खेलाडीले बल हाने', 'बल'), undefined);
  assert.equal(en('open the river bank', 'bank'), 'River'); assert.equal(en('go to the bank today', 'bank'), undefined);
  assert.equal(en('जुलाई २०२६ मा', 'जुलाई'), null); assert.equal(en('यो भिडियो शेयर गर्नुहोस्', 'शेयर'), null); assert.equal(en('शेयर बजार बढ्यो', 'शेयर'), undefined);
  assert.equal(en('राम्रो भविष्य निर्माण गर्ने', 'निर्माण'), null); assert.equal(en('घर निर्माण गर्ने', 'निर्माण'), undefined);
  const list = (t) => ideas(t, 'ne').map((x) => x.concept?.en).filter(Boolean);
  assert.ok(!list('समस्या पर्दा डराउनु हुँदैन').includes('Curtain')); assert.ok(list('झ्यालको पर्दा बन्द गर्नुहोस्').includes('Curtain'));
});
test('a name inside a person is a person, not the thing', async () => {
  assert.deepEqual(peopleIn('सागर थापाले भने').map((p) => p.name), ['सागर थापा']);
  assert.deepEqual(peopleIn('राम बहादुर अधिकारी आए').map((p) => p.name), ['राम बहादुर अधिकारी']);
  assert.deepEqual(peopleIn('सरकारी अधिकारीले भने'), []); assert.deepEqual(peopleIn('नेपालको सागर कहाँ छ'), []);
  const s = study(['सागर थापा किसान हुन्।', 'सागर बिहानै उठ्छन्।']);
  assert.equal(s.people[1].length, 1, 'once named, the same word is the same person');
  assert.ok(!ideas('सागर बिहानै उठ्छन्।', 'ne', false, {}, s, 1).some((x) => x.concept?.en === 'Sea'));
  assert.ok(ideas('समुद्र र सागर हेर्न जाऔँ।', 'ne').some((x) => x.concept?.en === 'Sea'));
  const asked = []; await direct(own('Anita Sharma ले काम पाइन्। Anita खुसी छिन्।'), { find: find({}), real: async (n) => { asked.push(n); return false; } });
  assert.ok(!asked.includes('Anita') && !asked.includes('Sharma'), asked.join());
});
test('a page counts only when the script is about that kind of thing', () => {
  const page = (title, about) => ({ title, about }), ask = (p, sentence, word = p.title, more = {}) => fits(p, { word, sentence, study: study([sentence]), ...more });
  assert.equal(ask(page('Zinc', PAGES.Zinc), 'टाउको दुख्ने जस्ता लक्षण देखिन्छ'), false); assert.equal(ask(page('Zinc', PAGES.Zinc), 'Zinc is a metal used in batteries'), true);
  assert.equal(ask(page('Hope', 'Optimistic state of mind'), 'I hope you like it'), false); assert.equal(ask(page('Vacancy', '2007 film by Nimród Antal'), 'Vacancy को खबर'), false);
  assert.equal(ask(page('Ram Thapa', 'Nepalese politician (born 1960)'), 'Ram Thapa ले मोमो पसल खोले'), false); assert.equal(ask(page('Ram Thapa', 'Nepalese politician (born 1960)'), 'मन्त्री Ram Thapa ले चुनाव जिते'), true);
  assert.equal(ask(page('Sharma', 'Surname'), 'Sharma came'), false); assert.equal(ask(page('Israel', PAGES.Israel), 'इजरायलमा काम'), true);
  assert.equal(ask(page('Honda Activa', PAGES['Honda Activa']), 'आज Honda Activa को कुरा'), true); assert.equal(ask(page('Target', 'American retailer company'), 'हाम्रो Target ठूलो छ', 'Target', { shared: true }), false);
  assert.equal(ask(page('Lionel Messi', 'Argentine footballer (born 1987)'), 'Lionel Messi ले गोल हाने'), true);
  assert.equal(kindOf('Endocrine gland in the neck'), 'thing'); assert.equal(kindOf(''), 'nothing');
});
test('the last word of a sentence is looked up without its full stop', async () => {
  const asked = []; await direct(own('आज हामी हेर्छौँ पुङमाङ।'), { find: async (l) => { asked.push(...l); return new Map(); }, real }); assert.ok(asked.includes('पुङमाङ'), asked.join());
});
test('things that are really meant are still shown', async () => {
  const s = await direct(own('आज Honda Activa को कुरा गरौँ।', 'इसेवाबाट पैसा पठाउनुहोस्।', 'पुङमाङ बजाउने कला हराउँदै छ।'), { find: find({ पुङमाङ: 'Pungmang' }), real: async (n, w, said) => n === 'eSewa' || real(n, w, said) });
  for (const x of [/Honda Activa/, /eSewa/, /Pungmang/]) assert.match(shown(s), x);
});
test('a photo must show the thing, not only carry its name', () => {
  const none = [['Carbon', 'Carbon Barracks', ['Carbon Barracks']], ['Nein', 'John Nein at the 2025 Sundance Film Festival', ['John Nein']], ['Peanut', 'KZ Peanut Interview', ['Peanut (gamer)']], ['hope', 'Hope, Arkansas train station', ['Hope, Arkansas']], ['Gentle', 'The Gentle Barn rescued calf 9', []], ['organization', 'World Health Organization Flag', ['Flags of the World Health Organization']], ['Noun', 'Carl noun Gd photo in Beit Noun', ['Beit Noun']]];
  for (const [q, title, cats] of none.slice(0, 6)) assert.equal(shows(q, { title, cats }), 0, title);
  for (const [q, title, cats] of [['Ginger', 'Dried ginger shreds', ['Ginger (spice)']], ['Peanut', 'Boiled Peanuts', ['Boiled peanuts']], ['nurse stethoscope', 'Young nurse holding a stethoscope', []], ['snow Nepal', 'Mountains in snow, Chola Valley, Nepal', []], ['Kathmandu Nepal', 'Pashupatinath Temple, Kathmandu, Nepal', []]]) assert.ok(shows(q, { title, cats }) > 0, title);
  assert.equal(shows('Nepal police', { title: 'A bridge over the Bagmati River, Nepal', cats: ['Bridges in Kathmandu', 'Police buildings in Nepal'] }), 0); assert.ok(shows('Ginger', { title: 'Ingwer', cats: ['Ginger'] }) > 0);
  assert.deepEqual(catsOf('CC-Zero|Self-published work|Zingiber officinale|Taken with Canon EOS'), ['Zingiber officinale']);
  const page = { pageid: 1, title: 'File:Ginger root.jpg', imageinfo: [{ url: 'u', width: 2000, height: 1000, descriptionurl: 'd', extmetadata: { LicenseShortName: { value: 'CC0' }, DateTimeOriginal: { value: '2020' }, Categories: { value: 'CC-Zero|Ginger (spice)' } } }] };
  assert.deepEqual(usable(page).cats, ['Ginger (spice)']);
});
test('your own picture of a person is not used for everyone with that name', () => {
  const pic = (words, more = {}) => ({ id: 'a', file: 'x.jpg', words, tags: [['people', 0.8]], text: '', off: false, ...more }), job = study(['अनिता इजरायलमा केयरगिभरको जागिर खोज्दै छिन्। anita खुसी छिन्।']);
  assert.equal(suits(pic(['anita']), 'anita', '', job), 0); assert.equal(suits(pic(['anita']), 'अनिता', 'अनिता', job), 0); assert.ok(!namedAfter([pic(['anita'])], job)('anita'));
  assert.ok(suits(pic(['anita', 'Israel']), 'anita', '', study(['anita Israel मा काम गर्छिन्'])) > 0, 'another word of its name is in the script');
  assert.ok(suits(pic(['anita'], { told: true }), 'anita', '', job) > 0, 'its owner typed the words'); assert.ok(suits(pic(['anita']), 'anita') > 0, 'asked for by name');
  assert.ok(belongs(pic(['momo'], { tags: [['food', 0.9]] }), study(['मोमो मिठो छ']))); assert.ok(belongs(pic(['gundruk'], { tags: [] }), job));
});
test('photos of a named thing come from its own category and name it', async () => {
  const { photosOf } = await import('../src/photos.js'), { at } = await import('../src/config.js'), old = globalThis.fetch, asked = [], before = new Set(fs.existsSync(at('.cache/photos')) ? fs.readdirSync(at('.cache/photos')) : []);
  const page = (pageid, title, cats) => ({ pageid, index: pageid, title: `File:${title}.jpg`, imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', width: 2000, height: 1200, descriptionurl: 'd', extmetadata: { LicenseShortName: { value: 'CC0' }, DateTimeOriginal: { value: '2020' }, Categories: { value: cats } } }] });
  const text = (pages) => ({ headers: { get: () => null }, text: async () => JSON.stringify({ query: { pages } }) });
  globalThis.fetch = async (u) => { asked.push(decodeURIComponent(String(u)).replaceAll('+', ' ')); return text([page(1, 'Zzhonda Showroom', 'Zzhonda'), page(2, 'Zzhonda Activa on a street', 'Zzhonda Activa')]); };
  try {
    const got = await photosOf({ title: 'Zzhonda Activa', group: 'Zzhonda' }, 'brand');
    assert.deepEqual(got.map((h) => h.title), ['Zzhonda Activa on a street']); assert.ok(asked[0].includes('incategory:"Zzhonda Activa"'), asked[0]);
    const spice = await photosOf({ title: 'Zzginger', group: 'Zzgiber officinale' }, 'thing'); assert.ok(asked.some((u) => u.includes('incategory:"Zzgiber officinale"'))); assert.ok(spice.length);
  } finally { globalThis.fetch = old; for (const f of fs.readdirSync(at('.cache/photos'))) if (!before.has(f)) fs.rmSync(at('.cache/photos', f), { force: true }); }
});
test('what the owner explained is still read in its sentence', async () => {
  const means = { टिकटक: 'ticket', केयरगिभर: 'care giver', परिक्सन: 'examination', प्रक्रिया: 'process' };
  const s = await direct(own('फेसबुक र टिकटकमा देखिने केयरगिभरको खबर सही नहुन सक्छ।', 'त्यसपछि मेडिकल परीक्षण र भिसाको प्रक्रिया हुन्छ।'), { means, find: find({}), real: async (n) => ['Facebook', 'TikTok'].includes(n) });
  assert.match(shown(s), /Facebook|TikTok/); assert.match(shown(s), /elderly/); assert.doesNotMatch(shown(s), /ticket|examination|process/);
});
test('several things with one name: the one the sentence means, or none', async () => {
  const pages = { Mercury: { title: 'Mercury', pageprops: { disambiguation: '' } } }, more = [{ index: 1, title: 'Mercury (planet)', fullurl: 'p', pageprops: { 'wikibase-shortdesc': 'First planet from the Sun' } }, { index: 2, title: 'Mercury (element)', fullurl: 'e', pageprops: { 'wikibase-shortdesc': 'Chemical element with atomic number 80 (Hg)' } }], old = globalThis.fetch;
  const { at } = await import('../src/config.js'), { createHash } = await import('node:crypto'), file = at('.cache/things', createHash('sha1').update('4:mercury').digest('hex') + '.json'), had = fs.existsSync(file);
  globalThis.fetch = async (u) => ({ ok: true, json: async () => ({ query: { pages: String(u).includes('generator') ? more : [pages.Mercury] } }) });
  try {
    const say = (sentence) => ({ word: 'Mercury', sentence, study: study([sentence]) });
    assert.equal((await lookThing('Mercury', say('Mercury is a heavy metal in old thermometers.'))).page, 'e');
    assert.equal(await lookThing('Mercury', say('Mercury ले काम गर्छ।')), null);
  } finally { globalThis.fetch = old; if (!had) fs.rmSync(file, { force: true }); }
  assert.equal(sentenceAt('एक। दुई छ। तीन।', 5).trim(), 'दुई छ');
});
test('a remembered choice that is an ordinary thing uses its own picture', async () => {
  const { restyle } = await import('../src/animations.js'), s = own('जाडो आयो।'); s.scenes[0].visual = { type: 'app', name: 'heater' };
  assert.equal(restyle(s, '3d').scenes[0].visual.name, 'heater'); assert.match(restyle(s, 'photos').scenes[0].visual.query, /heater/);
  s.scenes[0].visual = { type: 'app', name: 'eSewa' }; assert.deepEqual(restyle(s, '3d').scenes[0].visual, { type: 'app', name: 'eSewa' });
});
test('a ready photo marked unsuitable is never used, one marked good comes first', async () => {
  const { searchPhotos } = await import('../src/photos.js'), old = globalThis.fetch; globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    const money = (await searchPhotos('Nepal rupee;Nepal banknote;counting money')).map((h) => h.id), home = (await searchPhotos('house garden exterior;family house;Nepal village house')).map((h) => h.id);
    assert.equal(money[0], 'wc50251933'); assert.ok(!money.includes('wc122590587')); assert.equal(home[0], 'wc189521339'); assert.ok(!home.includes('wc77145658'));
  } finally { globalThis.fetch = old; }
});

test('a part of the body that hurts is one picture: the headache, not hair', async () => {
  const { ideas } = await import('../src/director.js'), seen = (t, l = 'ne') => ideas(t, l).map((x) => x.concept?.en);
  assert.deepEqual(seen('टाउको दुख्ने भइरहे आराम गर्नुहोस्').filter((x) => /Head|Pain|Hair/.test(x)), ['Headache']);
  assert.ok(seen('My head hurts every day', 'en').includes('Headache'));
  assert.ok(!seen('टाउकोमा टोपी लगाउनुहोस्').includes('Headache'));
});
