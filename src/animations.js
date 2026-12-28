// Full animation: which drawn scene shows each everyday word, and switching a script between styles.
import { CONCEPTS, DRAWN, LOCAL, aboutBaby, conceptFor, queryFor } from './lexicon.js';
import { displayText } from './normalize.js';
import { SCENES } from '../render/scene-names.js';

export { SCENES };
import { isDrawn } from './styles.js';
import { appsIn } from './apps.js';
export { STYLES, STYLE_GROUPS, isDrawn, isThree, skinOf, styleOf } from './styles.js';

// Alternatives, so a word said again does not show the same place twice in a row.
const ALSO = { nepal: ['hills', 'kathmandu', 'culture'], germany: ['europe'], office: ['meeting', 'factory'], workshop: ['engineer', 'factory'], baby: ['mother'], hospital: ['doctor'], study: ['classroom'], payday: ['bank'], mountains: ['travel'], coding: ['office'], shop: ['market'], crowd: ['friends'], phone: ['message'], question: ['idea', 'talk'], talk: ['crowd'], link: ['scam'], scam: ['warning', 'link'], warning: ['scam'], lock: ['otp'], otp: ['lock'] };

// English label of a concept in lexicon.js -> scene
const FOR = Object.fromEntries(`Germany germany|Ausbildung workshop|Nepal nepal|Kathmandu kathmandu|Himalayas mountains|Hills hills|Mountains mountains|Terai farm|Buddha buddha|Temple temple|Culture culture|Japan japan|Korea korea|Australia australia|America america|Canada canada|Britain britain|China china|India india|Qatar gulf|Israel airport|Malaysia airport|Kuwait gulf|Saudi gulf|Portugal europe|Poland europe|Romania europe|Croatia europe|Dubai gulf|Europe europe|Abroad airport|Nursing nurse|Hospital hospital|Doctor doctor|Medicine medicine|Health health|Hotel hotel|Kitchen kitchen|IT coding|Computer coding|Automobile mechanic|Cars road|Electricity electric|Construction construction|Engineer engineer|Industry factory|Training workshop|Skills workshop|Studying study|Students campus|School classroom|University campus|Teacher classroom|Exam exam|Certificate graduate|Language language|Books study|Company office|Work office|Career interview|Interview interview|Application form|Passport passport|Flight plane|Airport airport|Salary payday|Money payday|Euro payday|Dollar payday|Bank bank|Investment invest|Savings save|Loan bank|Tax form|Price market|Market market|Business shop|Farming farm|Food food|Water water|Tea tea|Phone phone|Internet internet|Wi-Fi wifi|Servers servers|AI robot|Scam scam|Security lock|Camera camera|Video video|Battery charge|Solar solar|Home house|Room room|Family family|Children kids|Mother mother|Friends friends|Youth crowd|Women women|Future dream|Success success|First+step steps|Opportunity door|Time time|Travel travel|Road road|Train train|Bus bus|Weather rain|Forest forest|Sport football|Cricket cricket|Music music|Law law|Government government|Baby baby|Feeding tea|Bath water|Sleep sleep|Clothes clothesline|Rain rain|Clean+hands wash|Fever fever|Winter winter|Message message|Link link|OTP+and+PIN otp|Website link|Warning warning|Account bank|App phone|Digital internet|Prize payday`.split('|').map((x) => { const [k, v] = x.split(' '); return [k.replaceAll('+', ' '), v]; }));
const BABY = { Children: 'baby', Clothes: 'babywarm', Feeding: 'mother', Bath: 'babybath', Sleep: 'babysleep', Health: 'doctor', Mother: 'mother', Milk: 'mother', 'Warm clothing': 'babywarm', 'Warm clothes': 'babywarm', Body: 'baby', Head: 'baby', Face: 'baby', Hands: 'baby', Legs: 'baby', Skin: 'baby', Water: 'babybath' };
for (const [en, scene] of DRAWN) FOR[en] ??= scene;
const placeFor = (concept, baby) => (concept ? (baby && BABY[concept.en]) || FOR[concept.en] || null : null);
export const hasScene = (concept) => Boolean(FOR[concept.en]);

const BY_QUERY = new Map([...CONCEPTS.filter((c) => LOCAL[c.en]).map((c) => [queryFor(c, true), c]), ...CONCEPTS.map((c) => [c.query, c])]);
const inWords = (text) => (String(text ?? '').match(/[\p{L}\p{M}]+/gu) ?? []).map(conceptFor).filter(Boolean).sort((a, b) => b.weight - a.weight)[0];
/** Scenes for words that name nothing you could draw. */
export const mood = (text) => (/follow|subscribe|comment|धन्यवाद|फलो|thank/iu.test(text) ? 'thanks' : /\?|के हो|कसरी/u.test(text) ? 'question' : null);

/** Shows a script as photos, as animation, or taking turns. Words, timing and graphs are kept, so it can be switched back. */
export function restyle(script, style) {
  const all = script.scenes.map((s) => displayText(s.narration)), baby = aboutBaby(all.join(' ')), used = new Map();
  let turn = 0, plain = 0, people = 0;
  const vary = (place) => { const n = used.get(place) ?? 0; used.set(place, n + 1); const list = [place, ...(ALSO[place] ?? [])]; return { name: list[n % list.length], cast: people++ % 14 }; };
  const draw = (query, label, text) => {
    const place = placeFor(BY_QUERY.get(query), baby) ?? placeFor(inWords(label), baby) ?? placeFor(inWords(query), baby) ?? mood(text) ?? placeFor(inWords(text), baby) ?? ['talk', 'crowd', 'idea'][plain++ % 3];
    return { ...vary(place), ...(query && { query }) };
  };
  const queryOf = (v) => v.query ?? CONCEPTS.find((c) => placeFor(c, false) === v.name)?.query ?? (style === 'mix' ? null : SCENES[v.name]);
  const photo = (v) => (v.type === 'scene' && queryOf(v) ? { type: 'photo', query: queryOf(v) } : v.type === 'scenes' ? { type: 'photos', items: v.items.map(({ name, cast, query, ...t }) => ({ ...t, query: queryOf({ name, query }) })) } : v);
  const change = (given, label, text) => {
    // A choice such as "heater" is an ordinary thing with its own picture, not a brand to look for.
    const known = given.type === 'app' && !appsIn(given.name).length ? conceptFor(given.name) : null, v = known ? { type: 'photo', query: known.query } : given;
    if (style === 'photos') return photo(v);
    if (style === 'mix' && (['photo', 'stock', 'photos', 'scene', 'scenes'].includes(v.type)) && turn++ % 2 === 0) return photo(v);
    if (v.type === 'photo' || v.type === 'stock') return { type: 'scene', ...draw(v.query, label, text) };
    if (v.type === 'photos' && v.items.every((t) => t.name)) return v; // real people, flags and logos stay real
    if (v.type === 'photos') return { type: 'scenes', items: v.items.map((t) => ({ ...t, ...draw(t.query, t.label, text) })) };
    if (v.type === 'icons' && isDrawn(style)) return { type: 'scene', ...draw(null, label, text) };
    return v;
  };
  const scenes = script.scenes.map((s, i) => {
    if (!s.shots?.length) return { ...s, visual: change(s.visual, '', all[i]) };
    const shots = s.shots.map((x) => ({ ...x, visual: change(x.visual, x.label, x.on ? all[i].slice(Math.max(0, all[i].indexOf(x.on))) : all[i]) }));
    return { ...s, shots, visual: shots[0].visual };
  });
  return { ...script, scenes };
}
