// Checks a script before the video is made. The rules are adapted from two MIT-licensed skill sets kept in skills/:
// vyralcontent/content-skills (openings, closing asks) and coreyhaines31/marketingskills (clear, honest copy).
// No AI and no internet: it finds known weak spots and points to the owner's own better lines. It never invents claims.
import { detectLanguage, displayText } from './normalize.js';
import { isHealth } from './refs.js';
import { withoutNotes } from './tones.js';

const PER_SECOND = 13; // characters spoken in a second, as elsewhere in the app
const plain = (t) => displayText(withoutNotes(t)).replace(/\*\*|__|`/g, '');
/** Sentences of a script. "रु." and "Dr." do not end one. */
export const sentencesOf = (t) => (plain(t).replace(/\s*\n\s*\n\s*/g, '\n').match(/[^।.?!\n]*(?:(?:(?<=(?:^|\s)(?:रु|रू|डा|Rs|Dr|Mr|Mrs))\.|\.(?=\d))[^।.?!\n]*)*(?:[।.?!]+["”’)]*|\n|$)/gu) ?? []).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));

const W = (words) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}])`, 'iu');
const GREETING = /^(?:["“]?\s*)(?:नमस्ते|नमस्कार|हेलो|हेल्लो|हाई|hello|hi|hey|welcome|good (?:morning|evening))(?![\p{L}\p{M}])|स्वागत छ|welcome (?:back )?to (?:my|our|the)/iu;
const ANNOUNCE = /(?:आज|यो भिडियोमा|आजको भिडियोमा)[^।?!]*(?:कुरा गर|जान्ने|जान्नेछ|बताउ|बताउँ|हेर्ने|हेर्नेछ|चर्चा गर|सिक्ने)|(?:today|in this video)[^.?!]*(?:talk|discuss|show you|learn|going to|look at)/iu;
const TEASE = /विश्वास (?:नै )?(?:गर्नु|गर्न)[^।]*(?:हुन्न|सक्नुहुन्न)|थाहा पाए(?:र|पछि)? (?:छक्क|चकित)|you won['’]?t believe|this changed everything|wait (?:for it|till|until)/iu;
const COMMAND = /^(?:रोक्नुहोस्|पर्खनुहोस्|एकछिन रोकि|stop scrolling|wait|listen up)(?![\p{L}\p{M}])/iu;
const BRAND = /(?:हामी|हाम्रो)[^।?!]*(?:खुसी|खुशी|गर्व|उत्साहित)|we(?:['’]re| are) (?:excited|proud|happy|thrilled)|check out our/iu;
const FOLLOW = /फलो|फ़लो|सब्स्क्राइब|subscribe|follow (?:us|me|for|our|my)|\bfollow\b(?=[^.?!]*(?:more|page|channel))/iu;
const LIKE = /लाइक|(?<![\p{L}])like (?:and|,|this|if|for|the video)|double[- ]tap/iu;
const COMMENT_ACT = /कमेन्टमा\s*["“']?(?:yes|हो|ok|info|link)|comment\s*["“']?(?:yes|ok|info|link)|tag (?:a|your|\d+)|ट्याग गर/iu;
const COMMENT = /कमेन्ट|कमेण्ट|\bcomment\b/iu, SAVE = /सेभ|सुरक्षित राख्नुहोस्|\bsave (?:this|it|the)/iu, SHARE = /सेयर|शेयर|पठाउनुहोस्|पठाइदिनुहोस्|\bshare\b|send this/iu;
const CONTACT = /सम्पर्क|फोन गर|कल गर|म्यासेज गर|मेसेज गर|अर्डर|पसलमा आउ|आउनुहोस्|भेट्नुहोस्|\b(?:call|contact|message|order|visit|book|dm)\b/iu;
const BYE = /(?:हेर्नुभएको(?:मा)?|हेरिदिनु)[^।]*धन्यवाद|^\s*धन्यवाद|फेरि भेटौं|फेरि भेटौँला|thanks? (?:you )?for watching|see you (?:next|in)/iu;
const CLAIM = /सबैभन्दा (?:राम्रो|उत्कृष्ट|सस्तो)|नम्बर (?:१|1|वान)|शतप्रतिशत|१००\s?%|100\s?%|ग्यारेन्टी|the best|number one|#1|guaranteed|world[- ]class|industry[- ]leading|trusted by thousands/iu;
const WARN = W('गल्ती|खतरा|खतरनाक|जोखिम|सावधान|नगर्नुहोस्|नदिनुहोस्|ठगी|ठग्\\p{M}*|मृत्यु|नोक्सान|mistakes?|danger(?:ous)?|risk|never|avoid|scam|warning|wrong');
const HOW = /कसरी|तरिका|उपाय|how to|ways? to|steps?/iu, NUMBER = /\d|[०-९]|(?<![\p{L}\p{M}])(?:दुई|तीन|चार|पाँच|छ वटा|सात|आठ|नौ|दश|सय|हजार|लाख|करोड|two|three|four|five|ten|hundred|thousand)(?![\p{L}\p{M}])/iu;
const QUESTION = /\?|(?:^|\s)(?:के|किन|कसरी|कति|कहिले|कहाँ)(?=\s)/u, YOU = /तपाईं|तपाईँ|तपाँइ|\byou(?:r|['’]re)?\b/iu;

export const HOOKS = { question: 'a question', number: 'a number', warning: 'a warning or mistake', how: 'a "how to"', plain: 'a plain statement' };
/** What kind of opening a script has. */
export function hookOf(text) {
  const s = sentencesOf(text)[0] ?? '';
  return WARN.test(s) ? 'warning' : NUMBER.test(s) ? 'number' : HOW.test(s) ? 'how' : QUESTION.test(s) ? 'question' : 'plain';
}
// A line that leans on the one before it cannot open a video.
const LEANS = /^["“'‘]|(?:^|\s)(?:यी|यिनी\p{M}*|उनी\p{M}*|उसले|त्यो|त्यसले|त्यसको|त्यहाँ|यसले|यसको)(?=\s)|^(?:this|that|these|those|it|they|he|she|so|then)\b/iu;
const alone = (s) => { const t = s.replace(/^(?:तर|अनि|र|त्यसैले|but|and|so)\s+/iu, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const weak = (s) => GREETING.test(s) || ANNOUNCE.test(s) || TEASE.test(s) || BRAND.test(s) || FOLLOW.test(s) || LIKE.test(s) || BYE.test(s);
const pull = (s) => (weak(s) ? -5 : 0) + (WARN.test(s) ? 3 : 0) + (NUMBER.test(s) ? 2 : 0) + (QUESTION.test(s) ? 2 : 0) + (YOU.test(s) ? 1 : 0) - (s.length > 90 ? 2 : s.length < 12 ? 3 : 0);

/** Weak spots, most important first. `line` is the owner's own sentence; `better` is another of theirs to open with.
 * @returns {{ok: boolean, tips: {id, title, why, line?, better?}[], opening: string}} */
export function coach(text) {
  const all = sentencesOf(text), tips = [], add = (id, title, why, more = {}) => { if (!tips.some((t) => t.id === id)) tips.push({ id, title, why, ...more }); };
  if (all.length < 2) return { ok: true, tips, opening: '' };
  const ne = detectLanguage(text) === 'ne', first = all[0], early = all.slice(0, Math.max(1, Math.floor(all.length / 3))), end = all.slice(-2), joined = all.join(' ');
  // The strongest line is often hidden a little later.
  const best = all.slice(1, -1).map(alone).filter((s) => s.length >= 20 && !LEANS.test(s)).map((s, i) => ({ s, p: pull(s) - i * 0.15 })).sort((a, b) => b.p - a.p)[0], better = best && best.p >= 2 && best.p > pull(first) + 1 && pull(first) < 2 ? { better: best.s } : {};
  if (GREETING.test(first)) add('greeting', 'Leave out the greeting', 'People decide in the first 2 to 3 seconds. Begin with what they get.', { line: first, ...better });
  else if (ANNOUNCE.test(first)) add('announce', 'Do not announce the topic', 'Saying what the video is about uses up the seconds that matter. Go straight to it.', { line: first, ...better });
  else if (TEASE.test(first)) add('tease', 'Say what the surprise is about', 'A tease with no subject feels like a trick. Name the kind of thing people will learn.', { line: first, ...better });
  else if (BRAND.test(first)) add('brand', 'Start with the viewer, not the business', 'Open with their problem or what they gain. The business can come later.', { line: first, ...better });
  else if (COMMAND.test(first)) add('command', 'Give a reason, not an order', 'An order only works when something truly surprising follows at once.', { line: first, ...better });
  else if (better.better) add('order', 'You have a stronger opening', 'This later line has a question, number or warning that catches people faster.', { line: first, ...better });
  else if (pull(first) <= 0) add('plain', 'Make the opening more specific', ne ? 'Begin with a question, a real number or a common mistake. For example: "के तपाईं पनि यो गल्ती गर्दै हुनुहुन्छ?"' : 'Begin with a question, a real number or a common mistake.', { line: first });
  if (first.length > 75) add('long-open', 'Shorten the first sentence', `It takes about ${Math.round(first.length / PER_SECOND)} seconds to say. Aim for 4 or less.`, { line: first });
  if (all.length > 3 && early.some((s) => FOLLOW.test(s) || LIKE.test(s))) add('early-ask', 'Move the ask to the end', 'Asking people to follow before they have learned anything makes them leave.', { line: early.find((s) => FOLLOW.test(s) || LIKE.test(s)) });
  const long = all.slice(1).filter((s) => s.length > 170).sort((a, b) => b.length - a.length)[0];
  if (long) add('long', 'Split this long sentence', 'One idea in each sentence is easier to follow by ear.', { line: long });
  const claim = all.find((s) => CLAIM.test(s) && !QUESTION.test(s));
  if (claim) add('claim', isHealth(joined) ? 'Be careful with this health claim' : 'Show proof for this claim', isHealth(joined) ? 'Health advice should not promise a result. Say what is true and where it comes from.' : 'Words like "best" are easy to ignore. Give the number, price or example behind it.', { line: claim });
  const asks = [['like', LIKE], ['follow', FOLLOW], ['comment', COMMENT], ['save', SAVE], ['share', SHARE]].filter(([, re]) => re.test(joined)).length, last = end.join(' ');
  const example = isHealth(joined) ? (ne ? '"घरमा सानो बच्चा हुने साथीलाई यो पठाउनुहोस्।"' : '"Send this to a friend with a small child."') : HOW.test(joined) ? (ne ? '"फेरि चाहिँदा हेर्न यो भिडियो सेभ गर्नुहोस्।"' : '"Save this for the next time you need it."') : (ne ? '"यो काम लाग्ने एक जना साथीलाई पठाउनुहोस्।"' : '"Send this to the one friend who needs it."');
  if (asks > 1) add('asks', 'Ask for one thing only', `Several requests together weaken each other. Choose one, such as ${example}`);
  else if (COMMENT_ACT.test(joined)) add('bait', 'Ask for a real answer', 'Apps can show a video less when it asks for "YES" comments or tags. Ask what people think or did.', { line: all.find((s) => COMMENT_ACT.test(s)) });
  else if (![CONTACT, SAVE, SHARE, COMMENT, FOLLOW, LIKE].some((re) => re.test(last))) add('no-ask', 'End with one clear request', `Tell people what to do next. For example: ${example}`);
  else if (FOLLOW.test(last) || LIKE.test(last)) add('weak-ask', 'Ask people to save or send it', `This usually helps more than a like or follow. For example: ${example}`, { line: end.find((s) => FOLLOW.test(s) || LIKE.test(s)) });
  if (BYE.test(all.at(-1))) add('bye', 'Leave out the goodbye', 'Thanks at the end tells people the video is over, so they leave early.', { line: all.at(-1) });
  return { ok: !tips.length, tips: tips.slice(0, 6), opening: hookOf(text) };
}
