// The words on the cover: short, about this video, and made to stop someone scrolling. Nothing is promised that the video does not say.
import { conceptFor } from './lexicon.js';
import { covers, whole } from './caption.js';
import { detectLanguage, displayText } from './normalize.js';

const DANGER = /सावधान|खतरा|ज्यान|ठग|जोखिम|गायब|warning|danger|scam|fraud|never do|deadly/iu;
const NUMBERS = { दुई: 2, तीन: 3, चार: 4, पाँच: 5, छ: 6, सात: 7, आठ: 8, नौ: 9, दश: 10, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const ORDINAL = ['पहिलो|first(?:ly)?', 'दोस्रो|second(?:ly)?', 'तेस्रो|third(?:ly)?', 'चौथो|fourth', 'पाँचौँ?|fifth', 'छैटौँ?|sixth', 'सातौँ?|seventh', 'आठौँ?|eighth', 'नवौँ?|ninth', 'दशौँ?|tenth'];
const digits = (n, ne) => (ne ? String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]) : String(n));
const MAX = 36;

/** How many points the video makes, when it counts them. */
export function countOf(text) {
  const said = text.match(/(?:यी|these)\s+(\S+)\s+(?:वटा\s+)?(?:कुरा|उपाय|तरिका|गल्ती|things|ways|tips|mistakes|steps)/iu), n = said && (NUMBERS[said[1].toLowerCase()] ?? Number(said[1].replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d))));
  if (n >= 2 && n <= 20) return n;
  let k = 0; while (k < ORDINAL.length && new RegExp(`(?<![\\p{L}\\p{M}])(?:${ORDINAL[k]})(?![\\p{L}\\p{M}])`, 'iu').test(text)) k++;
  // A list that goes on without numbers has more points than were counted.
  const rest = k >= 3 ? text.slice(text.search(new RegExp(ORDINAL[k - 1], 'iu'))) : '';
  return k >= 3 && !/(?:^|[।.!?]\s*)(?:त्यस्तै|साथै|त्यसैगरी|also|in addition)[\s,]/iu.test(rest) ? k + (/(?:^|[।.!?]\s*)(?:अन्तिम|अन्त्यमा|finally|lastly)[\s,]/iu.test(text) ? 1 : 0) : 0;
}

const heavy = (w) => (/^[A-Z][a-zA-Z]{2,}/.test(w) ? 2 : conceptFor(w.replace(/[^\p{L}\p{M}]/gu, ''))?.weight ?? 0);
// Where a Nepali phrase may start: after a word that closes the one before it.
const CLOSES = /(?:मा|ले|लाई|बाट|पछि|अघि|हुन|गर्न|भए|तर|के|पनि|कि|[,।:…]|\.{2,})$/u, WEAK = /^(?:र|कि|वा|तर|नै|पनि|हुन|छ|हो|को|मा|ले|भने|and|or|but|to|of|is|are)$/iu;
/** The last part of a sentence that still stands on its own and fits a cover. */
function tail(sentence, ne) {
  const words = sentence.replace(/^(?:तर|अनि|के|अब प्रश्न आउँछ|आखिर|so|but|and)[\s,]+/iu, '').split(/\s+/);
  let found = null;
  for (let i = 0; i < words.length; i++) {
    const text = words.slice(i).join(' '); if (text.length > MAX || words.length - i < 2 || WEAK.test(words[i])) continue;
    const clean = i === 0 ? 3 : CLOSES.test(words[i - 1]) ? 2 : /को$/u.test(words[i - 1]) ? 0.4 : ne ? 0 : -2; if (clean < 0.4) continue;
    const score = clean + Math.min(3, words.slice(i).reduce((n, w) => n + heavy(w), 0)) * 0.7 - text.length * 0.05;
    if (!found || score > found.score) found = { text, score };
  }
  return found;
}

/** @returns {{title: string, subtitle: string}[]} the strongest first, at most five */
export function hooksFor({ texts, title = '', lang = 'ne' }) {
  const ne = lang === 'ne', say = (a, b) => (ne ? a : b), all = texts.join(' '), first = texts.slice(0, 2).flatMap(whole).slice(0, 7), opening = first.join(' ');
  const out = [], add = (text, score) => { const t = text.replace(/\s+/g, ' ').replace(/[।.,;:]+$/u, '').trim(); if (t.length >= 6 && (t.match(/[\p{L}\p{M}]{2,}/gu) ?? []).length > 1 && t.length <= 40 && !out.some((x) => x.title === t)) out.push({ title: /^[a-z][A-Z]/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1), score }); };
  const n = countOf(all), names = covers(all, lang), many = (x) => all.toLowerCase().split(x.toLowerCase()).length * (/^(?:जाडो|नेपाल|Nepal|Winter)$/u.test(x) ? 0.3 : 1), topic = names.filter((x) => opening.toLowerCase().includes(x.toLowerCase())).sort((a, b) => many(b) - many(a))[0] ?? names[0] ?? '';

  const only = opening.match(/((?:[A-Z][\w-]+ ){0,2}[A-Z][\w-]+|[\p{L}\p{M}]+)\s+(?:मात्रै|मात्र|मात्रले)\s+(?:पर्याप्त|पुग्छ|काफी)/u); if (only) add(`${only[1]} मात्रै पर्याप्त?`, 12);
  const enough = opening.match(/\bis (?:an? |your )?([\w ]{3,22}?) (?:alone )?enough\b/i); if (enough) add(`Is ${enough[1]} enough?`, 12);
  const trouble = opening.match(/(?:तपाईंलाई|तपाईंको)(?: पनि)?\s+([^,?]{3,24}?ने)(?:,|\s+वा\s)[^?]*समस्या[^?]*\?/u); if (trouble) add(`${trouble[1]} समस्या?`, 11);
  const dream = opening.match(/तपाईंको(?: पनि)? सपना ([^,?]{3,26}?ने)(?=\s)/u); if (dream) add(`${dream[1]} सपना?`, 11);
  first.forEach((s, i) => {
    const mark = /\?/.test(s) ? 6 : /!/.test(s) ? 5 : 0; if (!mark) return;
    const t = tail(s.replace(/["“”]/g, ''), ne); if (t) add(t.text, mark + t.score - i * 0.5 + (DANGER.test(t.text) ? 1.5 : 0));
  });
  const own = title.replace(/\[[^\]]*\]/g, '').replace(/["“”]/g, '').trim(); if (own.length <= MAX && own.split(/\s+/).length > 1) add(own, 6);
  if (topic) {
    if (n) add(say(`${topic}: यी ${digits(n, ne)} कुरा!`, `${topic}: ${n} things to know`), 5.5);
    if (DANGER.test(opening)) add(say(`${topic}: सावधान!`, `${topic}: be careful!`), 5);
    add(say(`${topic}बारे यो थाहा छ?`, `${topic}: did you know this?`).replace(/([A-Za-z])बारे/u, '$1 बारे'), 4);
  }
  const danger = /ज्यान/u.test(opening) ? 'ज्यानकै लागि खतरा!' : /ठग|scam|fraud/iu.test(opening) ? say('ठगिनबाट जोगिनुहोस्!', 'Do not get scammed!') : DANGER.test(opening) ? say('सावधान रहनुहोस्!', 'Be careful!') : '';
  const under = danger || (n ? say(`यी ${digits(n, ne)} कुरा थाहा पाउनुहोस्`, `${n} things to know`) : /यी[^।?]{0,20}उपाय/u.test(all) ? 'यी उपाय अपनाउनुहोस्!' : say('पहिले यो हेर्नुहोस्!', 'Watch this first!'));
  return out.sort((a, b) => b.score - a.score).slice(0, 5).map((x) => ({ title: x.title, subtitle: /यी \S+ कुरा|things to know/.test(x.title) && !danger ? say('पहिले यो हेर्नुहोस्!', 'Watch this first!') : under }));
}

/** The words of the title that get the colour. */
export function markOf(title) {
  const latin = title.match(/[A-Z][A-Za-z-]+(?: [A-Z][A-Za-z-]+)?/); if (latin && /[\u0900-\u097f]/.test(title)) return latin[0];
  const words = title.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)); if (words.length < 2) return '';
  return words.map((w, i) => ({ w, n: (DANGER.test(w) ? 6 : 0) + heavy(w) * (/^[A-Z]/.test(w) && !conceptFor(w) ? 0 : 1) + Math.min(w.length, 10) / 10 - i * 0.05 })).sort((a, b) => b.n - a.n)[0].w;
}

export const isDanger = (text) => DANGER.test(text);

/** Hooks for a saved script, from the words that are spoken. */
export const hooksOf = (script) => hooksFor({ texts: script.scenes.map((s) => displayText(s.narration)), title: script.source === 'own' ? script.title : script.cover.title, lang: script.language ?? detectLanguage(script.scenes.map((s) => s.narration).join(' ')) });
/** An own script whose cover still has the cut-off title of older versions. */
export const plainCover = (script) => script.source === 'own' && !script.cover.hook && script.title.startsWith(script.cover.title.slice(0, 20));

/** Puts the cover's picture on a finished plan. Done again after fixes, so a replaced picture is never on the cover. `at` is a moment of the video, in seconds. */
export function coverArt(t, at) {
  const i = at === undefined ? -1 : t.shots.findLastIndex((s) => s.from <= at * t.fps), front = coverShot(t.shots, t.cover.title, i < 0 ? undefined : i);
  Object.assign(t.cover, { back: ['photo', 'image'].includes(front?.type) ? front.src : null, scene: ['scene', 'app', 'stage'].includes(front?.type) ? front : null });
  return t;
}

/** The picture of the video that suits the cover best. The owner's choice comes first. */
export function coverShot(shots, title, chosen) {
  const fits = (s) => ['scene', 'photo', 'app', 'stage', 'image'].includes(s?.visual.type) && (s.visual.type !== 'image' || /\.(?:png|jpe?g|webp)$/i.test(s.visual.src));
  if (chosen !== undefined && fits(shots[chosen])) return shots[chosen].visual;
  const said = title.toLowerCase(), score = (s, i) => (s.visual.type === 'stage' ? 20 : 0) + (s.visual.type === 'app' ? (said.includes(s.visual.name.toLowerCase()) ? 9 : -6) : 0) + (s.title && said.includes(String(s.title).toLowerCase()) ? 4 : 0) - i * 0.6;
  return shots.map((s, i) => ({ s, i })).filter((x) => fits(x.s)).sort((a, b) => score(b.s, b.i) - score(a.s, a.i))[0]?.s.visual;
}
