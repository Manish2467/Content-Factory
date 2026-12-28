// Turns a change written in the owner's own words into fixes. English, Nepali and Nepali in English letters.
// These are rules, not an AI: it always says what it understood, and says so when it did not.
import { findScenes, isEnglish, wishWords } from './library.js';
import { isDrawn } from './styles.js';
import { conceptFor, norm } from './lexicon.js';
import { appsIn } from './apps.js';

const digits = (s) => s.replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
const UNIT = '(?:s|secs?|seconds?|sekend|सेकेन्ड|सेकेण्ड)(?![\\p{L}\\p{M}])';
const T = `(?:\\d{1,2}:\\d{2}(?:\\.\\d+)?|\\d{1,3}(?:\\.\\d+)?)(?:\\s*${UNIT})?`;
const RANGE = new RegExp(`(?:\\b(?:from|between|in|at|on)\\s+)?(?<![\\d:.])(${T})\\s*(?:to|till|until|and|dekhi|देखि|-|–|—)\\s*(${T})(?:\\s*(?:samma|सम्म))?(?:\\s*(?:ma|मा)(?![\\p{L}\\p{M}]))?`, 'giu');
const ONE = new RegExp(`(?:\\b(?:at|on|from)\\s+)?(?<![\\d:.])(\\d{1,2}:\\d{2}(?:\\.\\d+)?|\\d{1,3}(?:\\.\\d+)?\\s*${UNIT})(?:\\s*(?:ma|मा)(?![\\p{L}\\p{M}]))?`, 'giu');
const sec = (t) => { const m = /(?:(\d+):)?(\d+(?:\.\d+)?)/.exec(t); return Number(m[1] ?? 0) * 60 + Number(m[2]); };
const isTime = (m) => /:/.test(m[1] + m[2]) || new RegExp(UNIT, 'iu').test(m[0]) || /^from|dekhi|देखि/iu.test(m[0]);

const COMMAND = 'show|put|use|add|change|replace|remove|delete|cut|correct|fix|make|hide|write|no\\s+captions?|instead|dekha\\p{L}*|hata\\p{L}*|rakh\\p{L}*|badal\\p{L}*|देखा[\\p{L}\\p{M}]*|हटा[\\p{L}\\p{M}]*';
const REMOVE = /(?<!\p{L})(?:remove|delete|cut|trim|hide|erase|drop|skip|without|no|hata\p{L}*|kaat\p{L}*|kat(?:nu|a|era)?)(?!\p{L})|हटा|काट|निकाल/iu;
const CAPTIONS = /(?<!\p{L})(?:captions?|subtitles?|spellings?|text|words?|likha\p{L}*)(?!\p{L})|क्याप्सन|अक्षर|लेखाइ/iu;
const VOICE = /(?<!\p{L})(?:voice|audio|sound|recording|narration|aawa[jz]|awa[jz]|say(?:s|ing)?)(?!\p{L})|आवाज/iu;
const PICTURE = /(?<!\p{L})(?:photos?|pictures?|images?|pics?|visuals?|scenes?|clips?|animations?|cartoons?|logos?|tasbir|chitra)(?!\p{L})|फोटो|तस्[बव]िर|चित्र|एनिमे[सश]न|लोगो/iu;
const KIND = [['scene', /(?<!\p{L})(?:animat\p{L}*|cartoons?|drawings?|drawn)(?!\p{L})|एनिमे[सश]न|कार्टुन/iu], ['app', /(?<!\p{L})(?:logos?|brands?|app|apps|website)(?!\p{L})|लोगो/iu], ['photo', /(?<!\p{L})(?:photos?|real|pictures?|images?|pics?|tasbir)(?!\p{L})|फोटो|तस्[बव]िर/iu]];
// Words that ask, and do not say what to show.
const ASK = new RegExp(`(?<![\\p{L}\\p{M}])(?:${[
  'please|pls|kindly|can you|could you|i want|i need|i would like|there should be|should be|should|must|let it|it should|you|we|me|to see|want',
  'show(?:ing|s)?|put|use|add|change|changed|replace|replaced|swap|remove|delete|hide|make|display|give|have|has|insert|edit|fix|correct|switch|turn',
  'photos?|pictures?|images?|pics?|visuals?|scenes?|clips?|videos?|animations?|animated|animate|cartoons?|drawings?|drawn|logos?|brands?|apps?|real|new|another|different|other|better|good|nice|proper|relevant|related|suitable|matching|correct|right',
  'here|there|this|that|these|those|the|a|an|it|its|is|are|was|be|part|time|moment|place|section|line|instead|with|to|into|by|for|of|some|something|someone|and|then|also|from|at|in the video|on screen|screen|background',
  'wrong|bad|not good|not relevant|irrelevant|mistake|error|incorrect|do not like|don\'?t like|dont like|not',
  'dekha\\p{L}*|dinu\\p{L}*|deu|rakh\\p{L}*|hal(?:nu\\p{L}*|a|era)|hal|badal\\p{L}*|hata\\p{L}*|gar\\p{L}*|banau\\p{L}*|chahi\\p{L}*|yo|yaha|yahaa|tya|tyaha|tyo|ko|ka|ki|lai|le|ma|ra|chha|cha|galat|ramro|arko|naya|thau|thauma|satta|sathma|tasbir|chitra|bhako|bhayeko',
  'देखा[\\p{L}\\p{M}]*|दिनु[\\p{L}\\p{M}]*|राख[\\p{L}\\p{M}]*|हाल[\\p{L}\\p{M}]*|बदल[\\p{L}\\p{M}]*|हटा[\\p{L}\\p{M}]*|गर्?नु?[\\p{L}\\p{M}]*|बनाउ[\\p{L}\\p{M}]*|चाहि[\\p{L}\\p{M}]*|यो|यहाँ|यसमा|त्यो|त्यहाँ|को|का|की|लाई|ले|मा|र|छ|गलत|राम्रो|अर्को|नयाँ|ठाउँमा|सट्टा|फोटो|तस्[बव]िर|चित्र|एनिमे[सश]न|कार्टुन|लोगो|भएको',
].join('|')})(?![\\p{L}\\p{M}])`, 'giu');
const tidy = (s) => s.replace(/[“”"'‘’`]/g, ' ').replace(/^[\s,.:;।!-]+|[\s,.:;।!-]+$/g, '').replace(/\s+/g, ' ');
/** What is asked for, without the asking: "show a photo of a nurse instead of this" -> "nurse". */
export const subject = (s) => tidy(tidy(s.replace(/(?<!\p{L})instead of\s.*$/iu, ' ')).replace(ASK, ' ').replace(/\s*,\s*/g, ' ')).replace(/^(?:of|a|an|the|about)\s+/i, '');

/** The words of a wish as a photo search, in English. */
export function photoWords(text) {
  const en = wishWords(text); if (en.length) return en.slice(0, 6).join(' ');
  return '';
}

const place = (was, x) => { // where the words x stand among the words said
  const a = was.split(/\s+/).filter(Boolean), b = x.split(/\s+/).filter(Boolean), plain = (w) => norm(w.replace(/[^\p{L}\p{M}\p{N}]/gu, ''));
  if (!b.length) return null;
  for (let i = 0; i + b.length <= a.length; i++) if (b.every((w, k) => plain(a[i + k]) === plain(w))) return { a, i, n: b.length };
  // A word with its ending, as in जर्मनी for जर्मनीमा.
  if (b.length === 1 && plain(b[0]).length > 2) { const i = a.findIndex((w) => plain(w).startsWith(plain(b[0]))); if (i >= 0) return { a, i, n: 1, rest: a[i].slice(b[0].length) }; }
  return null;
};
const swapIn = (was, x, y) => { const p = place(was, x); if (!p) return null; const old = p.a.slice(p.i, p.i + p.n).join(' '), end = p.rest ?? /[,।.?!]+$/.exec(old)?.[0] ?? ''; return [...p.a.slice(0, p.i), ...(y ? [y + (end && !y.endsWith(end) ? end : '')] : []), ...p.a.slice(p.i + p.n)].join(' ').replace(/\s+/g, ' ').trim(); };

const pairs = [
  /(?:change|replace|correct|fix|swap|edit)\s+(?:the\s+)?(.+?)\s+(?:to|with|into|by|as)\s+(.+)$/iu,
  /^(?:the\s+)?(.+?)\s+(?:should be|must be|is wrong,?\s*(?:it\s*(?:is|'s|should be))?|hoina,?|होइन,?)\s+(.+)$/iu,
  /^(.+?)\s*(?:ko|को)\s*(?:satta(?:ma)?|thau\s?ma|सट्टा(?:मा)?|ठाउँमा)\s+(.+)$/iu,
];
const swapped = /^(?:show|put|use|write|add)?\s*(.+?)\s+(?:instead of|in place of|not)\s+(.+)$/iu;

/**
 * One wish. ctx: { style, said: (from, to) => the words spoken then }
 * Gives { kind, ... } ready for a fix, or { problem }.
 */
export function readOne(text, from, to, ctx) {
  const was = ctx.said(from, to), kept = [], raw = text.replace(/[“"‘`]([^“”"’`]+)[”"’`]/gu, (_, q) => { kept.push(q.trim()); return ` «${kept.length - 1}» `; }), back = (s) => s.replace(/«(\d+)»/g, (_, n) => kept[n]);
  const s = tidy(raw), words = CAPTIONS.test(s), pic = PICTURE.test(s), voice = VOICE.test(s) && !pic, clean = (x) => tidy(back(x).replace(/^(?:the\s+)?(?:words?|captions?|spelling|text|subtitles?)\s+/iu, '')), stopAsk = (x) => x.replace(/\s+(?:gara?|garnu\p{L}*|lekha?|lekhnu\p{L}*|rakha?|rakhnu\p{L}*|गर[\p{L}\p{M}]*|लेख[\p{L}\p{M}]*|राख[\p{L}\p{M}]*|हुनुपर्छ|please)$/iu, '');
  const caption = (t) => ({ kind: 'caption', text: t, what: t ? `Captions: ${t}` : 'No captions' });
  // One word for another in the captions.
  if (!pic && !voice) {
    let two = null; for (const re of pairs) { const m = re.exec(s); if (m) { two = [clean(m[1]), clean(stopAsk(m[2]))]; break; } }
    if (!two) { const m = swapped.exec(s); if (m) two = [clean(m[2]), clean(m[1])]; }
    if (two && two[0]) { const t = swapIn(was, two[0], two[1]); if (t !== null) return caption(t); if (words && !/^(?:this|it|the|captions?|text)?$/i.test(two[0].replace(CAPTIONS, '').trim())) return { problem: `"${two[0]}" is not in the captions there. They say: ${was || 'nothing'}` }; }
  }
  if (words && !pic && !voice) {
    if (REMOVE.test(s)) { const only = clean(s.replace(new RegExp(REMOVE.source, 'giu'), ' ').replace(/(?<!\p{L})(?:the|all|any|words?|captions?|subtitles?|text|here|from|this|part|in|should|be|there)(?!\p{L})/giu, ' ').replace(/क्याप्सन|अक्षर|[ा-्]*नुहोस्|उनुहोस्/gu, ' ')); if (!only) return caption(''); const t = swapIn(was, only, ''); return t === null ? /\p{L}/u.test(only) && kept.length ? { problem: `"${only}" is not in the captions there. They say: ${was || 'nothing'}` } : caption('') : caption(t); }
    const said = kept.length ? kept.at(-1) : clean(s.replace(/^.*?(?:captions?|subtitles?|text|words?|spelling)\s*(?:here\s*)?(?:should\s+(?:say|be|read)|to\s+say|says?|is|to|as|:|=)?\s*/iu, ''));
    if (said && said !== s && !/^(?:wrong|bad|is wrong|galat|mistake|incorrect|error)$/iu.test(said)) return caption(said);
    return { problem: 'Write the right words too, for example: change "जर्मन" to "जर्मनी"', kind: 'caption' };
  }
  if (voice) {
    if (REMOVE.test(s) && !kept.length) return { problem: 'Only the voice cannot be taken out. Write "remove this part" to take out the picture and the voice together.' };
    const said = kept.at(-1) ?? clean(s.replace(/^.*?(?:should\s+say|say(?:s|ing)?|voice|audio|recording|aawa[jz]|awa[jz]|आवाज)\s*(?:to|with|as|:|should\s+(?:say|be))?\s*/iu, '')); 
    return { kind: 'voice', text: said || was, needs: 'audio', what: `New voice: ${said || was}` };
  }
  const about = back(subject(s.replace(/«\d+»/g, (m) => ` ${back(m)} `)));
  if (REMOVE.test(s) && !pic) {
    const left = tidy(about.replace(new RegExp(REMOVE.source, 'giu'), ' ').replace(/(?<!\p{L})(?:cut|out|off|whole|completely|video|sentence|entire|bhag|hissa|भाग|उनुहोस्|नुहोस्)(?!\p{L})/giu, ' '));
    if (!left || !wishWords(left).length) return { kind: 'cut', what: was ? `Removed: ${was}` : 'Removed' };
  }
  // A picture.
  let show = REMOVE.test(s) ? '' : about, note; for (const re of [pairs[0], pairs[2]]) { const m = re.exec(s); if (m && subject(back(m[2]))) { show = subject(back(m[2])); break; } }
  const asked = pic || new RegExp(`(?<!\\p{L})(?:${COMMAND})`, 'iu').test(s);
  if (!asked && show && !(show.match(/[\p{L}\p{M}]+/gu) ?? []).some((w) => isEnglish(w.toLowerCase()) || conceptFor(w))) return { problem: 'I did not understand this. Say what to show, for example: show a nurse in a hospital' };
  if (!show && !pic && !new RegExp(COMMAND, 'iu').test(s)) return { problem: 'I did not understand this. Say what to show, for example: show a nurse in a hospital' };
  if (!show) { // only "wrong picture": what is said there decides
    const c = (was.match(/[\p{L}\p{M}]+/gu) ?? []).map(conceptFor).filter(Boolean).sort((a, b) => b.weight - a.weight)[0];
    if (!c) return { problem: 'Say what to show instead, for example: show a nurse in a hospital' };
    show = c.en; note = `Chosen from what is said there: ${was}`;
  }
  let type = KIND.find(([, re]) => re.test(s))?.[0] ?? (appsIn(show).length ? 'app' : ctx.style === 'photos' ? 'photo' : 'scene');
  if (type === 'photo' && isDrawn(ctx.style) && !/(?<!\p{L})(?:real|photos?)(?!\p{L})|फोटो/iu.test(s)) type = 'scene';
  if (type === 'app') { const name = appsIn(show)[0]?.name ?? show; return { kind: 'picture', visual: { type: 'app', name: name.slice(0, 60) }, what: `Real picture of ${name}`, note }; }
  if (type === 'scene') {
    const list = findScenes(show, 8); if (list.length && list[0].score > 1) return { kind: 'picture', visual: { type: 'scene', name: list[0].name }, what: `Animation: ${list[0].title}`, options: list.map(({ name, title }) => [name, title]), note };
    note = `There is no animation of "${show}", so this looks for a photo.`;
  }
  const query = photoWords(show); if (!query) return { problem: `I do not know the word "${show}". Write what to show in English.` };
  return { kind: 'picture', visual: { type: 'photo', query }, what: `Photo: ${query}`, note };
}

/** Everything written, which may hold several changes with their own times. from/to: the part marked on the page, or null. */
export function readWish(text, mark, ctx) {
  const t = digits(String(text ?? '')).trim(), out = []; if (!t) throw new Error('Write what to change');
  if (t.length > 2000) throw new Error('Write at most 2,000 characters');
  let last = mark;
  for (const line of t.split(/\n+|;|।(?=\s*\S)|(?<=[^\d])\.\s+/u)) {
    const parts = line.split(new RegExp(`\\s*,?\\s+(?:and|then|ani|अनि)\\s+(?=(?:${COMMAND})(?![\\p{L}\\p{M}]))|,\\s*(?=(?:(?:from|at|between)\\s+)?${T}\\s*(?:to|till|dekhi|देखि|-|–|and)\\s*\\d)`, 'iu'));
    for (const p of parts) {
      let rest = p, when = null; const range = [...p.matchAll(RANGE)].find(isTime);
      if (range) { when = [sec(range[1]), sec(range[2])]; rest = p.replace(range[0], ' '); }
      else { const one = [...p.matchAll(ONE)][0]; if (one) { const a = sec(one[1]); when = ctx.shotAt?.(a) ?? [a, a + 3]; rest = p.replace(one[0], ' '); } }
      if (!/[\p{L}\p{N}]/u.test(rest)) { if (when) last = when; continue; } // a time on a line of its own is for what follows
      if (when) last = when;
      if (!last) { out.push({ text: p.trim(), problem: 'Say when, for example 0:12 to 0:15, or mark the part on the video first' }); continue; }
      const [from, to] = last;
      out.push(!(to > from) ? { text: p.trim(), problem: 'The end must be later than the start' } : from >= ctx.seconds ? { text: p.trim(), problem: 'The video is shorter than that' } : { text: p.trim(), from, to: Math.min(to, ctx.seconds), ...readOne(rest, from, to, ctx) });
    }
  }
  if (!out.length) throw new Error('Write what to change');
  return out.slice(0, 40);
}
