// What people write in [brackets], in English or Nepali, and what it does to the free voice.

/** wide: how much bigger the rises and falls are (under 1: flatter). up: semitones higher. speed and db: against the normal voice. */
export const TONES = {
  whisper: { wide: 1, up: 0, speed: 0.88, db: -7, fx: 'whisper' },
  excited: { wide: 1.7, up: 0.8, speed: 1.05, db: 1 },
  happy: { wide: 1.45, up: 0.7, speed: 1.02, db: 0 },
  curious: { wide: 1.5, up: 0.6, speed: 0.97, db: 0 },
  surprised: { wide: 1.8, up: 1.3, speed: 1.02, db: 1 },
  playful: { wide: 1.6, up: 0.4, speed: 0.95, db: 0 },
  hopeful: { wide: 1.4, up: 0.3, speed: 0.95, db: 0 },
  warm: { wide: 1.15, up: -0.2, speed: 0.94, db: -1 },
  confident: { wide: 1.25, up: -0.4, speed: 0.97, db: 1 },
  serious: { wide: 0.85, up: -0.9, speed: 0.93, db: 0 },
  dramatic: { wide: 1.4, up: -0.8, speed: 0.85, db: 0 },
  urgent: { wide: 1.35, up: 0.5, speed: 1.14, db: 2 },
  angry: { wide: 1.45, up: -0.3, speed: 1.07, db: 4 },
  annoyed: { wide: 1.1, up: -0.5, speed: 0.98, db: 0 },
  shout: { wide: 1.6, up: 1.8, speed: 1, db: 5 },
  nervous: { wide: 1.1, up: 0.9, speed: 1.07, db: -2 },
  sad: { wide: 0.75, up: -1.2, speed: 0.86, db: -3 },
  sorry: { wide: 0.9, up: -0.6, speed: 0.9, db: -2 },
  tired: { wide: 0.65, up: -1, speed: 0.84, db: -3 },
  calm: { wide: 0.9, up: -0.3, speed: 0.9, db: -1 },
  lively: { wide: 1.35, up: 0.3, speed: 1, db: 0 },
};
const WORDS = [
  ['whisper', /whisper|under (?:his|her|my|their) breath|फुसफुस|कानेखुसी|\bsecretive/], ['shout', /shout|yell|scream|चिच्या|कराउ/],
  ['excited', /excit|energ|enthusias|thrill|ecstatic|hype|उत्साह|जोश/], ['happy', /happ|cheer|joy|smil|delight|glad|bright|खुसी|खुशी|रमाइलो|\bkhusi/],
  ['curious', /curio|intrigu|wonder|questioning|inquisitive|confus|puzzl|जिज्ञासु|उत्सुक/], ['surprised', /surpris|shock|amaz|astonish|disbelief|\bwow\b|\bawe|छक्क|अचम्म/],
  ['playful', /playful|mischiev|teas|sarcas|flirt|jok|funny|witty|ironic|sassy|जिस्क|ठट्टा/], ['hopeful', /hope|inspir|motivat|encourag|uplift|optimis|reliev|आशा|प्रेरणा/],
  ['confident', /confiden|proud|bold|assert|authorit|strong|आत्मविश्वास|गर्व/], ['dramatic', /drama|myster|suspens|ominous|intense|epic|cinematic|रहस्य/],
  ['urgent', /urgent|warning|alarm|panic|desperate|हतार/], ['angry', /\bangr|\banger|furious|\bmad\b|\brage|रिस|\bris(?:ha|aa)/], ['annoyed', /annoy|frustrat|irritat|disappoint|impatient|disgust|दिक्क|झर्को/],
  ['nervous', /nervous|anxi|worr|\bscar|fear|afraid|hesita|stammer|shy|डर|चिन्त/], ['sorry', /sorry|apolog|sympath|empath|regret|concern|माफी|सहानुभूति/],
  ['sad', /\bsad|sorrow|\bcry(?!s)|\bsob(?!er)|\btear|grie|heartbr|melanchol|depress|दुःख|दुख|उदास|रुँदै|\bdukhi/], ['tired', /\btired|sleep|exhaust|bored|weary|monoton|flat(?:ly)?\b|deadpan|थाके|निद्रा/],
  ['serious', /serious|\bstern|\bgrave|solemn|\bfirm|\bformal|गम्भीर/], ['warm', /warm|friend|informal|gentl|\bkind(?! of)|caring|tender|lov|romantic|sweet|comfort|reassur|sincere|मायालु|न्यानो|मिठो/],
  ['lively', /engag|captivat|\blively|animated|expressive|dynamic|रोचक|जीवन्त/],
  ['calm', /calm|relax|sooth|peace|meditat|serene|composed|शान्त/],
];
const SOUNDS = [
  ['giggle', /giggl|chuckl|snicker|खित्का/], ['laugh', /laugh|\bhaha|हाँस्|हाँसो/], ['gasp', /gasp/], ['sigh', /sigh|सुस्केरा/],
  ['inhale', /inhal|breath(?:e|es|ing)? in|(?:deep|takes?) (?:a )?(?:deep )?breath|सास लि/], ['exhale', /exhal|breath(?:e|es|ing)? out|breath(?:e|es|ing)?$/], ['hmm', /\bh+m+\b|thinking|ponder|सोच्दै/],
];

/** @returns what a direction asks for, or null: {pause} | {normal} | any of {speed, db, mood, sound, much}. mood can be several, joined by + */
export function direction(tag) {
  const t = tag.toLowerCase().trim(), n = /(\d+(?:\.\d+)?)\s*(ms|milli|s\b|sec|सेकेन्ड)?/.exec(t);
  if (/pause|silence|\bbeat\b|\bbreak\b|\bwait|\bstops?\b|रोक|विराम|पर्ख/.test(t)) return { pause: n ? Math.min(5, Number(n[1]) / (/^m/.test(n[2] ?? '') ? 1000 : 1)) : /long|dramatic|लामो/.test(t) ? 1.2 : /short|brief|small|quick|beat|सानो|छोटो/.test(t) ? 0.3 : 0.6 };
  if (/^(?:normal|neutral|reset|default|सामान्य)(?![\p{L}\p{M}])/u.test(t)) return { normal: true };
  const d = {};
  if (/slow|drawn out|drawl|बिस्तार|ढिलो/.test(t)) d.speed = 0.8; else if (/fast|quick|rapid|rush|hurr|छिटो/.test(t)) d.speed = 1.2;
  if (/loud|volume up|चर्को|ठूलो स्वर/.test(t)) d.db = 5; else if (/soft|quiet|low volume|hushed|सानो स्वर|नरम/.test(t)) d.db = -7;
  const sound = SOUNDS.find(([, re]) => re.test(t)), moods = sound ? [] : WORDS.filter(([, re]) => re.test(t.replace(/\b(?:not|no|without|less) \w+/g, ''))).map(([k]) => k);
  if (sound) d.sound = sound[0]; if (moods.length) d.mood = moods.slice(0, 3).join('+');
  if (moods.length && /\bvery|extreme|really|super|धेरै|एकदम/.test(t)) d.much = 1.35; else if (moods.length && /slight|little|bit|mild|somewhat|अलि|थोरै/.test(t)) d.much = 0.55;
  return Object.keys(d).length ? d : null;
}
/** Notes in [brackets] are for the voice: never spoken, never shown. Long ones may run over several lines. */
export const NOTE = /\[([^[\]]{1,2000})\]/;
const NOTES = new RegExp(`^[ \\t]*["“”']?${NOTE.source}["“”']?[ \\t]*$|[ \\t]*${NOTE.source}`, 'gm');
export const withoutNotes = (t) => String(t ?? '').replace(NOTES, '');

const moodsIn = (t) => WORDS.filter(([, re]) => re.test(t)).map(([k]) => k);
/** A longer instruction, such as "Curious, energetic tone. Start with a strong hook, build excitement, keep it conversational."
 * @returns null when nothing in it is understood, or {moods, start, end, natural, rest, speed, db}:
 * `start` is the feeling of the first sentence and `end` of the last third; `rest` asks for more silence between sentences. */
export function brief(tag) {
  const b = { moods: [], start: null, end: null, natural: false, rest: false, speed: 1, db: 0, much: /\bvery|extreme|really|super|धेरै|एकदम/i.test(tag) ? 1.3 : 1 }; let known = false;
  const t = String(tag).toLowerCase().replace(/\s+/g, ' ').replace(/\b(?:not|no|without|less|avoid|never|don['’]?t)\b.*?(?=[,.;।]|\bbut\b|$)/g, ' ');
  for (const part of t.split(/[,.;।]|\b(?:while|then|but)\b|\band (?=(?:end|finish|close|build|start|speak|keep)\b)/)) {
    const m = moodsIn(part.replace(/strong(?= (?:\w+ )?(?:hook|start|opening|beginning))/g, '')), first = /\bhook\b|^\s*(?:start|begin|open)|(?:first|opening) (?:line|sentence)|सुरु/.test(part), last = /\bbuild|gradual|increas|\bgrow|^\s*(?:end|finish|close)\b|(?:last|final) (?:line|sentence)|towards? the end|अन्त्य/.test(part);
    if (/natural|conversation|casual|informal|स्वाभाविक|कुराकानी/.test(part)) known = b.natural = true;
    if (/pause|breath(?:s|ing)?\b|रोक|विराम/.test(part)) known = b.rest = true;
    if (/slow|unhurried|बिस्तार|ढिलो/.test(part)) { b.speed = 0.88; known = true; } else if (/fast|quick|rapid|छिटो/.test(part)) { b.speed = 1.1; known = true; } else if (/clear|clarity|articulat|pronunc|स्पष्ट/.test(part)) { b.speed = Math.min(b.speed, 0.97); known = true; }
    if (/loud|चर्को/.test(part)) { b.db = 3; known = true; } else if (/soft|quiet|hushed|नरम/.test(part)) { b.db = -3; known = true; }
    if (first) { b.start = m[0] ?? 'excited'; known = true; } else if (last) { b.end = m[0] ?? 'excited'; known = true; } else for (const x of m) if (!b.moods.includes(x)) b.moods.push(x);
  }
  if (!known && !b.moods.length) return null;
  if (b.moods.length > 1) b.moods = b.moods.filter((m) => m !== 'lively').slice(0, 3); // a clearer feeling says more
  return b;
}
const KEEN = ['excited', 'happy', 'surprised', 'playful', 'urgent'];
/** The feeling of one sentence under an instruction: questions ask, the first line hooks, the end builds, and the rest stays in between.
 * `soft`: said like talking, so the feeling is held back a little. */
export function feelingAt(b, text, k, n) {
  const ask = /\?["”')]*$/.test(text), cry = /!["”')]*$/.test(text), keen = b.moods.find((m) => KEEN.includes(m));
  if (b.moods.includes('whisper')) return { mood: 'whisper' };
  if (ask && b.moods.includes('curious')) return { mood: 'curious' };
  if (k === 0 && b.start) return { mood: b.start };
  if (b.end && n > 1 && k >= n - Math.max(1, Math.round(n / 3))) return { mood: b.end };
  if (cry && keen) return { mood: keen };
  const rest = b.moods.length > 1 ? b.moods.filter((m) => m !== 'curious') : b.moods; // curiosity is for the questions
  return rest.length ? { mood: rest.join('+'), soft: b.natural || b.moods.length > 1 } : { mood: 'normal' };
}
/** The instruction in a few words, so the owner sees what was understood. */
export function briefly(b) {
  const list = b.moods.length ? `${b.moods.join(', ')} tone` : '';
  return [list, b.start && `${b.start} first line`, b.end && `more ${b.end} towards the end`, b.natural && 'like talking', b.speed < 0.95 ? 'slower' : b.speed > 1 ? 'faster' : b.speed < 1 && 'clear words', b.db > 0 ? 'louder' : b.db < 0 && 'softer', b.rest && 'longer pauses'].filter(Boolean).join(', ');
}
/** The numbers for a mood such as "warm+curious": the middle of them, made stronger or weaker by `much`. */
export function toneOf(mood, much = 1) {
  const all = mood.split('+').map((m) => TONES[m]).filter(Boolean); if (!all.length) return null;
  const mean = (k) => all.reduce((s, x) => s + x[k], 0) / all.length, from = (base, v) => Math.round((base + (v - base) * much) * 100) / 100;
  return { wide: from(1, mean('wide')), up: from(0, mean('up')), speed: from(1, mean('speed')), db: from(0, mean('db')), fx: all.find((x) => x.fx)?.fx };
}
