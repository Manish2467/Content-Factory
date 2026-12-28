// Every animation that can be shown, with the words that find it. Objects come from the icon set in node_modules (MIT licence).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { SCENES } from '../render/scene-names.js';
import { DOES, PEOPLE, WHERE, WHO, parts } from '../render/library.js';
import { THINGS } from '../render/things-list.js';
import { ALSO, KEEP } from './also.js';
import { EMOJIS, ICONS, artOfSet } from './iconsets.js';
import { CALLED, CONCEPTS, DRAWN, bare, conceptFor, norm } from './lexicon.js';

const require = createRequire(import.meta.url), root = path.dirname(require.resolve('@tabler/icons/package.json'));
const META = JSON.parse(fs.readFileSync(path.join(root, 'icons.json'), 'utf8'));
// Groups that are things you can show. Letters, arrows, layout marks, brands and the like are left out.
const GROUPS = new Set(['Health', 'Nature', 'Sport', 'Food', 'Vehicles', 'Animals', 'Weather', 'Buildings', 'E-commerce', 'Devices', 'Document', 'Communication', 'Media', 'Photography', 'Games', 'Charts', 'Electrical', 'Mood', 'Map', 'Laundry', 'Zodiac', 'Currencies', 'Badges', 'System', 'Symbols', 'Computers', 'Database', 'Design', 'Development', 'Gestures', '']);
const NOT = /(?:^|-)(?:off|align|layout|border|box-(?:align|margin|padding|model)|shadow|object|transform|corner|gradienter|stack-(?:back|front|push|pop|middle)|ease|blend|keyframes?|spacing|grid|filter|sort|slashes|dots-(?:vertical|diagonal)|menu|toggle|switch|caret|chevron|arrows?|letter|number|small|circuit-(?:cell|ground)|http|binary|brackets?|braces|table|column|row|section|focus|viewport|frame|zoom|line|lines|middle-finger|poo|coffin|xxx|pill-off|spade|input|select|cursor|text|adjustments|artboard|assembly|bounce|crop|flip|fold|component|container|details|direction|exchange|exposure|hexagon|hexagons|octagon|pentagon|square|rectangle|triangle|circle|circles|shape|polygon|oval|ease|join|vector|versions|variable|sql|api|git|function|regex|code)(?:-|$)/;
const SAY = { plus: 'add', minus: 'remove', x: 'cancelled', check: 'done', exclamation: 'warning', question: 'question', dollar: 'money', cog: 'settings', bolt: 'fast', pin: 'location', heart: 'love', star: 'favourite', search: 'search', share: 'share', up: 'up', down: 'down', pause: 'paused', cancel: 'cancelled', code: 'code', spark: 'sparkle', ai: 'AI', '2fa': '2FA', tv: 'TV', id: 'ID', qrcode: 'QR code', cpu: 'CPU', usb: 'USB', gps: 'GPS', pdf: 'PDF', cctv: 'CCTV', sos: 'SOS', atm: 'ATM' };
// Small variations of the same icon (a folder with a pin, a phone with a gear) would only fill the list.
const TWIN = /-(?:\d+|cog|pause|cancel|minus|up|down|share|pin|code|star|bitcoin|spark|sparkles|edit|export|import|move(?:-back)?|discount|filled|bolt|flame|ai|plus|search|x|user|repeat|scan|help|closed|open|dots|high|low|left|right|vertical|horizontal|start|end|top|bottom|starred|hour-.+|duration-.+)$/;
const twin = (icon) => { const m = TWIN.exec(icon); return Boolean(m) && Object.hasOwn(META, icon.slice(0, m.index)); };
const DROP = /^(?:play-card|clock-hour|hours|time-duration|rewind|cell-signal|rating|creative-commons|no-|badge-|badges|wash-|wiper|zodiac-|device-(?:ipad|tablet|desktop|mobile|watch|imac)-|devices-|currency-(?:dram|florin|forint|frank|hryvnia|husd|iranian|krone|kroon|lari|leu|litecoin|lyd|manat|monero|nano|naira|paanga|quetzal|rand|renminbi|ripple|rufiyaa|shekel|solana|som|tenge|tether|tugrik|xrp|zloty|guarani|dogecoin|dirham|dong|drachma|baht|bahraini)|topology|microfrontends|asset|conjunction|opposition|lunar|quincunx|semi|sextile|trine|a-b|ab-|abc|percentage|progress|relation|message-circle|message-2|photo-|camera-|circuit-|database-|file-type|file-(?:delta|infinity|lambda|phone|digit|euro|dollar|percent|shredder|unknown)|mail-(?:opened|forward)|map-pin|map-|location-|folder-|cloud-(?:data|network|computing)|tag-|tags-|user-|users-|world-|clipboard-|calendar-(?:dot|repeat|bolt|code|cog|month|off|stats|week|user|smile|sad)|basket-|bell-|bookmark-|receipt-|shopping-bag-|shopping-cart-|home-|eye-|heart-(?:bolt|code|cog|discount|dollar|down|exclamation|minus|off|pause|pin|plus|question|search|share|up|x|spark|bitcoin)|flag-|shield-(?:bolt|code|cog|dollar|down|half|minus|pause|pin|plus|question|search|share|star|up|bitcoin)|phone-(?:pause|plus|x|spark|check|done)|cash-(?!register|banknote$)|coin-(?:monero|taka)|mood-(?:bitcoin|check|code|cog|dollar|down|edit|heart|minus|off|pin|plus|search|share|up|x|spark|hearts)|pencil-|settings-|music-|video-|lock-|battery-(?!charging$|eco$|automotive$)|droplet-|sun-(?!glasses|set|rise)|moon-(?:first|last|waning|waxing|full|new)|temperature-|building-(?:minus|plus|off|down|up|x|cog)|player|circle|creative|ad-|access-point|signal|chart-(?:arcs|arrows|dots|grid|treemap|sankey|ppf|cohort|covariate|funnel|scatter))/;
const FACE = { happy: 'Happy', smile: 'Smiling', cry: 'Crying', sad: 'Sad', angry: 'Angry', sick: 'Sick', kid: 'Child', nerd: 'Clever', wink: 'Winking', tongue: 'Joking', surprised: 'Surprised', confuzed: 'Confused', nervous: 'Nervous', crazy: 'Crazy', neutral: 'Calm', boy: 'Boy', silence: 'Silent', suprised: 'Surprised', wrrr: 'Annoyed', empty: 'Blank', unamused: 'Unamused' };
const named = (icon) => { let m; if ((m = /^mood-(.+)$/.exec(icon))) return `${FACE[m[1]] ?? FACE[m[1].split('-')[0]] ?? titled(m[1])} face`; if ((m = /^building-(.+)$/.exec(icon))) return titled(m[1]) + (/bridge|castle|hospital|mosque|church|factory|store|skyscraper|lighthouse|pavilion|stadium|warehouse|cottage|tunnel/.test(m[1]) ? '' : ' building'); if ((m = /^currency-(.+)$/.exec(icon))) return `${titled(m[1])} sign`; if ((m = /^device-(.+)$/.exec(icon))) return titled(m[1]); if ((m = /^circuit-(.+)$/.exec(icon))) return titled(m[1]); return titled(icon); };
const titled = (icon) => { const w = icon.split('-').map((x, i) => (i ? SAY[x] ?? x : SAY[x] && x.length < 4 ? SAY[x] : x)); const t = w.join(' '); return t.charAt(0).toUpperCase() + t.slice(1); };
export const OBJECTS = {}; // it.apple, em.lion or md.dishwasher -> { title, words }
const taken = new Set(Object.values(SCENES).map((t) => t.toLowerCase()));
// Pictures in colour come first. An icon of the same thing still works in older videos, but is not offered again.
const inColour = new Map();
for (const [k, x] of Object.entries(EMOJIS)) { let t = x.title; if (taken.has(t.toLowerCase())) t += ' (picture)'; if (taken.has(t.toLowerCase())) continue; taken.add(t.toLowerCase()); inColour.set(t.toLowerCase(), k); OBJECTS[k] = { title: t, words: x.words }; }
for (const [icon, m] of Object.entries(META)) {
  if (!Object.hasOwn(KEEP, icon) && (!GROUPS.has(m.category) || NOT.test(icon) || DROP.test(icon) || twin(icon))) continue;
  let title = KEEP[icon] ?? named(icon); const twice = inColour.get(title.toLowerCase()); if (twice) { title += ' (icon)'; OBJECTS[twice].words += ` ${m.tags.join(' ')} ${ALSO[`it.${icon}`] ?? ''}`.toLowerCase(); } if (taken.has(title.toLowerCase())) title += ' (object)'; if (taken.has(title.toLowerCase())) continue; taken.add(title.toLowerCase());
  OBJECTS[`it.${icon}`] = { title, words: `${m.tags.join(' ')} ${m.category}`.toLowerCase(), ...(twice && { hidden: true }) };
}
for (const [k, x] of Object.entries(ICONS)) { const t = x.title.toLowerCase(); if (taken.has(t) || taken.has(t.replace(/s$/, '')) || taken.has(`${t}s`)) continue; taken.add(t); OBJECTS[k] = { title: x.title, words: x.words }; }

export const isScene = (name) => typeof name === 'string' && (Object.hasOwn(SCENES, name) || Object.hasOwn(OBJECTS, name) || Boolean(parts(name)));
export const sceneTitle = (name) => (Object.hasOwn(SCENES, name) ? SCENES[name] : OBJECTS[name]?.title ?? PEOPLE[name] ?? String(name));

const arts = new Map();
/** The lines of an object, for the renderer. */
export function artOf(name) {
  if (!Object.hasOwn(OBJECTS, name)) return null;
  if (!name.startsWith('it.')) { if (!arts.has(name)) arts.set(name, artOfSet(name)); return arts.get(name); }
  if (!arts.has(name)) {
    const icon = name.slice(3), read = (style) => { const f = path.join(root, 'icons', style, `${icon}.svg`); return fs.existsSync(f) ? [...fs.readFileSync(f, 'utf8').matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]).filter((d) => d !== 'M0 0h24v24H0z') : []; };
    const lines = read('outline'), solid = read('filled'); arts.set(name, { lines, ...(solid.length && { solid }) });
  }
  return arts.get(name);
}
/** What the renderer needs to draw a scene, in one place for videos, fixes and covers. */
export const drawnScene = (name, cast = 0) => { const art = artOf(name); return { name, cast, ...(art && { art }) }; };

// Nepali words lead to the same animations: अदुवा finds Ginger.
const nepali = new Map(); for (const c of CONCEPTS) for (const w of c.en.toLowerCase().split(/[^a-z]+/)) if (w.length > 2) nepali.set(w, `${nepali.get(w) ?? ''} ${c.ne}`);
const inNepali = (title) => [...new Set(title.toLowerCase().split(/[^a-z]+/).map((w) => nepali.get(w)?.trim()).filter(Boolean))].join(' ').split(' ').slice(0, 8).join(' ');
/** Everything else a thing is called: dustbin is also a trash can, dal is also lentils. */
// "=ताला" tells the page that this is the picture for that word, so it comes first.
const other = (k, words) => [words, THINGS[k]?.also, ALSO[k], CALLED.get(k)?.flatMap((w) => (DRAWN.get(conceptFor(w)?.en) === k ? [w, `=${w}`] : [])).join(' ')].filter(Boolean).join(' ').trim();
let all;
/** The whole list, A to Z. People are sent as parts, because there are thousands of them. */
export const catalogue = () => (all ??= {
  total: Object.keys(SCENES).length + Object.values(OBJECTS).filter((o) => !o.hidden).length + Object.keys(PEOPLE).length,
  scenes: [...Object.entries(SCENES).map(([k, t]) => [k, t, other(k, inNepali(t))]), ...Object.entries(OBJECTS).filter(([, o]) => !o.hidden).map(([k, o]) => [k, o.title, other(k, `${inNepali(o.title)} ${o.words}`)])].sort((a, b) => a[1].localeCompare(b[1], 'en')),
  who: Object.entries(WHO).map(([k, x]) => [k, x.title, inNepali(x.title)]), does: Object.entries(DOES).map(([k, x]) => [k, x[0]]), where: Object.entries(WHERE).map(([k, x]) => [k, x, inNepali(k)]),
});

const SMALL = new Set('a an the of in on at to with and or for is are some someone somebody person people it this that by into from'.split(' '));
const stem = (w) => w.replace(/(?:ing|ies|es|s)$/, '').slice(0, 9);
const LIKE = { woman: 'woman lady female girl mother महिला आमा', man: 'man male guy father मान्छे बुवा', elderman: 'grandfather grandpa हजुरबा', elderwoman: 'grandmother grandma हजुरआमा', police: 'cop प्रहरी', waiter: 'hotel waitress', office: 'employee staff', student: 'pupil विद्यार्थी', worker: 'labour builder', thief: 'scammer hacker fraud', boy: 'child kid son', girl: 'child kid daughter', nurse: 'caregiver', traveller: 'tourist', phone: 'mobile call calling smartphone scrolling', money: 'cash salary rupees', papers: 'document documents form file certificate', worry: 'sad crying cry upset tense worried stressed', cheer: 'happy excited success winning', read: 'study studying', talk: 'speaking explaining telling', tea: 'coffee drink', mic: 'singing speech', walk: 'going running', carry: 'luggage', passport: 'visa', photo: 'camera', home: 'house room', street: 'road city', mountains: 'mountain hill hiking', hospital: 'clinic', school: 'classroom', office2: 'workplace', shop: 'store' };
const hits = (words, text) => { const have = text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean), stems = have.map(stem); return words.filter((w) => have.includes(w) || stems.includes(stem(w))); };
let vocabulary;
export const isEnglish = (w) => { vocabulary ??= new Set([...catalogue().scenes.map((x) => x[1]), ...Object.values(PEOPLE).slice(0, 600), ...Object.values(LIKE), ...CONCEPTS.map((c) => `${c.en} ${c.query}`)].join(' ').toLowerCase().match(/[a-z]+/g).flatMap((x) => [x, stem(x)])); return vocabulary.has(w) || vocabulary.has(stem(w)); };
/** The words of a wish in English: अदुवा and "aduwa" both become ginger. Words nobody knows are kept if they are in English letters. */
export const wishWords = (text) => { const all = String(text).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [], english = all.some((w) => /^[a-z]{3,}$/i.test(w) && !SMALL.has(w.toLowerCase()) && isEnglish(w.toLowerCase())); return [...new Set(all.flatMap((w) => {
  const low = w.toLowerCase(), latin = /^[a-z0-9]+$/.test(low); if (latin && (english || isEnglish(low))) return [low]; // among English words, an unknown one is English too
  const c = conceptFor(w); return c ? c.en.toLowerCase().split(/[^a-z]+/) : latin ? [low] : [];
}))].filter((w) => w.length > 1 && !SMALL.has(w)); };
/** Best animations for a wish such as "nurse talking on the phone in a hospital". */
export function findScenes(text, max = 8) {
  const words = wishWords(text); if (!words.length) return [];
  const out = [];
  for (const [name, title, more] of catalogue().scenes) {
    const a = hits(words, title), b = hits(words, more).filter((w) => !a.includes(w)); if (!a.length && !b.length) continue;
    const n = title.replace(/\(object\)/, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w.toLowerCase())).length;
    out.push({ name, title, score: a.length * 10 + b.length * 3 - Math.max(0, n - a.length) * 1.5 + ({ 'it.': 0, 'em.': 1, 'md.': -0.5 }[name.slice(0, 3)] ?? 2.5) + (a.length === words.length && a.length === n ? 6 : 0) });
  }
  // People: the who, the what and the where are matched on their own, then put together.
  const best = (set, label) => Object.entries(set).map(([k, x]) => ({ k, got: hits(words, `${label(x)} ${LIKE[k] ?? ''}`) })).filter((x) => x.got.length).sort((x, y) => y.got.length - x.got.length);
  const who = best(WHO, (x) => x.title), does = best(DOES, (x) => x[0]), where = best(WHERE, (x) => x);
  if (does.length || (who.length && (where.length || words.length === 1))) for (const w of (who.length ? who : [{ k: 'woman', got: [] }, { k: 'man', got: [] }]).slice(0, 3)) for (const d of (does.length ? does : [{ k: 'talk', got: [] }, { k: 'wave', got: [] }]).slice(0, 2)) for (const p of (where.length ? where : [{ k: { doctor: 'hospital', ladydoctor: 'hospital', nurse: 'hospital', patient: 'hospital', chef: 'kitchen', farmer: 'farm', student: 'school', teacher: 'school', office: 'office', boss: 'office', traveller: 'airport' }[w.k] ?? 'home', got: [] }]).slice(0, 2)) {
    const name = `do.${w.k}.${d.k}.${p.k}`, got = new Set([...w.got, ...d.got, ...p.got]); out.push({ name, title: PEOPLE[name], score: got.size * 10 + (w.got.length && d.got.length ? 4 : 0) - (words.length === 1 ? 4 : 0) });
  }
  return out.sort((a, b) => b.score - a.score || a.title.length - b.title.length).slice(0, max);
}
/** The one object called exactly this, for words that have no drawing of their own. */
let called;
export const objectFor = (en) => {
  if (!called) { called = new Map(); for (const [k, o] of Object.entries(OBJECTS)) for (const t of [o.title.replace(/ \((?:object|picture|icon)\)$/, ''), k.slice(3)]) { const w = slug(t); if (!called.has(w)) called.set(w, k); } }
  return called.get(slug(en)) ?? null;
};
const slug = (t) => String(t).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
export { bare, norm };
