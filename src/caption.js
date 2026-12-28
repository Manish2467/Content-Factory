// Captions the way a person writes them: a question, what the video covers, the useful parts, a warm line, what to do next.
// Only what is said in the video is used. There are never times in them.
import { conceptFor } from './lexicon.js';
import { sentences } from './own.js';

// What a video may be about: words that show it, its emoji, and the hashtags people search for.
const FAMILY = [
  [/ausbildung|आउसबिल्डुङ/iu, '🇩🇪', 'Ausbildung Germany AusbildungNepal NepaliInGermany GermanyDream'],
  [/\bgerman(?:y)?\b|जर्मन/iu, '🇩🇪', 'Germany NepaliInGermany'],
  [/german language|german भाषा|जर्मन भाषा|\bgoethe\b|\b[ab][12]\b(?= level| exam)/iu, '🗣️', 'GermanLanguage LearnGerman'],
  [/japan|जापान/iu, '🇯🇵', 'Japan NepaliInJapan'], [/korea|कोरिया|\bEPS\b/iu, '🇰🇷', 'Korea NepaliInKorea'], [/australia|अ[षस्ट]*्?रेलिया/iu, '🇦🇺', 'Australia NepaliInAustralia'],
  [/canada|क्यानडा/iu, '🇨🇦', 'Canada NepaliInCanada'], [/\b(?:uk|britain|london)\b|बेलायत/iu, '🇬🇧', 'UK NepaliInUK'], [/america|\busa\b|अमेरिका/iu, '🇺🇸', 'USA NepaliInUSA'], [/dubai|qatar|दुबई|कतार|खाडी/iu, '✈️', 'NepaliInGulf'],
  [/\bvisa\b|भिसा/iu, '🛂', 'VisaProcess StudyAbroad'], [/student|विद्यार्थी|qualification|certificate|university|विश्वविद्यालय/iu, '🎓', 'NepaliStudents InternationalStudents StudyAbroad'],
  [/हिटर|heater/iu, '🔥', 'HeaterSafety WinterSafety HomeSafety'], [/मोनोअक्साइड|monoxide/iu, '⚠️', 'CarbonMonoxide'], [/आगलागी|fire safety/iu, '🔥', 'FireSafety'],
  [/नवजात|newborn/iu, '👶', 'NewbornCare BabyCare NewMom'], [/शिशु|\bbab(?:y|ies)\b/iu, '👶', 'BabyCare Parenting'], [/बच्चा|बालबालिका|children/iu, '👶', 'ChildHealth Parenting'], [/निमोनिया|pneumonia/iu, '🫁', 'Pneumonia PneumoniaAwareness'],
  [/जाडो|winter/iu, '❄️', 'WinterCare WinterTips'], [/रुघा|खोकी|cough|\bflu\b/iu, '🤧', 'ColdAndCough'], [/अदुवा|लसुन|बेसार|घरेलु उपाय|home remed/iu, '🍵', 'HomeRemedies'], [/पोषण|पोषिल|nutrition|फलफूल/iu, '🥗', 'HealthyFood Nutrition'], [/व्यायाम|exercise/iu, '💪', 'Fitness'], [/निद्रा|sleep/iu, '😴', 'BetterSleep'],
  [/स्वास्थ्य|health|लक्षण|symptom|अस्पताल|डाक्टर/iu, '🩺', 'HealthTips HealthAwareness NepaliHealth'],
  [/ठग|scam|phishing|\bfraud\b|\botp\b/iu, '⚠️', 'ScamAlert CyberSafety OnlineFraud'], [/esewa|इसेवा|khalti|खल्ती/iu, '📱', 'eSewa Khalti DigitalNepal'], [/बैंक|\bbank\b/iu, '🏦', 'Banking'], [/\bAI\b|artificial intelligence|chatgpt/u, '🤖', 'AI TechNepali'], [/computer|कम्प्युटर|internet|इन्टरनेट|software|मोबाइल/iu, '📱', 'TechNepali TechTips'],
  [/नर्स|nurs(?:e|ing)/iu, '🩺', 'Nursing NepaliNurse'], [/नोकरी|रोजगार|vacancy|\bjobs?\b|भर्ना/iu, '💼', 'JobVacancy NepalJobs'], [/व्यवसाय|business/iu, '📈', 'NepaliBusiness'], [/किसान|खेती|farm/iu, '🌾', 'NepaliFarmer Agriculture'], [/हिमाल|सगरमाथा|everest|trek/iu, '🏔️', 'Himalayas VisitNepal'], [/पैसा|रुपैयाँ|\bmoney\b|बचत/iu, '💰', 'MoneyTips'],
];
/** Families in the text, the most talked about first. */
const BROAD = /HealthTips|InternationalStudents|Nutrition|WinterCare|StudyAbroad|ChildHealth|TechTips|BetterSleep/; // true of many videos, so a closer subject goes first
export const about = (text, hook = '') => FAMILY.map(([re, emoji, tags], i) => ({ n: (text.match(new RegExp(re.source, `${re.flags}g`)) ?? []).length * (BROAD.test(tags) ? 1 : 2) + (re.test(hook) ? 3 : 0), emoji, tags: tags.split(' ').map((t) => `#${t}`), i })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.i - b.i);

const ORDER = /^(?:पहिलो|दोस्रो|तेस्रो|चौथो|पाँचौँ?|छैटौँ?|सातौँ?|अन्तिम|first(?:ly)?|second(?:ly)?|third(?:ly)?|finally|last(?:ly)?|next)(?:\s*(?:कुरा|मा))?[\s.…,:!]+/iu;
const LINK = /^(?:त्यसैले|तर|अनि|त्यस्तै|साथै|विशेषगरी|किनकि|अब|र|यसैगरी|सबैभन्दा पहिले|so|but|and|also|because|then|now)(?:[\s,]+)/iu;
const CALL = /फलो|follow|subscribe|सब्स्क्राइब|जोडि|comment|कमेन्ट|share गर|सेयर|धन्यवाद|thank you|like गर|यस्तै .{0,40}का लागि|यस्ता .{0,40}का लागि|commitment/iu;
const HANGING = /^(?:यस्ता|यस्तो|यसको|यसले|यसलाई|यसबाट|यस|यो|त्यो|यी|ती|यस्तै|उनी|this|these|those|it|that|they|he|she)(?:\s)/iu;
const EMPTY = /(?:कुरा\s*(?:छ|हो|होइन)?|सावधान|याद (?:राख|गर)नुहोस्|ध्यान दिनुहोस्|remember|listen|important thing|कुराहरू? (?:बुझ्नुपर्छ|थाहा .{0,20}(?:जरुरी|आवश्यक) छ))[.…!।\s]*$/iu;
const PREFACE = /^(?:एउटा कुरा[^,.।]{0,30}ध्यान दिनुहोस्|याद (?:राख|गर)्?नुहोस्|ध्यान दिनुहोस्|remember|keep in mind)[\s,:.…!]+/iu;
const smooth = (s) => s.replace(/\s*(?:\.{2,}|…)\s*(?=(?:र|and|वा|or)\s)/g, ' ').replace(/\s*(?:\.{2,}|…)\s*(?=\S)/g, ', ').replace(/(?:\.{2,}|…)\s*$/g, '').replace(/,\s*(?=[,।.!?])/g, '').replace(/\s+/g, ' ').replace(/\s+([,।.!?])/g, '$1').trim();
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Sentences, where an ellipsis is a pause inside one and not its end. */
export const whole = (text) => sentences(text).reduce((a, s) => { if (a.length && /(?:\.{2,}|…)\s*$/.test(a.at(-1))) a[a.length - 1] += ` ${s.trim()}`; else a.push(s.trim()); return a; }, []);
/** The useful sentences, in order. `part` ones are the end of a list ("..., which documents you need") and fit only a list. */
export function points(texts, brand = '') {
  const out = [], name = brand.replace(/^@/, '').split(/[_\s]/)[0].toLowerCase();
  texts.forEach((text, n) => {
    whole(text).forEach((raw, k) => {
      if (/\?/.test(raw) || CALL.test(raw) || (name.length > 3 && raw.toLowerCase().includes(name))) return;
      let s = raw.replace(ORDER, ''); const listed = s !== raw; s = smooth(s.replace(LINK, '').replace(ORDER, '').replace(LINK, '').replace(PREFACE, ''));
      const part = /\s*भन्ने\s+कुरा[।.]?$/u.test(s); if (part) s = s.replace(/\s*भन्ने\s+कुरा[।.]?$/u, '');
      if (HANGING.test(s) || (!part && EMPTY.test(s)) || s.length < (listed ? 9 : 24) || s.length > 175) return;
      const heavy = (s.match(/[\p{L}\p{M}]+/gu) ?? []).reduce((m, w) => m + ((conceptFor(w)?.weight ?? 0) >= 2 ? 1 : 0), 0);
      out.push({ n, k, text: upper(s), part: part || s.split(' ').length < 4, tiny: s.split(' ').length < 3, score: (listed ? 2.5 : 0) + (/नुहोस्|don't|never|always|should/iu.test(s) ? 2 : 0) + (/हुन सक्छ|सकिन्छ|सक्छ|हुन्छ|can |may /iu.test(s) ? 1 : 0) + Math.min(2, heavy * 0.6) + (/\d|[०-९]/.test(s) ? 1 : 0) - (s.length > 130 ? 1.5 : 0) - (/होइन[।.!]?$/u.test(s) ? 1.5 : 0) });
    });
  });
  return out;
}
/** The best of them, in the order they are said, from different places in the video. */
export function best(list, max, room = Infinity) {
  const kept = []; let used = 0;
  for (const x of [...list].sort((a, b) => b.score - a.score || a.n - b.n || a.k - b.k)) { if (kept.length === max) break; if (used + x.text.length > room || kept.filter((y) => y.n === x.n).length > 1) continue; kept.push(x); used += x.text.length; }
  return kept.sort((a, b) => a.n - b.n || a.k - b.k);
}

const NO_NAME = /^(?:the|your|our|you|we|apply|follow|system|school|position|background|supporting|information|genuine|convenience|commitment|video|comment|share|like|please|first|second|company|time|people|or|and|but|so|for|with|when|what|how|if|it|this|that)$/i;
const PLAIN = /^(?:Time|Work|Phone|Video|Message|Company|Price|Success|Friends|Warning|Link|First step|App|Room|Future|Skills|Opportunity|House|Home|People|Family|Body|Day|Night|Information|Hands|Head|Face|Person|Danger|Education|Country|World|Clothes|Food|Water)$/;
/** What the video covers, in a few names: "German Language, Documents, Visa". */
export function covers(text, lang, max = 4) {
  const seen = new Map(), add = (name, at, w) => { const k = name.toLowerCase().replace(/s$/, ''), x = seen.get(k); if (x) x.n += w; else seen.set(k, { name, at, n: w }); };
  if (lang === 'ne') for (const m of text.matchAll(/(?<![A-Za-z])[a-z]?[A-Z][A-Za-z-]{2,}(?: [A-Z][A-Za-z-]{2,})*/g)) { const words = m[0].split(' ').filter((w) => !NO_NAME.test(w)).slice(0, 2); if (words.length) add(words.join(' '), m.index, words.length > 1 ? 2.2 : 1.6); }
  for (const m of text.matchAll(/[\p{L}\p{M}]+/gu)) { const c = conceptFor(m[0]); if (c && c.weight >= 2 && !PLAIN.test(c.en) && !(lang === 'ne' && /^[A-Za-z]+$/.test(m[0]))) { const k = `~${c.en}`.toLowerCase(), x = seen.get(k), word = lang !== 'ne' ? c.en : text.includes(c.ne) ? c.ne : m[0].replace(/(?:हरू)?(?:मा|को|का|की|लाई|ले|बाट|सँग)$/u, ''); if (x) { x.n += c.weight * 0.7; if (word.length < x.name.length) x.name = word; } else seen.set(k, { name: word, at: m.index, n: c.weight * 0.7 }); } }
  const all = [...seen.values()].sort((a, b) => b.n - a.n || a.at - b.at);
  return all.filter((x, i) => !all.slice(0, i).some((y) => y.name.toLowerCase().includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(y.name.toLowerCase()))).slice(0, max).sort((a, b) => a.at - b.at).map((x) => x.name);
}

const ending = (texts, lang, brand) => { // the warm line near the end, if the script has one
  const name = brand.replace(/^@/, '').split(/[_\s]/)[0].toLowerCase();
  const all = texts.slice(-3).flatMap((t) => sentences(t).map((s) => s.trim())), good = all.filter((s) => !CALL.test(s) && !/\?/.test(s) && !(name.length > 3 && s.toLowerCase().includes(name)) && s.length >= 22 && s.length <= 120 && /सही जानकारी|सुरक्षित (?:बस|रह|राख)|स्वस्थ (?:रह|बस|राख)|रहौँ|बसौँ|राखौँ|सपना|stay safe|dream|you can do/iu.test(s) && !HANGING.test(s));
  return smooth(good.at(-1) ?? '').replace(LINK, '');
};
const join = (list, lang) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${lang === 'ne' ? 'र' : 'and'} ${list.at(-1)}`);

/** How to reach a business, one line each. */
export const reachLines = (kit, lang) => {
  const by = [kit?.phone, kit?.contact].filter(Boolean).join(', '), say = (n, e) => (lang === 'ne' ? n : e);
  return [by && say(`📞 सम्पर्क: ${by}`, `📞 Contact: ${by}`), kit?.place && say(`📍 ठेगाना: ${kit.place}`, `📍 Location: ${kit.place}`)].filter(Boolean).join('\n');
};

/**
 * @param {{texts: string[], title: string, lang: 'ne'|'en', handle: string, kit: object}} v
 * @returns {{youtube, tiktok, facebook, instagram}} the text above the hashtags
 */
export function writeCaptions({ texts, title, lang, handle = '', kit = null }) {
  // The last words often only name the channel. They say nothing about the subject.
  const body = texts.length > 2 && CALL.test(texts.at(-1)) ? texts.slice(0, -1) : texts, ne = lang === 'ne', say = (n, e) => (ne ? n : e), text = body.join(' '), kinds = about(text, texts[0]), emoji = kinds[0]?.emoji ?? '✨', other = kinds.find((k) => k.emoji !== emoji)?.emoji ?? '✅';
  const opening = whole(texts[0] ?? title).map((s) => smooth(s)).filter((s) => /[\p{L}\p{N}]/u.test(s)), ask = opening.find((s) => /\?/.test(s) && s.length >= 12) ?? opening.find((s) => s.length >= 20) ?? opening[0] ?? title;
  const next = opening.slice(opening.indexOf(ask) + 1).map((s) => s.replace(LINK, '')).find((s) => s.length >= 25 && s.length <= 125 && !HANGING.test(s) && !EMPTY.test(s) && !CALL.test(s));
  const hook = [`${upper(ask.replace(/^["“”]+|["“”]+$/g, ''))} ${emoji}`, next && upper(next)].filter(Boolean).join(' ');
  const names = covers(text, lang), cover = names.length > 1 ? say(`यो भिडियोमा ${join(names, lang)}${/[a-z]$/i.test(names.at(-1)) ? ' ' : ''}बारे सजिलो भाषामा जान्नुहोस्।`, `In this video: ${join(names, lang)}, explained simply.`) : '';
  const found = points(body, handle).filter((x) => !hook.includes(x.text.slice(0, 30))), all = found.filter((x) => x.tiny).length > 2 ? found : found.filter((x) => !x.tiny), full = all.filter((x) => !x.part);
  const warm = ending(body, lang, handle) || say('सही जानकारीले सही निर्णय लिन सजिलो बनाउँछ।', 'The right information makes the right choice easier.');
  const fresh = (list) => list.filter((x) => x.text.slice(0, 30) !== warm.slice(0, 30));
  const prose = best(fresh(full), 3, 330).map((x) => x.text).join(' '), list = (n, mark) => best(fresh(all), n).map((x) => `${mark} ${x.text.replace(/[।.]$/u, '')}`).join('\n');
  const follow = handle ? say(`थप जानकारीका लागि ${handle} लाई फलो गर्नुहोस्।`, `Follow ${handle} for more.`) : say('थप जानकारीका लागि फलो गर्नुहोस्।', 'Follow for more.');
  const sub = handle ? say(`यस्तै जानकारीका लागि ${handle} लाई सब्स्क्राइब गर्नुहोस्।`, `Subscribe to ${handle} for more videos like this.`) : say('यस्तै जानकारीका लागि सब्स्क्राइब गर्नुहोस्।', 'Subscribe for more videos like this.');
  const calls = reachLines(kit, lang), put = (...x) => x.filter(Boolean).join('\n\n');
  return {
    tiktok: put(hook, [cover, prose].filter(Boolean).join(' '), `${warm} ❤️`, `${say('काम लाग्यो भने सेभ गर्नुहोस्, साथीलाई पनि पठाउनुहोस्।', 'Save it, and send it to a friend who needs it.')} ${follow}`),
    facebook: put(hook, cover, list(5, '👉'), `${warm} ❤️`, say('तपाईंको अनुभव कस्तो छ? कमेन्टमा लेख्नुहोस्, र यो जानकारी चाहिने साथी वा परिवारलाई सेयर गर्नुहोस्।', 'What is your experience? Tell us in the comments, and share this with someone who needs it.'), follow, calls),
    instagram: put(hook, cover, list(4, other), `${warm} ❤️`, `${say('🔖 पछि हेर्न सेभ गर्नुहोस्।', '🔖 Save it for later.')} ${follow}`, calls),
    youtube: put(hook, cover, list(7, '✅') && `${say('मुख्य कुराहरू:', 'Main points:')}\n${list(7, '✅')}`, `${warm} ❤️`, `${sub} ${say('प्रश्न भए कमेन्टमा सोध्नुहोस्।', 'Ask your questions in the comments.')}`, calls),
  };
}

const KNOWN = new Set(FAMILY.flatMap((f) => f[2].split(' ').map((t) => `#${t}`.toLowerCase())));
const COUNT = { youtube: 12, tiktok: 16, facebook: 9, instagram: 18 };
const REACH = { ne: { youtube: '#Shorts #NepaliShorts #Nepal #Nepali', tiktok: '#fyp #foryou #viral #TikTokNepal #NepaliTikTok #Nepal', facebook: '#Nepal #FacebookReels #viral', instagram: '#Reels #NepaliReels #ExplorePage #viral #Nepal #Nepali' }, en: { youtube: '#Shorts #LearnOnYouTube', tiktok: '#fyp #foryou #viral #LearnOnTikTok', facebook: '#FacebookReels #viral', instagram: '#Reels #ExplorePage #viral' } };
/** Hashtags for one platform: what the video is about, the business, then the ones that spread it. */
export function tagsFor(platform, { text, hook = '', lang, brand = [], topics = [] }) {
  const kinds = about(text, hook), mine = new Set(kinds.flatMap((k) => k.tags.map((t) => t.toLowerCase())));
  // A saved tag about another subject (#TechNepali on a video about Germany) is left out.
  brand = brand.filter((t) => !KNOWN.has(t.toLowerCase()) || mine.has(t.toLowerCase()));
  const max = COUNT[platform], reach = (REACH[lang] ?? REACH.en)[platform].split(' '), room = max - reach.length - brand.length;
  const main = kinds.slice(0, 1).flatMap((k) => k.tags), rest = kinds.slice(1).filter((k) => k.n > 1 || kinds.length < 4), turns = Array.from({ length: 5 }, (_, i) => rest.map((k) => k.tags[i])).flat().filter(Boolean);
  const own = [...new Map([...main, ...turns, ...(kinds.length < 3 ? topics : [])].map((t) => [t.toLowerCase(), t])).values()].slice(0, Math.max(4, room));
  return [...new Map([...own, ...brand, ...reach].map((t) => [t.toLowerCase(), t])).values()].slice(0, max).join(' ');
}
