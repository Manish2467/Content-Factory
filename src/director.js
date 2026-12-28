// Chooses what is on screen, and when, from the words themselves. No AI needed.
// Graphs only ever show numbers that are in the script.
import { nepaliNumber, displayText, detectLanguage } from './normalize.js';
import { CONCEPTS, aboutBaby, bare, conceptFor, isAbroad, nepaliWords, norm, queryFor } from './lexicon.js';
import { appsIn, askWiki, known, maybeApps, readThings } from './apps.js';
import { namesIn } from './namebook.js';
import { isPerson, saysNothing, senseOf, sentenceAt, study } from './context.js';
import { MAX_SHOTS } from './script.js';
import { borrowed } from './meaning.js';
import { far, sound } from './listen.js';
import { COMMON as EVERYDAY } from './nepali-words.js';
import { namedAfter, sortPictures } from './pictures.js';
import { hasScene, isDrawn, mood, restyle, styleOf } from './animations.js';

const ascii = (s) => s.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966);
const NE_NUM = new Map(Array.from({ length: 101 }, (_, n) => [norm(nepaliNumber(n)), n]));
for (const [w, n] of Object.entries({ दस: 10, दश: 10, पाच: 5, छः: 6, डेढ: 1.5, अढाई: 2.5, साढेदुई: 2.5 })) NE_NUM.set(norm(w), n);
const EN_NUM = new Map('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ').map((w, n) => [w, n]).concat([['thirty', 30], ['forty', 40], ['fifty', 50], ['sixty', 60], ['seventy', 70], ['eighty', 80], ['ninety', 90]]));
const TIMES = new Map(Object.entries({ सय: 100, हजार: 1e3, लाख: 1e5, करोड: 1e7, अर्ब: 1e9, hundred: 100, thousand: 1e3, lakh: 1e5, million: 1e6, crore: 1e7, billion: 1e9 }).map(([k, v]) => [norm(k), v]));
const UNITS = new Map();
for (const [ne, ...words] of [['वर्ष', 'बर्ष', 'years', 'year'], ['महिना', 'months', 'month'], ['हप्ता', 'weeks', 'week'], ['दिन', 'days', 'day'], ['घण्टा', 'hours', 'hour'], ['मिनेट', 'minutes', 'minute'], ['सेकेन्ड', 'seconds', 'second'], ['जना', 'people', 'persons'], ['किलोमिटर', 'km', 'kilometres', 'kilometers'], ['किलो', 'kg'], ['पटक', 'times'], ['%', 'प्रतिशत', 'percent'], ['रुपैयाँ', 'रुपैया', 'rupees', 'rupee'], ['यूरो', 'युरो', 'euros', 'euro'], ['डलर', 'dollars', 'dollar']]) {
  for (const w of [ne, ...words]) UNITS.set(norm(w), { ne, en: words.find((x) => /^[a-z]/.test(x)) ?? ne });
}
const MONEY = { 'रुपैयाँ': 'रु. ', 'यूरो': '€', 'डलर': '$' };
const TIME = ['वर्ष', 'महिना', 'हप्ता', 'दिन', 'घण्टा', 'मिनेट', 'सेकेन्ड'];

function tokens(text) {
  return [...text.matchAll(/[\d०-९][\d०-९,]*(?:\.[\d०-९]+)?|%|€|\$|(?:रु|रू|Rs)\.?(?=\s*[\d०-९])|[\p{L}\p{M}]+/gu)].map((m, k, all) => {
    const prev = all[k - 1], gap = prev ? text.slice(prev.index + prev[0].length, m.index) : '';
    return { t: m[0], i: m.index, end: m.index + m[0].length, gap, breaks: /[।.?!,;]/.test(gap) };
  });
}
/** Reads "साढे तीन", "two and a half", "5 लाख", "१,५००" at token k. */
function numberAt(ts, k) {
  let add = 0, n = k;
  const word = (x) => (x ? norm(x.t) : '');
  if (word(ts[n]) === norm('साढे')) { add = 0.5; n++; } else if (word(ts[n]) === norm('सवा')) { add = 0.25; n++; } else if (word(ts[n]) === norm('पौने')) { add = -0.25; n++; }
  const w = ts[n]; if (!w || (n > k && w.breaks)) return null;
  const digits = /^[\d०-९]/.test(w.t);
  let v = digits ? Number(ascii(w.t).replace(/,/g, '')) : NE_NUM.get(word(w)) ?? NE_NUM.get(bare(w.t)) ?? EN_NUM.get(w.t.toLowerCase());
  if (v === undefined || !Number.isFinite(v)) return null;
  v += add; n++;
  if (word(ts[n]) === 'and' && word(ts[n + 1]) === 'a' && word(ts[n + 2]) === 'half') { v += 0.5; n += 3; }
  let scaled = false;
  for (let m; ts[n] && !ts[n].breaks && (m = TIMES.get(norm(ts[n].t)) ?? TIMES.get(bare(ts[n].t))); n++) { v *= m; scaled = true; }
  return { v, next: n, digits, scaled, i: ts[k].i, half: add !== 0 };
}
const unitAt = (ts, n) => (ts[n] && !ts[n].breaks ? UNITS.get(norm(ts[n].t)) ?? UNITS.get(bare(ts[n].t)) : null) ?? null;
const between = (x) => x && ['देखि', 'to', 'बाट'].some((w) => norm(x.t) === norm(w) || norm(x.t).endsWith(norm('देखि')));

function numbers(text, lang) {
  const ts = tokens(text), out = [], L = (ne, en) => (lang === 'en' ? en : ne);
  const points = []; // year -> value pairs become a graph
  for (let k = 0; k < ts.length; k++) {
    const a = numberAt(ts, k);
    if (!a) continue;
    // A range: "दुई देखि साढे तीन वर्ष", "2-3 years"
    let j = a.next, joined = between(ts[j]) ? ++j : ts[j] && /^\s*[-–]\s*$/.test(ts[j].gap) ? j : 0;
    if (!joined && ts[k] && ts[a.next - 1] && norm(ts[a.next - 1].t).endsWith(norm('देखि'))) joined = a.next;
    const b = joined ? numberAt(ts, joined) : null, bu = b && unitAt(ts, b.next);
    if (b && bu && b.v > a.v && b.v <= 1000) {
      const max = Math.max(Math.ceil(b.v) + 1, 2);
      out.push({ i: a.i, w: 6, label: TIME.includes(bu.ne) ? L('अवधि', 'Duration') : undefined, visual: { type: 'diagram', style: 'range', from: a.v, to: b.v, max, unit: L(bu.ne, bu.en) } });
      k = b.next; continue;
    }
    const year = a.digits && !a.scaled && Number.isInteger(a.v) && a.v >= 1950 && a.v <= 2100 && !unitAt(ts, a.next);
    if (year) {
      for (let n = a.next; n < Math.min(ts.length, a.next + 5) && !/[।?!]/.test(ts[n].gap); n++) {
        const v = numberAt(ts, n);
        if (v && (v.digits || v.scaled) && !(v.v >= 1950 && v.v <= 2100 && !unitAt(ts, v.next) && !v.scaled)) { const u = unitAt(ts, v.next); points.push({ label: String(a.v), value: v.v, i: a.i, unit: u ? L(u.ne, u.en) : '' }); k = v.next - 1; break; }
      }
      continue;
    }
    const u = unitAt(ts, a.next), before = ts[k - 1]?.t ?? '';
    const money = /^(रु|रू|Rs)/.test(before) ? 'रु. ' : before === '€' || before === '$' ? before : u && MONEY[u.ne];
    const single = !a.digits && !a.scaled && a.v < 2 && !a.half; // "एक जना" is not a statistic
    if (!single && (money || u) && (a.digits || a.scaled || u)) {
      const label = money ? L('रकम', 'Amount') : u.ne === '%' ? undefined : TIME.includes(u.ne) ? L('समय', 'Time') : undefined;
      if (a.v >= 2) out.push({ i: a.i, w: 5, label, visual: { type: 'diagram', style: 'counter', from: 0, to: a.v, prefix: money || '', suffix: money ? '' : u.ne === '%' ? '%' : ` ${L(u.ne, u.en)}`.slice(0, 12) } });
    }
    k = a.next - 1;
  }
  if (points.length >= 2) out.push({ i: points[0].i, w: 7, visual: { type: 'diagram', style: points.length > 3 ? 'line' : 'bars', data: points.slice(0, 6).map(({ label, value }) => ({ label, value })), unit: points[0].unit } });
  return out;
}

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
function languageLevel(text, lang) {
  if (!/भाषा|स्तर|language|level|german|जर्मन|english|अंग्रेजी/i.test(text)) return [];
  const found = [], pattern = /\b([ABC])\s?-?([12])\b|(?<![\p{L}\p{M}])(ए|बी|बि|सी|सि)\s*-?\s*(वान|वन|१|1|टु|टू|२|2)(?![\p{L}\p{M}])/gu;
  for (const m of text.matchAll(pattern)) {
    const letter = m[1] ?? { ए: 'A', बी: 'B', बि: 'B', सी: 'C', सि: 'C' }[m[3]];
    const n = m[2] ?? (/वान|वन|१|1/.test(m[4]) ? '1' : '2');
    found.push({ i: m.index, on: LEVELS.indexOf(letter + n) });
  }
  return found.length ? [{ i: found[0].i, w: 7, label: lang === 'en' ? 'Language level' : 'भाषाको स्तर', visual: { type: 'diagram', style: 'levels', items: LEVELS, on: [...new Set(found.map((f) => f.on))] } }] : [];
}

/** Three or more instructions in a row: "सिक्नुहोस्, काम गर्नुहोस्, कमाउनुहोस्..." */
function instructions(text) {
  const parts = [...text.matchAll(/[^।.?!,]*?नुहोस्/gu)].map((m) => m[0].replace(/^\s*(?:र|अनि)\s+/u, '').trim());
  if (parts.length < 3 || parts.length > 5) return [];
  const short = (t) => { while (t.length > 28 && t.includes(' ')) t = t.slice(t.indexOf(' ') + 1); return t.slice(0, 28); };
  return [{ i: 0, w: 8, whole: true, visual: { type: 'diagram', style: 'steps', items: parts.map(short) } }];
}

const phrase = (text, i) => { let e = Math.min(text.length, i + 26); while (e < text.length && e > i + 1 && !/\s/.test(text[e])) e--; return (e > i + 1 ? text.slice(i, e) : text.slice(i, i + 26)).trim(); };

// Named after the kind of thing being listed when the script says it, otherwise after the items.
const KIND = [[/क्षेत्र/u, 'क्षेत्रहरू'], [/देश/u, 'देशहरू'], [/विषय/u, 'विषयहरू'], [/\b(?:fields?|sectors?|industries)\b/i, 'Fields'], [/\bcountries\b/i, 'Countries'], [/\bjobs?\b/i, 'Jobs']];
const listTitle = (text, labels) => KIND.find(([re]) => re.test(text))?.[1] ?? `${labels[0]}, ${labels[1]}…`;

// A Nepali word spelled another way (अधुवा for अदुवा) is known by its sound, when only one word sounds like it.
let heard = null;
const everyday = new Set([...EVERYDAY].flatMap((w) => [norm(w), bare(w)]));
export function meaning(word) {
  const c = conceptFor(word); if (c || !/^[\u0900-\u097f]{4,}$/.test(word) || everyday.has(norm(word)) || everyday.has(bare(word))) return c;
  if (!heard) { heard = new Map(); for (const [w, x] of nepaliWords()) { const s = sound(w); if (s.length >= 5) heard.set(s, heard.has(s) && heard.get(s) !== x ? null : x); } }
  return heard.get(sound(norm(word))) ?? heard.get(sound(bare(word))) ?? null;
}
/** What the owner said a word means, in English: a known thing, or a picture of that name. */
export function explained(word, means) {
  const en = means[bare(word)]; if (!en) return null;
  const c = en.split(' ').map(conceptFor).filter(Boolean).sort((a, b) => b.weight - a.weight)[0];
  // "process" or "hope" is explained, but there is nothing to photograph: weight 0 keeps it out of the picture.
  return en.includes(' ') || !c ? conceptFor(en) ?? conceptFor(en.replace(/[ -]/g, '')) ?? { ne: word, en, weight: VAGUE.test(en) ? 0 : 3, query: en, told: true } : c;
}
// Another country right before the word flag.
const OTHER_FLAG = /(?:जापान|भारत|इन्डिया|चीन|चाइना|अमेरिका|बेलायत|फ्रान्स|जर्मनी|इटाली|स्पेन|पोर्चुगल|रुस|रूस|युक्रेन|पाकिस्तान|बंगलादेश|बङ्गलादेश|भुटान|श्रीलंका|श्रीलङ्का|माल्दिभ्स|अफगानिस्तान|कोरिया|मलेसिया|थाइल्यान्ड|सिंगापुर|इन्डोनेसिया|भियतनाम|कतार|साउदी|साउदी अरब|यूएई|दुबई|कुवेत|बहराइन|ओमान|इजरायल|इरान|इराक|टर्की|अस्ट्रेलिया|न्युजिल्यान्ड|क्यानडा|ब्राजिल|अर्जेन्टिना|मेक्सिको|पोल्यान्ड|रोमानिया|स्विट्जरल्यान्ड|विदेश|विदेशी|japan(?:ese)?|indian?|chin(?:a|ese)|americ(?:a|an)|u\.?s\.?a?|uk|british|french|france|german(?:y)?|russian?|pakistani?|korean?)(?:को|का|की|ी|ली|'s|’s)?(?:\s+(?:राष्ट्रिय|national))?\s+$/iu;
/** Everything in one scene worth showing. */
const POISON = /मोनो|कार्बन|रङ्गहीन|रंगहीन|गन्धहीन|विषालु|विषाक्त/u;
const KIDS = CONCEPTS.find((c) => c.en === 'Children'), BABY = CONCEPTS.find((c) => c.en === 'Baby'), FEEDING = CONCEPTS.find((c) => c.en === 'Feeding'), NAP = CONCEPTS.find((c) => c.en === 'Sleeping baby'), BADGAS = CONCEPTS.find((c) => c.en === 'Carbon monoxide'), NEPAL = CONCEPTS.find((c) => c.en === 'Nepal');
export function ideas(text, lang, baby = false, means = {}, script = study([text]), part = script.all === text ? 0 : -1) {
  const seen = new Map(), photos = [];
  for (const m of text.matchAll(/[\p{L}\p{M}-]+/gu)) {
    if (part >= 0 && isPerson(script, part, m.index, m.index + m[0].length)) continue; // Sagar Thapa is not the sea
    if (appsIn(m[0]).length) continue; // टिकटक is the app, shown for real
    const sense = senseOf(m[0], text, m.index), here = sense === undefined ? explained(m[0], means) ?? undefined : sense; // the words around it decide between two meanings
    if (here === null || here?.weight === 0) continue;
    let c = here ?? meaning(m[0]);
    // "ग्यास" is the cooking gas, unless the words around it are about poisonous fumes.
    if (c?.en === 'Gas cylinder' && /^(?:ग्यास|ग्याँस)/u.test(m[0]) && POISON.test(text.slice(Math.max(0, m.index - 30), m.index + 40))) c = BADGAS;
    if (baby && c === KIDS) c = BABY;
    if (baby && c?.en === 'Milk') c = FEEDING;
    if (baby && c?.en === 'Sleep') c = NAP;
    if (baby && c?.en === 'Security') continue; // safety of a child, not a padlock
    if (!c || (c.en === 'Certificate' && /[\d०-९]\s*$/u.test(text.slice(0, m.index)))) continue; // "३८ डिग्री" is a temperature
    if (seen.has(c) && m.index - seen.get(c) < 25) continue;
    seen.set(c, m.index);
    if (c.query === 'flag of Nepal' && (OTHER_FLAG.test(text.slice(Math.max(0, m.index - 30), m.index)) || /^\s+of\s+(?!nepal|our|the\b)/i.test(text.slice(m.index + m[0].length)) || (photos.length && isAbroad(photos.at(-1).concept) && m.index - photos.at(-1).end < 6))) continue; // Japan's flag is not the flag of Nepal
    photos.push({ i: m.index, end: m.index + m[0].length, w: c.weight, concept: c, label: lang === 'en' ? c.en : c.ne, visual: { type: 'photo', query: c.query } });
  }
  // A spoken list ("नर्सिङ, होटल, आईटी, अटोमोबाइल") becomes a wall of photos, one per item.
  const groups = [];
  for (let a = 0; a < photos.length; a++) {
    let b = a;
    const joined = (x, y) => { const g = text.slice(x.end, y.i); return g.length <= 26 && (g.match(/[\p{L}\p{M}]{2,}/gu) ?? []).length <= 2 && !/[।.?!]/.test(g) && /,|(?:^|\s)(?:र|तथा|वा|and|or)\s/u.test(g); };
    while (photos[b + 1] && photos[b + 1].w >= 2 && photos[b].w >= 2 && b - a < 3 && joined(photos[b], photos[b + 1])) b++;
    // Two things said one right after the other share the screen too: each alone would only flash by.
    if (b - a >= 2 || (b - a === 1 && photos[b].i - photos[a].i < 14 && photos[b].w > 2 && photos[a].w > 2)) { groups.push({ i: photos[a].i, w: 7, members: photos.slice(a, b + 1), label: listTitle(text, photos.slice(a, b + 1).map((p) => p.label)), visual: { type: 'photos', items: photos.slice(a, b + 1).map((p) => ({ query: p.visual.query, label: p.label, on: phrase(text, p.i) })) } }); a = b; }
  }
  const grouped = new Set(groups.flatMap((g) => g.members));
  return [...photos.filter((p) => !grouped.has(p)), ...groups, ...numbers(text, lang), ...languageLevel(text, lang), ...instructions(text)];
}

// A picture changes when the words give a new one, at the word itself (a voice says about 13 characters a second).
// Between two commas or full stops, each part with something to show gets its own picture. QUICK is about a second.
const LINE = 38, SHORT = 22, LONG = 54, QUICK = 12, EARLY = 40;
/** Splits a scene into short lines, at punctuation where possible. Every line gets its own picture. */
export function lines(text, found = []) {
  const has = (a, b) => found.some((f) => f.i >= a && f.i < b);
  const cuts = [0];
  for (const m of text.matchAll(/[।.?!,;:…]+["”’)]*\s+|\s+[—–-]\s+/gu)) cuts.push(m.index + m[0].length);
  const parts = cuts.map((c, k) => [c, cuts[k + 1] ?? text.length]).flatMap(([a, b]) => {
    const n = Math.max(1, Math.round((b - a) / LINE)); if (b - a <= LONG) return [[a, b]];
    const at = [a]; for (let k = 1; k < n; k++) { const want = a + ((b - a) * k) / n, sp = text.lastIndexOf(' ', want) + 1; if (sp - at.at(-1) >= SHORT / 2) at.push(sp); }
    return at.map((x, k) => [x, at[k + 1] ?? b]);
  });
  const out = [];
  for (const [i, end] of parts) { const p = out.at(-1); if (p && (p.end - p.i < SHORT || end - i < SHORT / 2) && end - p.i <= LONG + 8 && !(end - i >= QUICK && p.end - p.i >= QUICK && has(i, end) && has(p.i, p.end))) p.end = end; else out.push({ i, end }); }
  if (out.length > MAX_SHOTS) { const size = Math.ceil(text.length / MAX_SHOTS); return out.filter((l, k) => k === 0 || Math.floor(l.i / size) !== Math.floor(out[k - 1].i / size)).map((l, k, all) => ({ i: l.i, end: all[k + 1]?.i ?? text.length })); }
  return out;
}
/** Names said as a list: party after party, or flags. Too quick for one screen each, so they share it, each arriving on its word. */
function runs(text, list) {
  const out = [], names = [...list].sort((a, b) => a.i - b.i);
  for (let a = 0; a < names.length; a++) {
    let b = a;
    while (names[b + 1] && b - a < 3 && /^\s*(?:,|(?:,\s*)?(?:र|तथा|एवं|वा|and|or|&)\s)\s*$/u.test(text.slice(names[b].end, names[b + 1].i).replace(/^(?:ले|लाई|को|का|की|मा|बाट|हरू)/u, ''))) b++;
    const run = names.slice(a, b + 1);
    if (run.length > 1 && (run.some((n) => n.view) || run.some((n, k) => k && n.i - run[k - 1].i < QUICK + 2))) out.push(run);
    a = b;
  }
  return out;
}
/** Every idea in its own time: each part of a sentence shows its highlight words as they are said. */
function plan(text, found, used) {
  const score = (f) => f.w - (f.concept ? Math.min(1.5, (used.get(f.concept) ?? 0) * 0.5) : 0), out = [];
  const count = (f) => { for (const m of f?.members ?? (f ? [f] : [])) if (m.concept) used.set(m.concept, (used.get(m.concept) ?? 0) + 1); };
  let busy = 0;
  for (const l of lines(text, found)) {
    if (l.i < busy && l.end - busy < QUICK) continue;
    const from = Math.max(l.i, busy), here = found.filter((f) => f.i >= from && f.i < l.end && (!f.whole || text.length <= 75) && score(f) > 0).sort((a, b) => a.i - b.i || b.w - a.w);
    const all = here.find((f) => f.whole), clear = here.filter((f) => !f.concept || f.w >= 2), weak = [...here].sort((a, b) => score(b) - score(a) || a.i - b.i)[0];
    const row = [];
    for (const f of all ? [all] : clear.length ? clear : weak ? [weak] : []) {
      const p = row.at(-1) ?? null, end = p?.members ? p.members.at(-1).end : p?.until ?? 0;
      if (p && f.i < end) continue; // still inside a list or a message
      const last = p ?? out.at(-1)?.idea;
      if (f.concept && f.concept === last?.concept) continue; // the same thing again: its picture stays
      if (p && f.i - p.i < (f.app || p.app ? 10 : QUICK)) { if (score(f) > score(p) && !p.app) row[row.length - 1] = f; continue; } // too close together: the clearer one
      row.push(f);
    }
    // Nothing new to show: the picture before stays.
    if (!row.length) { if (out.length) out.at(-1).end = l.end; else out.push({ i: 0, from: 0, end: l.end, idea: null }); continue; }
    for (const f of row) {
      const p = out.at(-1);
      if (out.length >= MAX_SHOTS) { p.end = l.end; break; }
      // The picture arrives exactly with its word. Only an opening with nothing else to show starts a little early.
      if (!p) { if (f.i > EARLY && !f.whole) out.push({ i: 0, from: 0, end: f.i, idea: null }, { i: f.i, from: f.i, end: l.end, idea: f }); else out.push({ i: 0, from: 0, end: l.end, idea: f }); }
      else if (!p.idea && f.i <= EARLY) { p.idea = f; p.end = l.end; }
      else { p.end = f.i; out.push({ i: f.i, from: f.i, end: l.end, idea: f }); }
      count(f); busy = f.whole ? text.length : f.members ? f.members.at(-1).end : f.until ?? 0;
    }
  }
  return out;
}

// Words that name nothing to look at: doing words, joining words and the like.
const DOING = /(?:नुहोस्|नुपर्छ|नुपर्ने|नुहुन्छ|नुहुन्न|हुन्छ|न्छ|न्छन्|छन्|छ|छौँ|छौं|छु|थियो|थिए|यो|ए|एको|एका|एर|ेर|दै|ने|नु|न|ौँ|ौं|इने|इन्छ|सके|पनि|मात्र|अनुसार|पूर्वक|सँगसँगै|लाग्यो|सक्ने|भने|रहेको|गरेको)$/u;
const PLAIN = new Set('साथै त्यस्तै त्यसो सबैभन्दा दुवै आफ्नो हाम्रो तपाईंको दैनिक गर्नुअघि रोचक विशाल गहिरो विश्वास आत्मविश्वासी मिलनसार पदार्थ त्यसैगरी अन्तिममा सुरुमा पहिला आवश्यक महत्त्वपूर्ण समस्या जानकारी अवस्था मौसम प्रयोग कुराहरू छिटो ढिलो बिस्तारै सजिलै सजिलो गाह्रो अचानक तुरुन्त नियमित लगातार राम्ररी पूर्ण सामान्य गम्भीर विभिन्न अत्यन्त एकदम निकै अझै फेरि सधैं कहिलेकाहीँ उचित विशेष प्रमुख मुख्य वास्तविक ताजा हल्का न्यानो पोषिलो पोषिला घरेलु ऊर्जावान् बानी उपाय उपायहरू नियम हरेक प्रत्येक आजकल अहिले जस्ता जस्तो जस्तै भनिरहे थाहा आखिर सामान्यतया लगायत तयार सम्बन्धित महसुस पर्याप्त समावेश अत्यधिक जाँदा उत्कृष्ट पहिल्यै आरामदायी भित्री प्यारो साहसी प्राकृतिक ऐतिहासिक भौगोलिक सर्वोच्च व्यावसायिक आधिकारिक दक्ष गायब पहुँच जीवित म्यानेजमेन्ट क्षेत्र कमी दिनभरि करिब सावधानी सहयोग कार्यक्रम स्तर विश्व सुख्खा सुक्खा पुष्टि बन्द खुला शान्त ज्यान ज्यानकै ज्यानसमेत मृत्युदर वृद्धि वृद्धिदर वार्षिक सुस्त तीव्र उच्च गतिमा बाक्लो पहिले पहिलेको यस्ता त्यही आकस्मिक असामान्य मनतातो जरुरी कायम मद्दत अवस्थित प्रसिद्ध भरिपूर्ण समृद्ध आसपास हाराहारी सालमा सालसम्म निर्भर परम्परागत सन्तुलित प्राथमिक विषालु निगरानीविना उतारचढाव'.split(' '));
export const unknown = (w, means) => !DOING.test(w) && !/(?:औँ|औं|्)$/u.test(strip(w)) && !PLAIN.has(strip(w)) && !explained(w, means) && !meaning(w) && !everyday.has(norm(w)) && !everyday.has(bare(w)) && !NE_NUM.has(bare(w)) && !UNITS.has(bare(w));
/** Words of the owner's script that the app does not know, one for each part of a sentence. Parts with nothing else to show come first. */
export function puzzled(script, means = {}) {
  const texts = script.scenes.map((s) => displayText(s.narration)), lang = detectLanguage(texts.join(' ')), out = [], also = [];
  if (lang !== 'ne') return [];
  texts.forEach((t, i) => { const shown = new Set((script.scenes[i].shots ?? []).map((x) => bare(x.label ?? ''))); for (const part of t.split(/[।.?!,;:…]+/u)) {
    const to = ideas(part, lang, false, means).length || appsIn(part).length ? also : out;
    const odd = (part.match(/[\u0900-\u097f]{4,}/g) ?? []).filter((w) => unknown(w, means) && !shown.has(bare(w)));
    if (odd.length) to.push(strip(odd.sort((a, b) => b.length - a.length)[0]));
  } });
  return [...new Set([...out, ...also])].slice(0, 8);
}

/** English words that are things with their own Wikipedia page and picture ("guitar", not "beautiful"). */
export async function lookUpThings(words) {
  if (!words.length) return new Map();
  const { pages = [] } = await askWiki('en', { titles: words.slice(0, 50).join('|'), redirects: '', prop: 'pageimages|pageprops', piprop: 'name', pilimit: 'max', ppprop: 'disambiguation' });
  const by = new Map(pages.filter((p) => p.pageimage && !p.pageprops).map((p) => [p.title.toLowerCase(), p.title]));
  return new Map(words.filter((w) => by.has(w)).map((w) => [w, by.get(w)]));
}
/** Looks unknown Nepali words up on Nepali Wikipedia and returns their English names. */
export async function lookUp(words) {
  if (!words.length) return new Map();
  const query = await askWiki('ne', { titles: words.slice(0, 50).join('|'), prop: 'langlinks', lllang: 'en', lllimit: 'max' });
  const from = new Map((query.redirects ?? []).map((x) => [x.to, x.from]));
  return new Map((query?.pages ?? []).filter((p) => p.langlinks?.[0]?.title).map((p) => [from.get(p.title) ?? p.title, p.langlinks[0].title.replace(/\s*\(.*\)/, '')]));
}
const ordinary = (w) => saysNothing(w) || PLAIN.has(w) || everyday.has(norm(w)) || everyday.has(bare(w));
// Too general to photograph.
const VAGUE = /^(year|month|week|day|time|person|people|human|body|human body|navel|matter|thing|object|place|number|word|name|question|answer|information|knowledge|hope|foreign|open|own|important|participation|organi[sz]ation|vacancy|well managed|life|world|universe|country|nation|state|part|area|region|type|group|system|process|method|condition|reason|cause|result|effect|use|need|love|truth|belief|trust|mind|thought|idea|concept|quality|quantity|unit|law of .*|list of .*)$/i;
const strip = (w) => { let x = w; for (let n = 0; n < 2; n++) x = x.replace(/(?:हरूको|हरूमा|हरूले|हरूलाई|हरू|बाट|देखि|सम्म|सँगै|सँग|लाई|द्वारा|को|का|की|मा|ले|नै)$/u, (m, at) => (at >= 3 ? '' : m)); return x; };
const COMMON = new Set('about above after again also always another because before being between could does doing during every everyone everything first from have having here into just know like made make many more most much never only other over people really same should some something still such than that their them then there these they thing things this those through under until very want what when where which while will with without would your yours'.split(' '));

const TALK = /मेसेज|म्यासेज|सन्देश|एसएमएस|\bSMS\b|\bmessages?\b|\btexts? you/iu;
/** A message that is read out ("तपाईंले जित्नुभयो!...") is shown arriving on a phone. */
function quoted(text, all, lang) {
  if (!TALK.test(all)) return [];
  return [...text.matchAll(/["“]([^"“”]{12,150})["”]/gu)].map((m) => ({ i: m.index + 1, until: m.index + Math.min(m[0].length, 60), w: 9, label: lang === 'en' ? 'New message' : 'नयाँ मेसेज', visual: { type: 'message', text: m[1].trim(), from: lang === 'en' ? 'Unknown number' : 'अपरिचित नम्बर' } }));
}

// Sounds, so a name written in Nepali letters can be told from a word: होन्डा is Honda, पानी is not Water.
const SOUND = [['कखगघ', 'K'], ['चछजझसशष', 'S'], ['टठडढतथदध', 'T'], ['पफबभव', 'P'], ['म', 'M'], ['नणङञंँ', 'N'], ['र', 'R'], ['ल', 'L']];
const squash = (s) => s.replace(/(.)\1+/g, '$1');
const soundKey = (nepali) => squash([...nepali].map((c) => SOUND.find(([set]) => set.includes(c))?.[1] ?? '').join(''));
const latinKey = (s) => squash(s.toLowerCase().replace(/ng/g, 'N').replace(/ch|sh|[szj]/g, 'S').replace(/[kgqcx]/g, 'K').replace(/[td]/g, 'T').replace(/[pbfvw]/g, 'P').replace(/m/g, 'M').replace(/n/g, 'N').replace(/r/g, 'R').replace(/l/g, 'L').replace(/[^A-Z]/g, ''));
export function soundsLike(nepali, english) {
  const a = soundKey(nepali);
  const name = english.replace(/ (?:District|City|Municipality|Province|Zone)$/i, '');
  // Two sounds are too few to be sure (रोजे is not Rosé), except for these names.
  if (a.length < 3 && !/^(?:honda|nokia|sony|bata|audi|oppo|vivo|fiat|ford|ilam|china|japan|paris|delhi|dubai|messi|modi|putin|biden)$/i.test(name)) return false;
  return a.length > 1 && [name, name.replace(/c(?!h)/gi, 's')].some((x) => latinKey(x) === a);
}

/** A short word that only sounds like a foreign name: माया is love, not the Maya; रोजे is not Rosé. */
const accident = (nepali, english) => soundKey(nepali).length < 3 && soundKey(nepali) === latinKey(english) && !soundsLike(nepali, english);

/** Borrowed words of the script that the hidden English of its recording explains: क्याङ्गरु is a kangaroo. */
export const fromVoice = (texts, english, means = {}) => borrowed(texts, english, (w) => (unknown(w, means) && !saysNothing(w) ? strip(w) : ''), (ne, en) => { const a = sound(ne), b = sound(en); return Math.min(a.length, b.length) > 4 && !COMMON.has(en) && far(a, b) <= 0.33 * Math.max(a.length, b.length); });

/** Adds timed shots to every scene. Words, titles and captions are left alone. */
export async function direct(script, { find = lookUp, things = lookUpThings, real = known, style = 'photos', means = {}, english = [] } = {}) {
  const texts = script.scenes.map((s) => displayText(s.narration)), all = texts.join(' ');
  const lang = detectLanguage(all), baby = aboutBaby(all), used = new Map(); // titles follow the words themselves
  const loan = lang === 'ne' && english.length ? fromVoice(texts, english, means) : new Map();
  // One the app has a picture for is used at once. Any other is looked up and checked like every name.
  for (const [w, en] of loan) if (conceptFor(en)?.weight >= 2) { means = { ...means, [bare(w)]: en }; loan.delete(w); }
  const read = study(texts), said = (k, i, word) => ({ word, sentence: sentenceAt(texts[k], i), study: read });
  const found = texts.map((t, k) => [...ideas(t, lang, baby, means, read, k), ...quoted(t, all, lang)]);

  // Anything named (an app, a brand, a place, a person) is shown for real when a real picture exists.
  if (!isDrawn(style)) await sortPictures();
  const mine = isDrawn(style) ? () => false : namedAfter(undefined, read);
  // A first name or a surname alone could be anyone, so it is not looked up.
  const names = texts.map((t, k) => {
    const book = namesIn(t, all).filter((n) => !appsIn(t).some((a) => a.i < n.end && a.end > n.i)).map((n) => ({ ...n, book: true })), free = (n) => !book.some((b) => b.i < n.end && b.end > n.i);
    return [...appsIn(t), ...book, ...maybeApps(t).filter((n) => free(n) && (mine(n.name) || n.name.includes(' ') || !isPerson(read, k, n.i, n.end)))];
  });
  const inBook = (k, i) => names[k].some((n) => n.book && n.i <= i && n.end > i);
  let words = new Map();
  if (lang === 'ne') {
    const odd = [...new Set(texts.flatMap((t, k) => [...t.matchAll(/[\u0900-\u0963\u0970-\u097f]{3,}/g)].filter((m) => !inBook(k, m.index) && !isPerson(read, k, m.index, m.index + m[0].length) && senseOf(m[0], t, m.index) === undefined).map((m) => strip(m[0]))))].filter((w) => w.length > 2 && !ordinary(w) && !explained(w, means) && !meaning(w) && !appsIn(w).length);
    try { for (let k = 0; k < Math.min(odd.length, 150); k += 50) for (const [w, en] of await find(odd.slice(k, k + 50))) if (!VAGUE.test(en) && /^[ -~]+$/.test(en) && !accident(w, en)) words.set(w, en); } catch { /* offline: use the topic instead */ }
    const left = [...loan].filter(([w, en]) => !words.has(w) && !VAGUE.test(en)); if (left.length) try { for (const [en, title] of await things(left.map(([, en]) => en))) for (const [w, x] of left) if (x === en) words.set(w, title); } catch { /* offline */ }
    texts.forEach((t, i) => { for (const m of t.matchAll(/[\u0900-\u0963\u0970-\u097f]{3,}/g)) { const en = words.get(strip(m[0])); if (en && !inBook(i, m.index) && soundsLike(strip(m[0]), en)) names[i].push({ name: en, i: m.index, end: m.index + m[0].length, label: strip(m[0]) }); } });
  }
  if (lang === 'en') {
    const odd = [...new Set(all.match(/(?<![A-Za-z'])[a-z]{4,}(?![A-Za-z'])/g) ?? [])].filter((w) => !COMMON.has(w) && !VAGUE.test(w) && !conceptFor(w));
    try { for (let k = 0; k < Math.min(odd.length, 150); k += 50) for (const [w, en] of await things(odd.slice(k, k + 50))) words.set(w, en); } catch { /* offline */ }
  }
  // Each thing is checked where it is said: a page that only shares the name is not what the script means.
  if (real === known) await readThings([...names.flat().filter((n) => !n.book).map((n) => n.name), ...words.values(), ...found.flat().filter((f) => f.concept?.told).map((f) => f.concept.en)]).catch(() => {});
  const asked = new Set(), sure = async (name, weak, k, i, word) => { asked.add(name); return asked.size <= 60 && Boolean(await real(name, weak, said(k, i, word)).catch(() => false)); };
  for (const [k, list] of names.entries()) for (const n of list) n.real = n.book || mine(n.name) || await sure(n.name, Boolean(n.weak) && !names.flat().some((x) => x.name === n.name && !x.weak), k, n.i, n.label ?? n.name);
  const views = new Map(), show = (name) => { const v = views.get(name) ?? 0; views.set(name, v + 1); return { type: 'app', name, view: Math.min(60, v) }; };
  names.forEach((list, i) => { for (const n of list) if (n.real) { found[i] = found[i].filter((f) => !((f.concept || (n.book && f.members)) && f.i < n.end && (f.members?.at(-1).end ?? f.end) > n.i)); found[i].push({ i: n.i, end: n.end, w: 6, label: n.label ?? n.name, app: n.name }); } });
  names.forEach((list, i) => { for (const run of runs(texts[i], list.filter((n) => n.book && n.real))) { const end = run.at(-1).end; found[i] = found[i].filter((f) => f.i < run[0].i || f.i >= end); found[i].push({ i: run[0].i, end, until: end, w: 7, label: listTitle(texts[i], run.map((n) => n.label)), things: run }); } });
  // A word one of the owner's pictures is named after.
  texts.forEach((t, i) => { for (const m of t.matchAll(/[\p{L}\p{M}]{2,}/gu)) { const w = strip(m[0]), end = m.index + m[0].length; if (mine(m[0]) && !COMMON.has(w.toLowerCase()) && !conceptFor(m[0]) && !found[i].some((f) => f.app && f.i < end && f.end > m.index)) found[i].push({ i: m.index, end, w: 6, label: w, visual: { type: 'photo', query: w } }); } });
  if (isDrawn(style)) {
    // A thing without a drawing is shown for real, also in an animation. Without internet it is left out, never swapped for something else.
    const place = (c) => hasScene(c) || (baby && ['Children', 'Baby'].includes(c.en));
    for (const [i, list] of found.entries()) {
      const next = [];
      for (const f of list) { if (f.members?.some((m) => !place(m.concept))) next.push(...f.members); else next.push(f); }
      for (const m of texts[i].matchAll(lang === 'ne' ? /[\u0900-\u0963\u0970-\u097f]{4,}/g : /(?<![A-Za-z'])[a-z]{4,}/g)) { const en = words.get(lang === 'ne' ? strip(m[0]) : m[0]); if (en && !next.some((f) => f.i <= m.index && (f.end ?? f.i + 1) > m.index)) next.push({ i: m.index, end: m.index + m[0].length, w: 2.5, label: lang === 'ne' ? strip(m[0]) : m[0], app: en, looked: true }); }
      found[i] = [];
      for (const f of next) if (f.concept && !place(f.concept)) { if (await sure(f.concept.en, false, i, f.i, f.concept.en)) found[i].push({ i: f.i, end: f.end, w: f.w, label: f.label, app: f.concept.en }); } else if (!f.looked || await sure(f.app, false, i, f.i, f.app)) found[i].push(f);
    }
  }
  const stars = [...new Set(names.flat().filter((n) => n.real).map((n) => n.name))].map((name) => ({ name, n: names.flat().filter((x) => x.name === name).length })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);

  // Other things with a page of their own (a tiger, a guitar) are pictured when nothing clearer is said near them.
  if (!isDrawn(style)) for (const [i, t] of texts.entries()) for (const m of t.matchAll(lang === 'ne' ? /[\u0900-\u0963\u0970-\u097f]{4,}/g : /(?<![A-Za-z'])[a-z]{4,}/g)) { const w = lang === 'ne' ? strip(m[0]) : m[0], en = words.get(w); if (en && !isPerson(read, i, m.index, m.index + m[0].length) && !found[i].some((f) => f.i <= m.index && f.end > m.index) && await sure(en, false, i, m.index, en)) found[i].push({ i: m.index, end: m.index + m[0].length, w: 1.2, label: w, app: en }); }

  const weight = new Map();
  for (const f of found.flat()) for (const p of f.members ?? [f]) if (p.concept) weight.set(p.concept, (weight.get(p.concept) ?? 0) + p.w);
  const topic = [...weight].sort((a, b) => b[1] - a[1]).map(([c]) => c).filter((c) => c.weight >= 2);
  // Nepali pictures, unless the script is about going abroad.
  const local = (lang === 'ne' || weight.has(NEPAL)) && ![...weight.keys()].some(isAbroad);

  const plans = texts.map((t, i) => plan(t, found[i], used));
  let turn = 0;
  const scenes = script.scenes.map((s, i) => {
    let before = null;
    const shots = plans[i].flatMap((l, k) => {
      const text = texts[i].slice(l.from, l.end), f = l.idea, on = k ? { on: phrase(texts[i], l.i) } : {};
      const label = f?.label ? { label: f.label.slice(0, 40) } : {};
      const photo = (c) => ({ type: 'photo', query: queryFor(c, local) });
      if (f?.things) return [{ ...on, ...label, visual: { type: 'photos', items: f.things.map((n) => ({ query: n.name, name: n.name, view: show(n.name).view, label: n.label.slice(0, 28), on: phrase(texts[i], n.i) })) } }];
      if (f?.app) return [{ ...on, ...label, visual: show(f.app) }];
      if (f?.concept) { before = f.concept; return [{ ...on, ...label, visual: photo(f.concept) }]; }
      if (f?.members) return [{ ...on, ...label, visual: { ...f.visual, items: f.visual.items.map((t, m) => ({ ...t, query: queryFor(f.members[m].concept, local) })) } }];
      if (f) return [{ ...on, ...label, visual: f.visual }];
      // Nothing to picture in this line: a question, the product, or the topic from a new side.
      if (style !== 'photos' && mood(text)) return [{ ...on, visual: { type: 'scene', name: mood(text), cast: (i + k) % 14 } }];
      if (stars.length && turn % 2 === 0) { turn++; return [{ ...on, visual: show(stars[(turn >> 1) % stars.length].name) }]; }
      // The line names nothing to show: stay with what the scene or the whole video is about, or with someone talking.
      const c = before ?? topic[0];
      if (isDrawn(style) && !before && turn++ % 2) return [{ ...on, visual: { type: 'scene', name: 'talk', cast: (i + k) % 14 } }];
      if (!isDrawn(style)) turn++;
      if (c) return [{ ...on, visual: photo(c) }];
      return k ? [] : [{ visual: s.visual }];
    });
    if (!shots.length || (shots.length === 1 && shots[0].visual === s.visual)) { const { shots: _, ...rest } = s; return rest; }
    return { ...s, visual: shots[0].visual, shots };
  });
  return restyle({ ...script, scenes }, styleOf(style));
}
