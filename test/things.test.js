import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../render/things-list.js';
import { DRAWINGS } from '../render/drawings.js';
import { ALSO } from '../src/also.js';
import { artOf, catalogue, drawnScene, findScenes, isScene } from '../src/library.js';
import { EMOJIS, ICONS, shapes } from '../src/iconsets.js';
import { PICTURE_WORDS } from '../src/picture-words.js';
import { restyle } from '../src/animations.js';
import { DRAWN, conceptFor } from '../src/lexicon.js';
import { ideas } from '../src/director.js';

const find = (q) => { const words = q.toLowerCase().split(/\s+/); return catalogue().scenes.filter(([, t, w]) => words.every((x) => ` ${`${t} ${w}`.toLowerCase()}`.includes(` ${x}`))).map((x) => x[0]); };

test('every thing has a title, a Nepali label and a drawing that can be drawn', () => {
  assert.ok(Object.keys(THINGS).length >= 110);
  for (const [k, t] of Object.entries(THINGS)) {
    assert.equal(DRAWINGS[k], t, k); assert.ok(isScene(k), k); assert.ok('khbo'.includes(t.place), k); assert.match(t.said[0], /[\u0900-\u097f]/, k);
    for (const [d, color, width] of t.art) { assert.match(d, /^M/, k); assert.doesNotMatch(d, /undefined|NaN/, k); assert.match(color, /^(?:#|rgba)/, k); assert.ok(width === undefined || width > 0, k); }
  }
});
test('small to large things are found by any of their names, in English and Nepali', () => {
  for (const [q, name] of Object.entries({ heater: 'heater', 'room heater': 'heater', हिटर: 'heater', needle: 'needle', सियो: 'needle', broom: 'broom', कुचो: 'broom', dustbin: 'dustbin', 'trash can': 'dustbin', 'gas cylinder': 'gascylinder', refrigerator: 'fridge', jeans: 'pants', violin: 'sarangi', maize: 'corn', chapati: 'roti', parliament: 'government', 'petrol pump': 'it.gas-station', doorbell: 'em.bell', lion: 'em.lion', cow: 'em.cow', pineapple: 'em.pineapple', helicopter: 'em.helicopter', dishwasher: 'md.dishwasher', गिद्ध: 'vulture', samosa: 'samosa', rangoli: 'rangoli' })) assert.ok(find(q).includes(name), `${q} should find ${name}`);
  assert.equal(findScenes('heater')[0].name, 'heater');
  const main = (w) => catalogue().scenes.filter(([, , more]) => ` ${more} `.includes(` =${w} `)).map((x) => x[0]);
  for (const [w, k] of [['ताला', 'em.locked'], ['हिटर', 'heater'], ['सिंह', 'em.lion']]) assert.deepEqual(main(w), [k], w);
});
test('other names belong to pictures that exist', () => { for (const k of Object.keys(ALSO)) assert.ok(isScene(k), k); });
test('a thing named in the script is drawn as itself, also when a photo is turned into animation', () => {
  const drawnFor = (narration, query) => restyle({ language: 'ne', scenes: [{ narration, visual: { type: 'photo', query } }] }, 'animation').scenes[0].visual.name;
  for (const [text, word, name] of [['जाडोमा हिटर बाल्दा झ्याल खोल्नुहोस्।', 'हिटर', 'heater'], ['ग्यास सकियो।', 'ग्यास', 'gascylinder'], ['चुलो सफा गर्नुहोस्।', 'चुलो', 'gasstove'], ['पङ्खा चलाउनुहोस्।', 'पङ्खा', 'ceilingfan'], ['कम्बल ओढ्नुहोस्।', 'कम्बल', 'blanket']]) assert.equal(drawnFor(text, conceptFor(word).query), name, word);
  assert.equal(conceptFor('पुतली').en, 'Butterfly'); // not every meaning is a toy
});
test('gas means the cylinder, or the poisonous gas when the words around it say so', () => {
  const seen = (t) => JSON.stringify(ideas(t, 'ne'));
  assert.match(seen('ग्यास सकियो, नयाँ ल्याउनुहोस्।'), /gas cylinder/i);
  for (const t of ['यो ग्यास रङ्गहीन र गन्धहीन हुन्छ।', 'कार्बन मोनोअक्साइड ग्यास निस्कन सक्छ।']) { assert.match(seen(t), /carbon monoxide/i, t); assert.doesNotMatch(seen(t), /gas cylinder/i, t); }
});
test('the two free picture sets give plain shapes both styles can draw, and nothing rude, no logos and no doubles', () => {
  assert.ok(Object.keys(EMOJIS).length > 900 && Object.keys(ICONS).length > 400);
  const { scenes } = catalogue(), titles = scenes.map(([, t]) => t.toLowerCase());
  assert.equal(new Set(titles).size, titles.length, String(titles.filter((t, i) => titles.indexOf(t) !== i).slice(0, 5)));
  for (const [k] of scenes) {
    if (!/^(?:em|md)\./.test(k)) continue;
    const art = artOf(k); assert.ok(art, k); assert.doesNotMatch(k, /middle-finger|pile-of-poo|bikini|briefs|lingerie|condom|sperm|^em\..*-(?:light|dark)$|facebook|google|microsoft/, k);
    if (k.startsWith('em.')) { assert.equal(art.size, 32, k); for (const [d, fill, rule, see] of art.color) { assert.match(d, /^[Mm]/, k); assert.match(fill, /^(?:#|white|black)/, k); assert.ok([undefined, 'evenodd', 'nonzero'].includes(rule), k); assert.ok(see === undefined || (see > 0 && see < 1), k); } }
    else assert.ok(art.solid.length && art.solid.every((d) => /^[Mm]/.test(d)), k);
  }
  assert.equal(shapes('<path fill="url(#a)" d="M0 0h1"/>'), null);
  assert.deepEqual(shapes('<g fill="#fff"><rect width="2" height="3" x="1" y="1"/></g>'), [['M1 1h2v3h-2z', '#fff']]);
});
test('Nepali words for animals, tools and weather bring their own picture into the animation', () => {
  for (const row of PICTURE_WORDS.trim().split('\n')) { const [words, en, scene] = row.split('|'); assert.ok(/^!?[\u0900-\u097f]/.test(words) && en && isScene(scene) && artOf(scene), row); }
  for (const [text, name] of [['सिंह जङ्गलको राजा हो।', 'em.lion'], ['चितुवाले बाख्रा खायो।', 'em.leopard'], ['ताला लगाउनुहोस्।', 'em.locked'], ['हेलिकप्टर आयो।', 'em.helicopter'], ['अम्बा खानुहोस्।', 'guava'], ['पहिरो गयो।', 'md.landslide']]) {
    const c = conceptFor(text.split(' ')[0]); assert.equal(DRAWN.get(c.en), name, text);
    assert.equal(restyle({ language: 'ne', scenes: [{ narration: text, visual: { type: 'photo', query: c.query } }] }, 'animation').scenes[0].visual.name, name, text);
  }
});
test('the video carries the shapes it needs, so it renders without the picture sets', () => {
  const v = drawnScene('em.lion', 3); assert.equal(v.cast, 3); assert.ok(v.art.color.length > 3); assert.ok(JSON.stringify(v).length < 30000); assert.deepEqual(JSON.parse(JSON.stringify(v)), JSON.parse(JSON.stringify(drawnScene('em.lion', 3))));
});
