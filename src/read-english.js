// How an English line is read aloud. The voice model reads numbers and signs in Nepali, so in an English line they are
// written out as English words first. Only the spoken words change: captions show the script as it was written.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const BIG = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [100, 'hundred']];
export function count(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  const [size, name] = BIG.find(([s]) => n >= s), rest = n % size;
  return `${count(Math.floor(n / size))} ${name}${rest ? `${rest < 100 ? ' and' : ''} ${count(rest)}` : ''}`;
}
const ODD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const nth = (n) => count(n).replace(/\w+$/, (w) => ODD[w] ?? (w.endsWith('y') ? `${w.slice(0, -1)}ieth` : `${w}th`));
const digits = (s) => [...s].map((d) => ONES[d]).join(' ');
/** 1999 is nineteen ninety nine, 2026 is twenty twenty six. */
const year = (n) => { const a = Math.floor(n / 100), b = n % 100; return a === 20 && b < 10 ? count(n) : `${count(a)} ${b === 0 ? 'hundred' : b < 10 ? `oh ${ONES[b]}` : count(b)}`; };
const number = (s) => { const [whole, part] = s.replace(/,/g, '').split('.'); return (whole.length > 12 || (whole.length > 1 && whole.startsWith('0')) ? digits(whole) : count(Number(whole))) + (part ? ` point ${digits(part)}` : ''); };
const N = String.raw`\d+(?:,\d{2,3})*(?:\.\d+)?`, many = (s, one, more) => (s === '1' ? one : more);
const SHORT = { dr: 'Doctor', mr: 'Mister', mrs: 'Missus', ms: 'Miss', prof: 'Professor', vs: 'versus', etc: 'et cetera', no: 'number' };
const UNIT = { kg: 'kilogram', km: 'kilometer', cm: 'centimeter', mm: 'millimeter', ml: 'milliliter', mg: 'milligram', gb: 'gigabyte', mb: 'megabyte' };

export const readEnglish = (text) => text
  .replace(/\b(dr|mr|mrs|ms|prof|vs|etc)\.(?=\s|$)/gi, (m, w, i, all) => SHORT[w.toLowerCase()] + (/^\s*$/.test(all.slice(i + m.length)) ? '.' : ''))
  .replace(/\bno\.\s*(?=\d)/gi, 'number ')
  .replace(/\be\.g\./gi, 'for example').replace(/\bi\.e\./gi, 'that is')
  .replace(/(?<![\d.])(?:\+\d{1,3}[\s-]?)?\d{10}(?!\d)/g, (s) => ` ${s.startsWith('+') ? 'plus ' : ''}${digits(s.replace(/\D/g, '')).replace(/((?:\w+ ){4}\w+) /g, '$1, ')} `)
  .replace(/\b(\d{1,2}):(\d{2})(?!\d)(?:\s*([ap])(?:\.m\.(?=\s+[a-z])|\.?m\b))?/gi, (_, h, m, x) => `${count(Number(h))}${m === '00' ? (x ? '' : " o'clock") : ` ${m[0] === '0' ? `oh ${ONES[m[1]]}` : count(Number(m))}`}${x ? ` ${x.toUpperCase()}M` : ''}`)
  .replace(new RegExp(String.raw`(?<![\w-])(${N})\s*[-–]\s*(?=\d)`, 'g'), '$1 to ')
  .replace(new RegExp(String.raw`(?:\b(?:rs|npr)\b\.?|₹|रु\.?)\s*(${N})`, 'gi'), (_, n) => `${number(n)} ${many(n, 'rupee', 'rupees')}`)
  .replace(new RegExp(String.raw`\$\s*(${N})(\s*(?:thousand|million|billion))?`, 'gi'), (_, n, big) => `${number(n)}${big ?? ''} ${big ? 'dollars' : many(n, 'dollar', 'dollars')}`)
  .replace(new RegExp(String.raw`(${N})\s*%`, 'g'), (_, n) => `${number(n)} percent`)
  .replace(new RegExp(String.raw`(${N})\s*(${Object.keys(UNIT).join('|')})\b`, 'gi'), (_, n, u) => `${number(n)} ${many(n, UNIT[u.toLowerCase()], `${UNIT[u.toLowerCase()]}s`)}`)
  .replace(/\b(\d{1,9})(?:st|nd|rd|th)\b/gi, (_, n) => nth(Number(n)))
  .replace(/\b(1[1-9]\d\d|20\d\d)s\b/g, (_, y) => year(Number(y)).replace(/\w+$/, (w) => (w.endsWith('y') ? `${w.slice(0, -1)}ies` : `${w}s`)))
  .replace(/(?<![\d,.])(1[1-9]\d\d|20\d\d)(?![\d%]|[.,]\d)/g, (y) => year(Number(y)))
  .replace(new RegExp(N, 'g'), (n) => number(n))
  .replace(/\s*&\s*/g, ' and ').replace(/\s\+\s/g, ' plus ').replace(/@/g, ' at ')
  .replace(/ {2,}/g, ' ').replace(/ (?=[.,!?;:])/g, '');

const NEPALI = /[\u0900-\u097f]/;
export const hasNepali = (t) => NEPALI.test(t);
/** Letters the voices cannot read: anything that is not Latin or Nepali. */
export const unreadable = (t) => { const all = t.match(/\p{L}/gu) ?? []; return all.length > 0 && all.filter((c) => !/[\p{Script=Latin}\p{Script=Devanagari}]/u.test(c)).length > all.length / 2; };
/** An English line, not only a name such as "OTP 25" between Nepali lines. */
export const englishLine = (line, wholeScript) => !NEPALI.test(line) && /[A-Za-z]/.test(line) && (!NEPALI.test(wholeScript) || (line.match(/[A-Za-z']{2,}/g) ?? []).length >= 4);
