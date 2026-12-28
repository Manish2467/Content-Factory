// Turns display text into text the voice reads correctly, and remembers which
// spoken characters came from which displayed characters so captions stay in sync.
import { at } from './config.js';
import { readJSON } from './util.js';

const ONES = `शून्य एक दुई तीन चार पाँच छ सात आठ नौ दस एघार बाह्र तेह्र चौध पन्ध्र सोह्र सत्र अठार उन्नाइस
बीस एक्काइस बाइस तेइस चौबीस पच्चीस छब्बीस सत्ताइस अट्ठाइस उनन्तीस तीस एकतीस बत्तीस तेत्तीस चौँतीस पैँतीस छत्तीस सैँतीस अठतीस उनन्चालीस
चालीस एकचालीस बयालीस त्रिचालीस चवालीस पैँतालीस छयालीस सतचालीस अठचालीस उनन्चास पचास एकाउन्न बाउन्न त्रिपन्न चउन्न पचपन्न छपन्न सन्ताउन्न अन्ठाउन्न उनन्साठी
साठी एकसट्ठी बयसट्ठी त्रिसट्ठी चौंसट्ठी पैंसट्ठी छयसट्ठी सतसट्ठी अठसट्ठी उनन्सत्तरी सत्तरी एकहत्तर बहत्तर त्रिहत्तर चौहत्तर पचहत्तर छयहत्तर सतहत्तर अठहत्तर उनासी
असी एकासी बयासी त्रियासी चौरासी पचासी छयासी सतासी अठासी उनान्नब्बे नब्बे एकानब्बे बयानब्बे त्रियानब्बे चौरानब्बे पन्चानब्बे छयानब्बे सन्तानब्बे अन्ठानब्बे उनान्सय`.split(/\s+/);

export function nepaliNumber(n) {
  if (n < 100) return ONES[n];
  for (const [size, word] of [[1e11, 'खर्ब'], [1e9, 'अर्ब'], [1e7, 'करोड'], [1e5, 'लाख'], [1000, 'हजार'], [100, 'सय']]) {
    if (n >= size) {
      const rest = n % size;
      return `${nepaliNumber(Math.floor(n / size))} ${word}${rest ? ' ' + nepaliNumber(rest) : ''}`;
    }
  }
}

const EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
export function englishNumber(n) {
  if (n < 20) return EN[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + EN[n % 10] : '');
  for (const [size, word] of [[1e9, 'billion'], [1e6, 'million'], [1000, 'thousand'], [100, 'hundred']]) {
    if (n >= size) {
      const rest = n % size;
      return `${englishNumber(Math.floor(n / size))} ${word}${rest ? ' ' + englishNumber(rest) : ''}`;
    }
  }
}
export function englishYear(y) {
  const hi = Math.floor(y / 100), lo = y % 100;
  if (y >= 2000 && y < 2010) return englishNumber(y);
  if (!lo) return `${englishNumber(hi)} hundred`;
  return `${englishNumber(hi)} ${lo < 10 ? 'oh ' : ''}${englishNumber(lo)}`;
}

const ascii = (s) => s.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966);
const plain = (s) => ascii(s).replace(/,/g, '');
const say = (s, whole, point) => {
  const [a, b] = plain(s).split('.');
  const head = whole(Number(a));
  return b ? `${head} ${point} ${[...b].map((d) => whole(Number(d))).join(' ')}` : head;
};
const ne = (s) => say(s, nepaliNumber, 'दशमलव');
const en = (s) => say(s, englishNumber, 'point');

const D = '[0-9०-९]';
const NUM = `${D}+(?:,${D}+)*(?:\\.${D}+)?`;
const FREE = `(?<![A-Za-z0-9०-९.,:/-])`;         // not in the middle of a number, code or URL
const END = `(?![A-Za-z0-9०-९]|[.,:/]${D})`;
const UNITS = 'GB|MB|KB|TB|GHz|MHz|Hz|FPS|fps|px|Mbps|Gbps|kbps|W|kWh|mAh|nm|mm|cm|km|kg|MP|inch(?:es)?|AM|PM|am|pm|bits?|bytes?|pixels?|seconds?|minutes?|hours?|days?|users?|percent|megapixels?|million|billion|thousand';
const COUNTED = 'रुपैयाँ|रुपियाँ|जना|वटा|ओटा|पटक|लाख|करोड|हजार|सय|अर्ब|दिन|घण्टा|मिनेट|सेकेन्ड';

// Order matters: earlier rules claim their text first.
const RULES = [
  // Nepali fiscal years: २०८२/८३, 2082/83
  [`${FREE}([२2][०0][६-९6-9]${D})[/–-](${D}{2})${END}`, (m) => `${ne(m[1])}-${ne(m[2])}`],
  // English year ranges: 2025/26, 2019-2024
  [`${FREE}((?:19|20)\\d\\d)[/–-]((?:19|20)?\\d\\d)${END}`, (m) => `${englishYear(+m[1])} ${m[2].length === 4 ? englishYear(+m[2]) : englishNumber(+m[2])}`],
  // Money
  [`(?:रु\\.?|रू\\.?|Rs\\.?|NPR)\\s*(${NUM})${END}`, (m) => `रु ${ne(m[1])}`],
  // Percent
  [`${FREE}(${NUM})\\s*%`, (m) => `${ne(m[1])} प्रतिशत`],
  // Numbers with English units, or after an English name (iPhone 17)
  [`${FREE}(${NUM})(\\s*)(${UNITS})(?![A-Za-z])`, (m) => `${en(m[1])} ${m[3]}`],
  // English years (not amounts such as 2000 रुपैयाँ)
  [`${FREE}((?:19|20)\\d\\d)${END}(?!\\s*(?:${COUNTED}))`, (m) => englishYear(+m[1])],
  [`(?<=[A-Za-z][A-Za-z]+ )(\\d{1,3}(?:\\.\\d)?)${END}(?!\\s*(?:${COUNTED}))`, (m) => en(m[1])],
  // Clock times and ranges
  [`${FREE}(${D}{1,2}):(${D}{2})${END}`, (m) => `${ne(m[1])}${+ascii(m[2]) ? ' ' + ne(m[2]) : ''}`],
  [`${FREE}(${NUM})\\s*[–-]\\s*(${NUM})${END}`, (m) => `${ne(m[1])} देखि ${ne(m[2])}`],
  // Phone-like numbers, digit by digit
  [`${FREE}(0${D}+|9[78]\\d{8})${END}`, (m) => [...ascii(m[1])].map((d) => ONES[d]).join(' ')],
  // Everything else
  [`${FREE}(${NUM})${END}`, (m) => (plain(m[1]).length > 13 ? m[0] : ne(m[1]))],
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const termRule = (term) =>
  `${/^[A-Za-z0-9]/.test(term) ? '(?<![A-Za-z0-9])' : '(?<![\\p{L}\\p{M}])'}${esc(term)}${/[A-Za-z0-9]$/.test(term) ? '(?![A-Za-z0-9]|[.,]\\d)' : '(?![\\p{L}\\p{M}])'}`;

export const pronunciationFile = at('brand/pronunciation.json');
export const loadTerms = () => readJSON(pronunciationFile, {});

/** 'ne' when a fair share of the letters are Devanagari, else 'en'. */
export const detectLanguage = (t) => ((t.match(/[\u0900-\u097f]/g)?.length ?? 0) * 3 >= (t.match(/[A-Za-z]/g)?.length ?? 0) ? 'ne' : 'en');

export const displayText = (text) => text.replace(/\{\{n:([^}]*)\}\}/g, '$1');

/** @returns {{display:string, spoken:string, pieces:{from:number,to:number,outFrom:number,outTo:number,same:boolean}[]}} */
export function speak(text, terms = loadTerms(), lang = 'ne') {
  const claims = [];
  let display = '';
  let last = 0;
  // {{n:2028}} is shown and spoken exactly as written.
  for (const m of text.matchAll(/\{\{n:([^}]*)\}\}/g)) {
    display += text.slice(last, m.index);
    claims.push({ from: display.length, to: display.length + m[1].length, out: m[1] });
    display += m[1];
    last = m.index + m[0].length;
  }
  display += text.slice(last);

  const claim = (pattern, fn) => {
    for (const m of display.matchAll(new RegExp(pattern, 'gu'))) {
      const from = m.index, to = from + m[0].length;
      if (!claims.some((c) => from < c.to && to > c.from)) claims.push({ from, to, out: fn(m) });
    }
  };
  // Emoji are shown but not read aloud. 'raw' leaves the text exactly as it is.
  if (lang !== 'raw') claim(/(?:\p{RI}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*)+/.source, () => ' ');
  // The Nepali number and spelling rules would spoil an English script; the voice reads English itself.
  if (lang === 'ne') for (const term of Object.keys(terms).sort((a, b) => b.length - a.length)) claim(termRule(term), () => terms[term]);
  if (lang === 'ne') for (const [pattern, fn] of RULES) claim(pattern, fn);
  claims.sort((a, b) => a.from - b.from);

  const pieces = [];
  let spoken = '', pos = 0;
  const push = (from, to, out, same) => {
    if (from === to) return;
    pieces.push({ from, to, outFrom: spoken.length, outTo: spoken.length + out.length, same });
    spoken += out;
  };
  for (const c of claims) {
    push(pos, c.from, display.slice(pos, c.from), true);
    push(c.from, c.to, c.out, c.out === display.slice(c.from, c.to));
    pos = c.to;
  }
  push(pos, display.length, display.slice(pos), true);
  return { display, spoken, pieces };
}

/** Displayed range -> spoken range. */
export function spokenRange(pieces, from, to) {
  const first = pieces.find((p) => p.to > from);
  const end = pieces.findLast((p) => p.from < to);
  return [
    first.same ? first.outFrom + Math.max(0, from - first.from) : first.outFrom,
    end.same ? end.outFrom + Math.min(end.to, to) - end.from : end.outTo,
  ];
}
