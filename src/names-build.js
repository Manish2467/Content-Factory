// Makes brand/names.json, the name book, from Wikidata and Wikimedia Commons. Free, no key. Run: npm run names
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { at } from './config.js';
import { readJSON, sleep, writeFile, writeJSON } from './util.js';
import { NEVER } from './pictures.js';
import { POWER, COUNTRYLIKE } from './context.js';

const AGENT = { 'user-agent': 'content-factory/1.0 (personal video tool)' };
const NE = '?a schema:about ?x; schema:isPartOf <https://ne.wikipedia.org/>.', PIC = '{?x wdt:P18 []} UNION {?x wdt:P154 []} UNION {?x wdt:P41 []} UNION {?x wdt:P373 []}';
// What to collect. A place in Nepali Wikipedia means that people in Nepal talk about it.
const LISTS = {
  'np-people': '?x wdt:P27 wd:Q837; wdt:P31 wd:Q5. {?x wdt:P18 []} UNION {?x wdt:P373 []}',
  'np-party': '?x wdt:P31 ?t; wdt:P17 wd:Q837. ?t wdt:P279* wd:Q7278.',
  'np-things': `?x wdt:P17 wd:Q837. ${PIC}`,
  'np-places': `?x wdt:P17 wd:Q837; wikibase:sitelinks ?n. FILTER(?n>=8) ${PIC}`,
  'np-origin': `?x wdt:P495 wd:Q837. ${PIC}`,
  'np-culture': '{?x wdt:P2596 wd:Q837} UNION {?x wdt:P1535 wd:Q837} UNION {?x wdt:P2341 wd:Q837} UNION {?x wdt:P31 wd:Q41710; wdt:P17 wd:Q837}',
  nepal: 'VALUES ?x {wd:Q837}',
  'ne-people': `${NE} ?x wdt:P31 wd:Q5; wdt:P18 [].`, 'ne-logo': `${NE} ?x wdt:P154 [].`, 'ne-flag': `${NE} ?x wdt:P41 [].`,
  'ne-pic-big': `${NE} ?x wdt:P18 []; wikibase:sitelinks ?n. FILTER(?n>=45) MINUS {?x wdt:P31 wd:Q5}`,
  brands: '?x wdt:P154 []; wikibase:sitelinks ?n. FILTER(?n>=55)',
};
// Life in Nepal, by the title of its English page: dress, rites, manners, food, music, crafts, peoples, symbols.
const LIFE = `Namaste|Pranāma|Dhaka topi|Daura-Suruwal|Gunyou Cholo|Haku patasi|Chuba|Sari|Kurta|Bhadgaunle topi|Tilaka|Sindoor|Mangala sutra|Bindi (decoration)|Henna|Dashain|Tihar (festival)|Bhai Dooj|Teej|Chhath|Holi|Maghe Sankranti|Vesak|Losar|Gyalpo Losar|Tamu Lhosar|Sonam Lhosar|Indra Jatra|Gai Jatra|Bisket Jatra|Rato Machindranath Jatra|Raksha Bandhan|Janai Purnima|Vasant Panchami|Maha Shivaratri|Ghode Jatra|Mha Puja|Gunla|Yomari Punhi|Sakela|Udhauli|Ubhauli|Chasok Tangnam|Maghi|Jitiya|Mani Rimdu|Tiji|Kumar Purnima|Nepali New Year|Nepal Sambat|Annaprashana|Upanayana|Ihi (ritual)|Bel Bibaha|Hindu wedding|Nepalese wedding|Dhikuri|Guthi|Kumari (goddess)|Lakhey|Momo (food)|Dal bhat|Dhindo|Gundruk|Sel roti|Yomari|Juju dhau|Chatamari|Kwati (soup)|Chhurpi|Thukpa|Samay Baji|Flattened rice|Tongba|Raksi|Chhaang|Bara (food)|South Asian pickle|Choila|Sukuti|Wo (food)|Butter tea|Masala chai|Lapsi (fruit)|Choerospondias|Thali|Newa cuisine|Madal|Sarangi (Nepali)|Sarangi (Nepal)|Dhime|Damphu drum|Narsingha|Sanai|Panche baja|Bansuri|Tungna|Dohori|Maruni|Deuda|Tamang Selo|Dhan Nach|Chandi Naach|Charya|Khukuri|Doko (basket)|Nanglo|Prayer flag|Prayer wheel|Thangka|Mandala|Paubha|Singing bowl|Dhaka (fabric)|Pashmina|Lokta|Nepalese handmade paper|Nepali architecture|Nepalese pagoda|Stupa|Dharahara|Himalayan monal|Rhododendron arboreum|Indian rhinoceros|Red panda|Snow leopard|Yak|Bengal tiger|Emblem of Nepal|Flag of Nepal|Gurkha|Sherpa people|Tharu people|Newar people|Newar|Gurung people|Magar people|Tamang people|Rai people|Limbu people|Chepang people|Raute people|Thakali people|Sunuwar people|Kusunda people|Madheshi people|Khas people|Bahun|Chhetri|Dalit|Sadhu|Dandi biyo|Kabaddi|Carrom|Kite|Swing (seat)|Bagh-Chal|Porter (carrier)|Terrace (earthworks)|Chautari|Dhunge dhara|Pati (architecture)|Nepalese rupee|Yeti|Kathmandu Durbar Square|Patan Durbar Square|Bhaktapur Durbar Square|Changu Narayan Temple|Nyatapola Temple|Manakamana Temple|Muktinath|Gosaikunda|Janaki Mandir|Pathibhara Devi Temple|Rara Lake|Phewa Lake|Tilicho Lake|Mount Everest|Annapurna Massif|Machapuchare|Chitwan National Park|Bardiya National Park|Singha Durbar|Narayanhity Palace|Tribhuvan International Airport|Harka Sampang|Harka Raj Rai|Mahabir Pun|Anuradha Koirala|Prithvi Narayan Shah|Bhanubhakta Acharya|Kimono|Hanbok|Qipao|Kilt|Turban|Hijab|Sushi|Pizza|Biryani|Kebab|Diwali|Christmas|Eid al-Fitr|Chinese New Year|Halloween|Thanksgiving|Carnival|Sumo|Yoga|Bowing|Handshake|Hug|Tea ceremony|Chopsticks|Statue of Liberty|Eiffel Tower|Taj Mahal|Great Wall of China|Burj Khalifa|Colosseum|Big Ben|Great Pyramid of Giza|Machu Picchu|Sydney Opera House|Kaaba`.split('|');

const partDir = () => at('.cache/names');
async function ask(url, options = {}) {
  let why = '';
  for (let n = 0; n < 10; n++) {
    try {
      const r = await fetch(url, { ...options, headers: { ...AGENT, accept: 'application/json', ...options.headers }, signal: AbortSignal.timeout(65_000) });
      if (r.ok) return await r.json();
      why = `answered ${r.status}`; await r.text(); await sleep(Math.min(40, Number(r.headers.get('retry-after')) || 4 + 4 * n) * 1000);
    } catch (e) { why = e.name; await sleep((4 + 4 * n) * 1000); }
  }
  throw new Error(`${new URL(url).host} ${why}. Run it again later; what is already there is kept.`);
}
/** Each answer is kept for a day, so a stopped run goes on where it was. */
async function kept(id, make) {
  const f = at('.cache/names', `${createHash('sha1').update(id).digest('hex')}.json`);
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 864e5) return readJSON(f);
  const x = await make(); writeFile(f, JSON.stringify(x)); return x;
}
const sparql = (query) => kept(query, async () => (await ask('https://query.wikidata.org/sparql', { method: 'POST', body: new URLSearchParams({ query }) })).results.bindings.map((b) => [b.x.value.split('/').pop(), b.k?.value, b.v?.value]));
const wiki = (host, params) => { const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params }); return kept(host + p, () => ask(`https://${host}/w/api.php`, { method: 'POST', body: p })); };
/** A few at a time, in order. */
async function each(list, size, width, work, tell) {
  const groups = []; for (let k = 0; k < list.length; k += size) groups.push(list.slice(k, k + size));
  let next = 0, done = 0; await Promise.all(Array.from({ length: width }, async () => { while (next < groups.length) { await work(groups[next++]); tell(++done, groups.length); } }));
}

const PROPS = { P18: 'pic', P154: 'logo', P41: 'flag', P373: 'cat', P31: 'kind' };
const CULTURE = /\b(?:festival|holiday|celebration|dish|dishes|food|dessert|snack|bread|drink|beverage|cuisine|garment|clothing|dress|hat|headgear|costume|dance|music|musical instrument|drum|martial art|ritual|rite|ceremony|greeting|gesture|custom|tradition|ethnic|people of|people in|community|caste|tribe|craft|painting style|sport|game|symbol|emblem|scripture|weapon|knife)\b/i;
const PLACE = /\b(?:mountain|peak|river|lake|glacier|temple|stupa|monastery|mosque|church|cathedral|monument|tower|bridge|airport|palace|national park|conservation|desert|island|ocean|sea|waterfall|fort|heritage|stadium|square|museum|city|capital|metropolis|town|municipality|district|province|region|valley|statue|building|skyscraper|pass|wonder|village|settlement|committee|locality|zone|headquarters|park|garden|street|road|cave|spring|stream|mausoleum|pilgrimage|site|trail|pyramid|structure|continent)\b/i;
const GROUP = /\b(?:company|corporation|brand|bank|airline|organi[sz]ation|agency|university|college|school|hospital|club|team|league|federation|association|ministry|army|police|force|commission|court|parliament|assembly|channel|newspaper|magazine|network|website|platform|software|app|service|manufacturer|retailer|union|alliance|council|tournament|championship|cup|games)\b/i;
const DROP = /\b(?:top.level domain|edition of wikipedia|pornographic|porn|erotic|adult model|serial killer|sex offender|rapist|wikimedia|disambiguation|given name|family name|surname|asteroid|gene|protein|taxon of|scientific article|election|massacre|genocide|bombing|murder of|killing of|earthquake)\b/i;
function kindOf(e) {
  if (e.kind.has('Q5')) return 'person';
  if (e.src.has('np-party') || /\bpolitical party\b/i.test(e.about)) return 'party';
  if (e.src.has('nepal')) return 'country';
  if (CULTURE.test(e.about) || e.src.has('life')) return PLACE.test(e.about) && !CULTURE.test(e.about) ? 'place' : 'culture';
  if (PLACE.test(e.about)) return 'place';
  if ((e.logo && (e.src.has('brands') || e.src.has('ne-logo'))) || (GROUP.test(e.about) && (e.logo || e.n >= 20))) return 'group';
  if (e.src.has('np-origin') || e.src.has('np-culture')) return GROUP.test(e.about) ? 'group' : 'culture';
  if (e.src.has('np-things') || e.src.has('np-places')) return GROUP.test(e.about) ? 'group' : 'place';
  return null;
}
// The owner wants the politics of Nepal only: no politicians, rulers, parties or flags of other countries.
const KNOWN_FOR = /\b(?:actor|actress|singer|musician|composer|rapper|player|footballer|cricketer|athlete|boxer|wrestler|writer|author|poet|novelist|playwright|scientist|physicist|chemist|mathematician|philosopher|inventor|engineer|artist|painter|film|filmmaker|businessman|businesswoman|businessperson|entrepreneur|astronaut|explorer)\b/i;
const ofNepal = (e) => [...e.src].some((s) => s.startsWith('np-') || s === 'nepal') || /\bnepal/i.test(e.about);
const wanted = (e) => ofNepal(e) || (e.is !== 'party' && !(e.is === 'person' ? POWER.test(e.about) || (e.politics && !KNOWN_FOR.test(e.about)) : COUNTRYLIKE.test(e.about)));
const FREE = /^(?:cc0|public domain|pd\b|no restrictions|attribution$|godl-india|cc by(?:-sa)? \d(?:\.\d)?(?: [a-z]{2,3})?$)/i;

export async function buildNames({ log = console.log, max = Infinity } = {}) {
  fs.mkdirSync(partDir(), { recursive: true });
  const all = new Map(), item = (id) => { if (!all.has(id)) all.set(id, { id, src: new Set(), kind: new Set(), en: '', ne: [], hi: [], also: [], about: '', n: 0 }); return all.get(id); };
  const tell = (what) => (n, of) => { if (n === of || n % 10 === 0) log(`  ${what} ${n}/${of}`); };
  log('1/4 Lists');
  await each(Object.entries(LISTS), 1, 4, async ([[k, body]]) => { for (const [id] of await sparql(`SELECT DISTINCT ?x WHERE { ${body} }`)) if (/^Q\d+$/.test(id)) item(id).src.add(k); }, tell('lists'));
  await each(LIFE, 50, 1, async (t) => { for (const p of (await wiki('en.wikipedia.org', { titles: t.join('|'), redirects: '1', prop: 'pageprops', ppprop: 'wikibase_item' })).query.pages) if (p.pageprops?.wikibase_item) item(p.pageprops.wikibase_item).src.add('life'); }, tell('life in Nepal'));
  log(`2/4 Names of ${all.size}`);
  await each([...all.keys()].sort(), 150, 3, async (ids) => {
    const V = `VALUES ?x {${ids.map((i) => `wd:${i}`).join(' ')}}`;
    const rows = [...await sparql(`SELECT ?x ?k ?v WHERE { ${V} { VALUES (?p ?k) {${Object.entries(PROPS).map(([p, k]) => `(wdt:${p} "${k}")`).join(' ')}} ?x ?p ?v } UNION { ?x wikibase:sitelinks ?v. BIND("n" AS ?k) } }`),
      ...await sparql(`SELECT ?x ?k ?v WHERE { ${V} { VALUES ?l {"en" "ne" "hi" "mul"} ?x rdfs:label ?v. FILTER(LANG(?v)=?l) BIND(CONCAT("l-",?l) AS ?k) } UNION { VALUES ?l {"en" "ne" "hi"} ?x skos:altLabel ?v. FILTER(LANG(?v)=?l) BIND(CONCAT("a-",?l) AS ?k) } UNION { ?x schema:description ?v. FILTER(LANG(?v)="en") BIND("about" AS ?k) } UNION { ?a schema:about ?x; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?v. BIND("wen" AS ?k) } }`)];
    for (const [id, k, raw] of rows) {
      const e = item(id), v = raw.includes('Special:FilePath/') ? decodeURIComponent(raw.split('Special:FilePath/')[1]).replaceAll('_', ' ') : raw.replace('http://www.wikidata.org/entity/', '');
      if (k === 'kind') e.kind.add(v); else if (k === 'n') e.n = Number(v); else if (k === 'about') e.about = v; else if (k === 'l-en') e.en = v; else if (k === 'l-mul') e.en ||= v; else if (k === 'l-ne') e.ne.unshift(v); else if (k === 'a-ne') e.ne.push(v); else if (k === 'l-hi') e.hi.unshift(v); else if (k === 'a-hi') e.hi.push(v); else if (k === 'a-en') e.also.push(v); else if (k === 'logo' || k === 'flag') e[k] = v; else e[k] ??= v;
    }
  }, tell('names'));
  // Their recorded occupation tells who is a politician when the description does not.
  await each([...all.values()].filter((e) => e.kind.has('Q5') && !ofNepal(e)).map((e) => e.id).sort(), 300, 2, async (ids) => { for (const [id] of await sparql(`SELECT DISTINCT ?x WHERE { VALUES ?x {${ids.map((i) => `wd:${i}`).join(' ')}} VALUES ?j {wd:Q82955 wd:Q116 wd:Q372436 wd:Q193391 wd:Q2304859} ?x wdt:P106 ?j }`)) item(id).politics = true; }, tell('occupations'));
  const good = [...all.values()].filter((e) => { e.is = kindOf(e); if (!ofNepal(e)) e.flag = undefined; return e.en && e.is && wanted(e) && !DROP.test(e.about) && !(e.n < 8 && /\b(?:village|ward|settlement|municipality|development committee|locality)\b/i.test(e.about)) && !NEVER.test(`${e.en} ${e.about}`) && (e.pic || e.logo || e.flag || e.cat || e.wen); });
  // Something of Nepal without a picture of its own: the main picture of its Wikipedia page.
  const bare = good.filter((e) => ofNepal(e) || e.src.has('life')).filter((e) => e.wen && !e.pic && !e.logo && !e.flag), at50 = new Map(bare.map((e) => [e.wen, e]));
  await each([...at50.keys()].sort(), 50, 1, async (titles) => { for (const p of (await wiki('en.wikipedia.org', { titles: titles.join('|'), prop: 'pageimages', piprop: 'name', pilicense: 'free', pilimit: '50' })).query.pages) if (p.pageimage && at50.has(p.title) && /\.(?:jpe?g|png)$/i.test(p.pageimage)) at50.get(p.title).pic = p.pageimage.replaceAll('_', ' '); }, tell('pages'));
  log(`3/4 Pictures of ${good.length}`);
  // What is known about each file is kept, the most talked-about first, so a stopped run goes on where it was.
  const store = at('.cache/names/files.json'), files = new Map(Object.entries(readJSON(store, {}))), first = (e) => (/np-|life|nepal/.test([...e.src].join(' ')) ? 1e4 : 0) + e.n;
  const todo = [...new Set([...good].sort((a, b) => first(b) - first(a)).flatMap((e) => ['pic', 'logo', 'flag'].map((k) => e[k]).filter(Boolean)))].filter((f) => !files.has(f)).slice(0, max * 50);
  await each(todo, 50, 1, async (names) => {
    await sleep(1500); // one at a time, with a pause, as Wikimedia asks
    const j = await ask('https://commons.wikimedia.org/w/api.php', { method: 'POST', body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: names.map((f) => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'size|extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist' }) });
    const from = new Map((j.query?.normalized ?? []).map((x) => [x.to, x.from]));
    for (const p of j.query?.pages ?? []) { const i = p.imageinfo?.[0], m = i?.extmetadata ?? {}; files.set((from.get(p.title) ?? p.title).replace(/^File:/, ''), i ? { id: `wc${p.pageid}`, by: (m.Artist?.value ?? '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Unknown author', license: m.LicenseShortName?.value ?? '', w: i.width, h: i.height } : null); }
    writeFile(store, JSON.stringify(Object.fromEntries(files)));
  }, tell('pictures'));
  log('4/4 Writing the book');
  const list = good.map((e) => {
    const near = [...new Set([...e.ne, ...e.hi])].filter((x) => /[\u0900-\u097f]/.test(x) && x.length <= 60).map((x) => x.replace(/\s*\(.*\)$/, '')).slice(0, 8), also = [...new Set(e.also)].filter((x) => x !== e.en && x.length > 3 && x.length <= 50 && /^[ -~\u00c0-\u024f’–]+$/.test(x)).slice(0, 6);
    const pics = Object.fromEntries(['pic', 'logo', 'flag'].flatMap((k) => { const f = e[k] && files.get(e[k]); return f && FREE.test(f.license) ? [[k, { file: e[k], ...f }]] : []; }));
    return { id: e.id, en: e.en, kind: e.is, about: e.about.slice(0, 120), n: e.n, ...(near.length && { ne: near }), ...(also.length && { also }), ...(e.wen && e.wen !== e.en && { page: e.wen }), ...(e.wen && { wiki: true }), ...(e.cat && { cat: e.cat }), ...([...e.src].some((s) => s.startsWith('np-') || s === 'life') && { np: true }), ...pics };
  }).filter((e) => e.pic || e.logo || e.flag || e.cat || (e.wiki && (e.kind === 'party' || e.np))).sort((a, b) => b.n - a.n);
  writeFile(at('brand/names.json'), `{"made":"${new Date().toISOString().slice(0, 10)}","list":[\n${list.map((e) => JSON.stringify(e)).join(',\n')}\n]}\n`);
  return list;
}
