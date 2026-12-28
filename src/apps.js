// Real pictures of whatever a script names: app logos and screenshots from Apple's public app search,
// and brands, places, people and things from Wikipedia and Wikimedia Commons. Free, no key.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { at } from './config.js';
import { readJSON, run, sleep, writeFile, writeJSON } from './util.js';
import { conceptFor, norm } from './lexicon.js';
import { getPhoto, photosOf } from './photos.js';
import { bookOf } from './namebook.js';
import { fits, foreignPolitics, kindOf } from './context.js';
import { moveFile } from './platform.js';

const AGENT = { 'user-agent': 'content-factory/1.0 (personal video tool)' };
const WEEK = 7 * 864e5;
// name | App Store name | how people write it. One Nepali word each, or an English phrase.
const KNOWN = `
eSewa|eSewa|esewa,e-sewa,इसेवा,ईसेवा,ई-सेवा
Khalti|Khalti Digital Wallet|khalti,खल्ती
IME Pay|IME Pay|ime pay,imepay,आइएमई पे
Fonepay|Fonepay App|fonepay,phonepay,फोनपे
connectIPS|connectIPS|connectips,connect ips,कनेक्ट आइपिएस
Daraz|Daraz Online Shopping App|daraz,दराज
Pathao|Pathao|pathao,पठाओ
inDrive|inDrive|indrive,इनड्राइभ
Foodmandu|Foodmandu|foodmandu,फुडमान्डु
Nagarik App|Nagarik App|nagarik app,नागरिक एप
Hamro Patro|Hamro Patro|hamro patro,हाम्रो पात्रो
Ncell|Ncell App|ncell,एनसेल
Nepal Telecom|Nepal Telecom|nepal telecom,ntc,नेपाल टेलिकम
WhatsApp|WhatsApp|whatsapp,ह्वाट्सएप,व्हाट्सएप
Viber|Viber|viber,भाइबर
Messenger|Messenger|messenger,मेसेन्जर
Facebook|Facebook|facebook,फेसबुक
Instagram|Instagram|instagram,इन्स्टाग्राम,इन्स्टा
TikTok|TikTok|tiktok,टिकटक
YouTube|YouTube|youtube,युट्युब,युट्यूब
Telegram|Telegram|telegram app,टेलिग्राम
Gmail|Gmail|gmail,जिमेल
Google Maps|Google Maps|google maps,गुगल म्याप
Google Pay|Google Pay|google pay,गुगल पे
ChatGPT|ChatGPT|chatgpt,च्याटजिपिटी
Gemini|Google Gemini|gemini,जेमिनाई
Netflix|Netflix|netflix,नेटफ्लिक्स
LinkedIn|LinkedIn|linkedin,लिङ्कडइन
Zoom|Zoom|zoom meeting,zoom app
Duolingo|Duolingo|duolingo,डुओलिङ्गो
Canva|Canva|canva,क्यानभा
Snapchat|Snapchat|snapchat,स्न्यापच्याट
Spotify|Spotify|spotify
`.trim().split('\n').map((r) => { const [name, term, words] = r.split('|'); return { name, term, words: words.split(',') }; });
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SPOTS = KNOWN.map((k) => ({ ...k, re: new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${k.words.map(escape).join('|')})`, 'giu') }));
const LATIN = /^[A-Za-z]+$/;
const spot = (re, text) => [...text.matchAll(re)].filter((m) => { const next = text[m.index + m[0].length] ?? ''; return !(LATIN.test(m[0].slice(-1)) && /[a-z]/i.test(next)); });

/** Known apps in a text, with where they are said. */
export const appsIn = (text) => SPOTS.flatMap(({ name, re }) => spot(re, text).map((m) => ({ name, i: m.index, end: m.index + m[0].length }))).sort((a, b) => a.i - b.i);

// Words that are written in English letters inside Nepali but are not products.
const PLAIN = new Set('otp pin qr sms mms url usb gps sim wifi app apps link links web website email mail online offline login logout password account bank cash cashback comment follow share like subscribe click scan phone mobile internet network merchant payment pay setting settings screen sticker video audio photo reel reels story server cloud code coding data file folder computer laptop software hardware update download upload install scam hack hacker fake real free offer discount business company office visa passport german nepal nepali english high low the and for you your with ausbildung kyc atm pan tax vat id system training theoretical practical education certificate certificates school college university academic qualification qualifications background position positions language contract contracts document documents transcript transcripts translation supporting level apply application process visa interview salary experience skill skills vocational student students course courses class exam exams result results form career job jobs work worker employer employee health care doctor hospital medicine tips video life family time money information important note step steps test report program programme project service services support team manager customer market product products brand quality safe safety risk problem solution plan goal success dream future'.split(' '));
/** Names in a script that are worth looking up: English letters inside Nepali, or capitalised words in English. */
export function maybeApps(text) {
  const nepali = /[\u0900-\u097f]/.test(text);
  const known = appsIn(text);
  const one = nepali ? '[A-Za-z][A-Za-z0-9-]*' : '[A-Z][A-Za-z0-9-]*';
  return [...text.matchAll(new RegExp(`(?<![A-Za-z0-9])${one}(?: (?:${one}|\\d+))*(?![A-Za-z])`, 'g'))].flatMap((m) => {
    const starts = !nepali && (m.index === 0 || /[.?!"“]\s*$/.test(text.slice(0, m.index))); // a capital that only starts a sentence
    let name = m[0], i = m.index;
    const small = (w) => PLAIN.has(w.toLowerCase()) || STARTERS.has(w.toLowerCase()) || Boolean(conceptFor(w));
    while (name.includes(' ') && small(name.split(' ')[0])) { const n = name.indexOf(' ') + 1; name = name.slice(n); i += n; }
    if (name.length < 3 || !/[A-Za-z]{2}/.test(name) || (!name.includes(' ') && (small(name) || false))) return [];
    return known.some((k) => i < k.end && i + name.length > k.i) ? [] : [{ name: name.slice(0, 60), i, end: i + name.length, ...(starts && i === m.index && !name.includes(' ') && { weak: true }) }];
  });
}

const STARTERS = new Set('a an and are as at be but by can did do does every for from have here how if in into is it its let my no not now of on one or our she he so some that their then there these they this those to we what when where which who why will you your more most many just also after before because while with'.split(' '));

let last = 0;
/** One app from the App Store, or null when nothing has that name. */
export async function lookApp(name) {
  const known = KNOWN.find((k) => k.name === name), term = known?.term ?? name;
  const cache = at('.cache/apps', createHash('sha1').update('2:' + term.toLowerCase()).digest('hex') + '.json');
  if (fs.existsSync(cache) && Date.now() - fs.statSync(cache).mtimeMs < WEEK) return readJSON(cache);
  await sleep(process.env.CF_NO_DOTENV ? 0 : Math.max(0, last + 1500 - Date.now()));
  last = Date.now();
  const r = await fetch('https://itunes.apple.com/search?' + new URLSearchParams({ term, entity: 'software', country: 'np', limit: '8' }), { headers: AGENT, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`App Store answered ${r.status}`);
  const app = pickApp(name, term, (await r.json()).results ?? [], Boolean(known));
  writeJSON(cache, app);
  return app;
}
const plain = (s) => norm(s).replace(/[^\p{L}\p{M}\p{N}]/gu, '');
/** Only an app that really has this name, never just a similar result. */
export function pickApp(name, term, results, known) {
  const want = [plain(term), plain(name)];
  const hit = results.find((x) => want.includes(plain(x.trackName))) ?? results.find((x) => [term, name].some((w) => new RegExp(`^${escape(w)}(?:\\s*[:|,(–—-]|\\s+app\\b|$)`, 'iu').test(x.trackName)) && (known || x.userRatingCount >= 200));
  if (!hit || (!known && !(hit.userRatingCount >= 50))) return null;
  const shots = (hit.screenshotUrls ?? []).slice(0, 8);
  return { id: hit.trackId, name, title: hit.trackName, by: hit.sellerName ?? '', page: String(hit.trackViewUrl ?? '').split('?')[0], icon: hit.artworkUrl512 ?? hit.artworkUrl100 ?? null, shots };
}

const big = (url, size) => url.replace(/\/\d+x\d+[a-z]*\.(?:png|jpe?g|webp)$/i, `/${size}bb.jpg`);
async function save(url, size, file) {
  if (fs.existsSync(file)) return file;
  const u = new URL(big(url, size));
  if (u.protocol !== 'https:' || !u.host.endsWith('.mzstatic.com')) throw new Error('unexpected App Store link');
  const r = await fetch(u, { headers: AGENT, signal: AbortSignal.timeout(40_000) });
  if (!r.ok) throw new Error(`App Store answered ${r.status}`);
  const raw = `${file}.raw`;
  try {
    writeFile(raw, Buffer.from(await r.arrayBuffer()));
    await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', "scale='min(iw,1080)':-2", '-frames:v', '1', '-update', '1', '-q:v', '3', `${file}.tmp.jpg`]);
    moveFile(`${file}.tmp.jpg`, file);
  } finally { fs.rmSync(raw, { force: true }); }
  return file;
}
const wikiPage = (p) => (!p || p.missing || p.pageprops?.disambiguation !== undefined ? null : p);
let asked = 0;
/** Asks Wikipedia, at the pace it allows. */
export async function askWiki(lang, params, tries = 4) {
  for (let n = 0; ; n++) {
    await sleep(process.env.CF_NO_DOTENV ? 0 : Math.max(0, asked + 1200 - Date.now()));
    asked = Date.now();
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams(Object.entries({ action: 'query', format: 'json', formatversion: '2', redirects: '1', ...params }).filter(([, v]) => v)), { headers: AGENT, signal: AbortSignal.timeout(15_000) });
    if (r.ok) return (await r.json()).query ?? {};
    await r.text();
    if (n >= tries - 1 || (r.status !== 429 && r.status < 500)) throw new Error(`Wikipedia answered ${r.status}`);
    await sleep(Math.min(20, Number(r.headers.get('retry-after')) || 3 + n * 3) * 1000); // Wikipedia asks fast callers to wait
  }
}
const wiki = async (lang, params, tries) => (await askWiki(lang, { ...ABOUT, ...params }, tries)).pages ?? [];
const ELSEWHERE = /\b(?:bank|company|school|college|hospital|university|newspaper|channel|supermarket)\b.*\bin (?!Nepal)/i;
// What a page is about, its main picture, and where Wikimedia keeps photos of the same thing.
const ABOUT = { prop: 'pageimages|pageprops|info|iwlinks', inprop: 'url', piprop: 'thumbnail|name', pithumbsize: '960', pilicense: 'any', iwprefix: 'commons', iwlimit: 'max' };
const thingFile = (name) => at('.cache/things', createHash('sha1').update('4:' + name.toLowerCase()).digest('hex') + '.json');
const fresh = (file) => fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < WEEK;
const toThing = (name, page) => ({ name, title: page.title.replace(/\s*\(.*\)$/, ''), about: page.pageprops?.['wikibase-shortdesc'] ?? '', lead: page.pageimage ?? null, group: page.iwlinks?.map((l) => /^Category:(.+)$/.exec(l.title)?.[1]).find(Boolean) ?? null, page: page.fullurl, image: page.thumbnail?.source ?? null, logo: /logo|wordmark|\.svg$/i.test(page.pageimage ?? '') && !/map|flag|location/i.test(page.pageimage ?? '') });
const exactly = new Map(); // pages already seen for names that need a closer look
/** Reads what many names are in one go, so a long script does not need a question for each word. */
export async function readThings(names) {
  const todo = [...new Set(names)].filter((n) => !fresh(thingFile(n)));
  for (let k = 0; k < todo.length; k += 50) {
    const part = todo.slice(k, k + 50), q = await askWiki('en', { titles: part.join('|'), ...ABOUT, pilimit: 'max' });
    const to = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((x) => [x.from, x.to])), end = (n) => { let x = n; for (let i = 0; i < 3 && to.has(x); i++) x = to.get(x); return x; };
    const pages = new Map((q.pages ?? []).map((p) => [p.title, p]));
    // A page of exactly this name is settled here, and so is a page under another name that is no brand, person or town.
    for (const n of part) {
      const p = wikiPage(pages.get(end(n)));
      if (p && (p.title.toLowerCase() === n.toLowerCase() || !['brand', 'person', 'spot', 'work'].includes(kindOf(p.pageprops?.['wikibase-shortdesc'])))) writeJSON(thingFile(n), { list: [toThing(n, p)], shared: false }); else exactly.set(n, p);
    }
  }
}
/**
 * The brand, place, person or thing of this name on Wikipedia that the script is talking about, or null.
 * @param said { word, sentence, study } where it is said. Without it, the best known one.
 */
export async function lookThing(name, said = null) {
  const { list: all, shared } = await namesakes(name), list = all.filter((t) => !foreignPolitics(t.title, t.about));
  return (said ? list.find((t) => fits(t, { ...said, shared })) : list[0]) ?? null;
}
/** Everything that carries a name, the best known first. */
async function namesakes(name) {
  const cache = thingFile(name);
  if (fresh(cache)) return readJSON(cache);
  // The page must really carry this name: "Goldstar" is not "Gold star", and a bank of the same name abroad is not the Nepali one.
  const low = (x) => x.toLowerCase().replace(/\s*\(.*\)$/, ''), carries = (p) => ` ${low(p.title)} `.includes(` ${low(name)} `), nepal = (p) => /nepal/i.test(`${p.title} ${p.pageprops?.['wikibase-shortdesc'] ?? ''}`);
  const exact = [exactly.has(name) ? exactly.get(name) : wikiPage((await wiki('en', { titles: name }))[0])].find((p) => p && carries(p)) ?? null;
  let found = [exact];
  // "slightly emotional tone" is no name. When Wikipedia is busy, a name stays unknown and the sentence is pictured instead.
  if (!exact && name === name.toLowerCase()) found = []; else if (!exact || low(exact.title) !== low(name)) {
    const more = (await wiki('en', { generator: 'search', gsrsearch: `intitle:"${name.replace(/"/g, '')}"`, gsrlimit: '10' }, 1)).sort((x, y) => x.index - y.index).map(wikiPage).filter((p) => p && carries(p));
    found = [more.find((p) => nepal(p) && low(p.title).startsWith(low(name))), ...more.filter((p) => low(p.title) === low(name)), exact && !ELSEWHERE.test(exact.pageprops?.['wikibase-shortdesc'] ?? '') ? exact : null];
  }
  const list = [...new Map(found.filter(Boolean).map((p) => [p.title, toThing(name, p)])).values()], out = { list, shared: list.length > 1 || !exact };
  writeJSON(cache, out);
  return out;
}
const APPLIKE = /एप|एप्लिकेसन|सफ्टवेयर|डाउनलोड|लगइन|इन्स्टल|\bapps?\b|application|software|download|log ?in|install/iu;
/** Is there a real picture of what this name means in the script? Known apps count even when offline. */
export async function known(name, weak = false, said = null) {
  if (KNOWN.some((k) => k.name === name) || bookOf(name)) return true;
  const thing = await lookThing(name, said).catch(() => null);
  // A single capitalised word that only starts a sentence must clearly be a name.
  if (weak) return NAMELIKE.test(thing?.about ?? '');
  // Many apps carry an ordinary word as their name, so an app must be what the sentence is about.
  return Boolean(thing ?? (!said || APPLIKE.test(said.sentence) ? await lookApp(name) : null));
}

/** A picture of a named thing: its logo first when it has one, then photos of it. */
export async function getThing(name, view, dir, seen, said = null) {
  const thing = await lookThing(name, said);
  if (!thing) return null;
  const logo = async () => {
    if (!thing.logo || !thing.image) return null;
    const u = new URL(thing.image);
    if (u.protocol === 'https:' && ['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(u.host)) {
      const r = await fetch(u, { headers: AGENT, signal: AbortSignal.timeout(30_000) });
      if (r.ok) {
        const id = `logo${createHash('sha1').update(thing.image).digest('hex').slice(0, 12)}`, file = path.join(dir, `${id}.jpg`);
        fs.mkdirSync(dir, { recursive: true }); writeFile(`${file}.raw`, Buffer.from(await r.arrayBuffer()));
        // Logos are often see-through, so they are placed on white.
        try { await run('ffmpeg', ['-v', 'error', '-y', '-i', `${file}.raw`, '-filter_complex', '[0]format=rgba,scale=760:620:force_original_aspect_ratio=decrease[l];color=white:s=900x760[b];[b][l]overlay=(W-w)/2:(H-h)/2:format=auto', '-frames:v', '1', '-update', '1', '-q:v', '3', file]); } finally { fs.rmSync(`${file}.raw`, { force: true }); }
        return { id, app: true, plain: true, title: thing.title, by: 'Wikipedia', page: thing.page, view, file: path.posix.join('broll', `${id}.jpg`), icon: null };
      }
    }
    return null;
  };
  if (view % 3 === 0) { const l = await logo().catch(() => null); if (l) return l; }
  if (seen.only === 'logo') return null;
  fs.mkdirSync(dir, { recursive: true });
  let p = null, failed = null;
  try { p = await getPhoto(thing.title, dir, { ...seen, list: await photosOf(thing, kindOf(thing.about)) }); } catch (e) { failed = e; }
  if (!p) { const l = await logo(); if (l) return l; if (failed) throw failed; }
  return p && { id: p.id, photo: true, file: path.posix.join('broll', `${p.id}.jpg`), page: p.page, by: p.by, license: p.license, title: p.title, ratio: p.w / p.h, view };
}

/** Downloads the logo and one screenshot (kept between reels) and copies them into the reel. */
export async function getApp(name, view, dir) {
  const app = await lookApp(name);
  if (!app) return null;
  fs.mkdirSync(at('.cache/app-files'), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
  const n = app.shots.length ? view % app.shots.length : null, out = {};
  for (const [key, url, size, file] of [['icon', app.icon, '600x600', `app${app.id}-icon.jpg`], ['file', app.shots[n], '1290x2796', `app${app.id}-${n}.jpg`]]) {
    if (!url) continue;
    fs.copyFileSync(await save(url, size, at('.cache/app-files', file)), path.join(dir, file));
    out[key] = path.posix.join('broll', file);
  }
  if (!out.icon && !out.file) return null;
  return { id: `app${app.id}-${n}`, app: true, title: app.title, by: app.by, page: app.page, view: n ?? 0, file: out.file ?? out.icon, icon: out.icon ?? null, plain: !out.file };
}

/** Where Wikimedia keeps a file, as a picture of a useful size. */
export function commonsUrl(file, w = 0) {
  const f = file.replaceAll(' ', '_'), md5 = createHash('md5').update(f).digest('hex'), dir = `${md5[0]}/${md5.slice(0, 2)}/${encodeURIComponent(f)}`, drawn = /\.svg$/i.test(f);
  return `https://upload.wikimedia.org/wikipedia/commons/${drawn || w > 1280 ? `thumb/${dir}/1280px-${encodeURIComponent(f)}${drawn ? '.png' : ''}` : dir}`;
}
const commonsPage = (file) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}`;
/** A logo or flag, often see-through, placed on white. */
async function markCard(m, title, view, dir) {
  const kept = at('.cache/marks', `${m.id}.jpg`), name = `mark${m.id}.jpg`;
  if (!fs.existsSync(kept)) {
    const r = await fetch(commonsUrl(m.file, m.w), { headers: AGENT, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error(`Wikimedia Commons answered ${r.status}`);
    writeFile(`${kept}.raw`, Buffer.from(await r.arrayBuffer()));
    try { await run('ffmpeg', ['-v', 'error', '-y', '-i', `${kept}.raw`, '-filter_complex', '[0]format=rgba,scale=760:620:force_original_aspect_ratio=decrease[l];color=white:s=900x760[b];[b][l]overlay=(W-w)/2:(H-h)/2:format=auto', '-frames:v', '1', '-update', '1', '-q:v', '3', `${kept}.tmp.jpg`]); moveFile(`${kept}.tmp.jpg`, kept); } finally { fs.rmSync(`${kept}.raw`, { force: true }); }
  }
  fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(kept, path.join(dir, name));
  return { id: `mark${m.id}`, app: true, plain: true, title, by: m.by, license: m.license, page: commonsPage(m.file), view, file: path.posix.join('broll', name), icon: null };
}
/** A picture of something in the name book: its flag or logo when that is meant, otherwise photos of it. */
async function getBook({ e, view: wants }, view, dir, seen) {
  const mark = wants ? e[wants] : ['party', 'group'].includes(e.kind) ? e.logo ?? e.flag : e.kind === 'country' ? e.flag : null;
  if (mark && (wants || view % 3 === 0)) return markCard(mark, wants ? `${e.en}, ${wants}` : e.en, view, dir);
  const lead = e.pic && /\.(?:jpe?g|png|webp|tiff?)$/i.test(e.pic.file) && !(e.kind === 'country') ? [{ ...e.pic, title: e.pic.file.replace(/\.\w+$/, ''), page: commonsPage(e.pic.file), url: commonsUrl(e.pic.file, e.pic.w), sure: true }] : [];
  // Its own picture first. More are looked up only when that one was already shown.
  const first = lead.find((h) => !seen.skip?.has(h.id) && !(view > 0 && seen.recent?.includes(h.id)) && view % 4 === 0);
  let p = null, failed = null;
  // The search for more never holds up a video: after a while the exact picture from the book is taken.
  const freer = first ? [] : Promise.race([photosOf({ title: e.en, lead: null, group: e.cat ?? null }, e.kind === 'person' ? 'person' : 'landmark'), sleep(lead.length ? 9000 : 40_000).then(() => [])]).catch((x) => { if (lead.length) return []; throw x; });
  try { p = first ? await getPhoto(e.en, dir, { ...seen, list: [first] }) : null; if (!p) p = await getPhoto(e.en, dir, { ...seen, list: [...await freer, ...lead] }); } catch (x) { failed = x; }
  if (p) return { id: p.id, photo: true, file: path.posix.join('broll', `${p.id}.jpg`), page: p.page, by: p.by, license: p.license, title: p.title, ratio: p.w / p.h, view };
  if (mark) return markCard(mark, e.en, view, dir);
  if (failed) throw failed;
  return null;
}

const NAMELIKE = /\b(?:company|brand|manufacturer|corporation|airline|born|city|town|district|capital|temple|mountain|river|lake|app|platform|software|chatbot|footballer|cricketer|actor|singer|country in|smartphone|car|motorcycle)\b/i;
const SOFTWARE = /\b(?:app|application|software|platform|service|website|network|wallet|bank|browser|chatbot|company|e-commerce|game)\b/i;
/** The real picture of anything that is named. Apps show their screens; brands, places, people and things show photos. */
export async function getNamed(name, view, dir, seen, said = null) {
  if (KNOWN.some((k) => k.name === name)) return await getApp(name, view, dir) ?? getThing(name, view, dir, seen);
  const kept = bookOf(name);
  // A party or company whose logo is not on Commons: Wikipedia's own page may show it.
  if (kept && !kept.view && view % 3 === 0 && ['party', 'group'].includes(kept.e.kind) && !kept.e.logo && !kept.e.flag && kept.e.wiki) { const got = await getThing(kept.e.page ?? name, 0, dir, { ...seen, only: 'logo' }).catch(() => null); if (got) return { ...got, view }; }
  if (kept) { const got = await getBook(kept, view, dir, seen); if (got || kept.view) return got; name = kept.e.page ?? name; said = null; }
  let thing = null, failed = null;
  try { thing = await lookThing(name, said); } catch (e) { failed = e; }
  const app = !said || APPLIKE.test(said.sentence) || kindOf(thing?.about) === 'brand';
  const order = !thing ? (app ? [getApp] : []) : SOFTWARE.test(thing.about) ? [getApp, getThing] : app ? [getThing, getApp] : [getThing];
  for (const get of order) { try { const got = await get(name, view, dir, seen, said); if (got) return got; } catch (e) { failed = e; } }
  if (failed) throw failed;
  return null;
}
