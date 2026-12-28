// Reads the whole script before any picture is chosen, and says what a word means in it.
// Two things that only share a name are not the same thing: "जस्ता लक्षण" is "such as", not the metal zinc,
// and Sagar Thapa is a person, not the sea. No AI and no internet are needed here.
import { bare, conceptFor, norm, CONCEPTS } from './lexicon.js';

const set = (s) => new Set(s.trim().split(/\s+/));
const L = '[\\p{L}\\p{M}\\p{N}]';

// --- words that name nothing to look at ---------------------------------------------
// Each has a page on Wikipedia about something else, so none of them may be looked up.
const NOTHING = new Set([...set(`जस्ता जस्तो जस्तै नाम नाउँ वस्तु बस्तु चीज जोखिम पहुँच पहुंच भाग अंग अङ्ग अंक अङ्क पटक चोटि बेला मूल मात्रा अवधि लक्षण कारण नतिजा फलस्वरूप फलदायी परिणाम
  प्रक्रिया सूचना संस्था अपेक्षा वैदेशिक विदेशी स्वदेशी आशा इच्छा चाहना विचार भावना अनुभव ज्ञान बुद्धि सत्य झुट धर्म कर्म पाप पुण्य अर्थ मतलब शब्द वाक्य भाषिक प्रश्न उत्तर जवाफ बस कल पास दर मत धारा राशि
  जरा पाठ गोली मन मुख किरण पवन दीप राम नयाँ पुरानो ठूलो सानो राम्रो नराम्रो सही गलत साँचो दायाँ बायाँ माथि तल अगाडि पछाडि भित्र बाहिर बीच नजिक टाढा सुरक्षित असुरक्षित खतरनाक
  उद्देश्य लक्ष्य आवश्यकता सम्भावना सम्भव असम्भव निर्णय नियन्त्रण प्रभाव असर फाइदा बेफाइदा हानि नोक्सान सुधार विकास परिवर्तन तुलना उदाहरण प्रकार किसिम तरिका विधि संख्या प्रतिशत आकार रूप रङ रंग
  देखा देखि सम्म सङ्केत संकेत चिन्ह चिह्न अनिवार्य सहायता सुनिश्चित जडान विषाक्तता गन्धहीन रङ्गहीन व्यक्ति मानिस मान्छे मानव व्यक्तिगत सामाजिक आर्थिक राष्ट्रिय अन्तर्राष्ट्रिय आन्तरिक बाह्य सार्वजनिक निजी
  भर्ना प्रतीक्षा तयारी सम्पर्क सम्बन्ध विश्वास सफलता असफलता मौका अवसर चुनौती प्रयास कोसिस मेहनत अभ्यास अध्ययन अनुसन्धान प्रमाण आधार सन्दर्भ विवरण नाता व्यवहार स्वभाव बानी शैली`)].flatMap((w) => [norm(w), bare(w)]));
export const saysNothing = (word) => NOTHING.has(norm(word)) || NOTHING.has(bare(word));

// --- people -------------------------------------------------------------------------
export const SURNAMES = set(`थापा शर्मा श्रेष्ठ गुरुङ तामाङ लिम्बू लिम्बु मगर न्यौपाने पौडेल पौड्याल खनाल घिमिरे गौतम ढकाल कोइराला भट्टराई भण्डारी बस्नेत कार्की खड्का खत्री क्षेत्री छेत्री केसी अधिकारी आचार्य उपाध्याय पन्त पन्थी जोशी भट्ट
  पाण्डे पाण्डेय रेग्मी रिजाल सुवेदी सापकोटा तिमिल्सिना तिम्सिना दाहाल निरौला नेपाल पोखरेल पराजुली भुसाल मैनाली लामिछाने वाग्ले शाह शाही सिंह ठाकुर यादव झा मिश्र चौधरी महतो मण्डल राई लामा शेर्पा घले पुन रोका बुढा रावल विष्ट बिष्ट कँडेल काफ्ले
  महर्जन डंगोल शाक्य बज्राचार्य मानन्धर प्रधान तुलाधर जोशी रानामगर विक परियार नेपाली गिरी पुरी अर्याल अर्ज्याल गजुरेल गैरे बराल बस्याल बुढाथोकी चापागाईं चौलागाईं देवकोटा ज्ञवाली खतिवडा लुइटेल मरासिनी ओली पण्डित रायमाझी सिग्देल सुनुवार उप्रेती
  thapa sharma shrestha gurung tamang limbu magar neupane paudel poudel khanal ghimire gautam dhakal koirala bhattarai bhandari basnet karki khadka khatri chhetri kc adhikari acharya upadhyay pant joshi bhatt pandey regmi rijal subedi sapkota timilsina
  dahal niraula nepal pokharel parajuli bhusal mainali lamichhane wagle shah shahi singh thakur yadav jha mishra chaudhary mahato mandal rai lama sherpa ghale pun rawal bista bishta kandel kafle maharjan dangol shakya bajracharya manandhar pradhan
  pariyar nepali giri puri aryal gajurel baral budhathoki devkota gyawali khatiwada luitel oli upreti kumar khan ahmed patel gupta`);
// These are also ordinary words (an officer, mustard, a lion), so the word before them must clearly be a name.
const UNSURE = set('अधिकारी राई नेपाल नेपाली पण्डित सिंह मगर प्रधान पुन पुरी रोका झा शाह लामा विक nepal nepali rai pun lama giri puri');
export const GIVEN = set(`अनिता सीता गीता रीता सुनिता सुनीता कविता अनिल सुनिल सुनील राजु राजेश रमेश सुरेश दिनेश महेश गणेश नरेश मुकेश राकेश विकास बिकास सुमन रोशन रोशनी सन्तोष सन्तोषी कृष्ण विष्णु हरि गोपाल गोविन्द श्याम रामु सुशील सुशिला सुजन सुजाता सुष्मा
  सरस्वती लक्ष्मी पार्वती राधा रमा उमा मिना मीना टिना रिना बिना निर्मला कमला विमला शान्ता सविता सबिता संगीता सङ्गीता ललिता पुष्पा शोभा मन्जु मञ्जु अञ्जु अन्जु सन्जु रन्जु अन्जली अञ्जली पूजा पुजा प्रिया प्रतिभा सृष्टि आयुष आयुषा आरती अस्मिता सुस्मिता रश्मी
  नविन नवीन प्रविन प्रवीण अशोक विनोद बिनोद प्रमोद मनोज सरोज पंकज अर्जुन भीम नकुल बिशाल विशाल निशान इशान आशिष आशिश मनिष मनीष मनिषा मनीषा निशा उषा दिपक दीपक दिपा दीपा दिपेश युवराज राजन साजन सुदीप सन्दीप प्रदीप कुलदीप बालेन रवि मिरा मीरा
  anita sita gita geeta rita sunita kavita anil sunil raju rajesh ramesh suresh dinesh mahesh ganesh naresh mukesh rakesh bikash bikas suman roshan santosh krishna bishnu hari gopal gobinda shyam sushil sujan sujata sushma saraswati laxmi lakshmi parbati
  radha rama uma mina meena rina bina nirmala kamala bimala sabita sangita sangeeta lalita puspa pushpa shova manju anju sanju ranju anjali puja pooja priya pratibha ayush asmita susmita rashmi nabin navin prabin praveen ashok binod pramod manoj saroj pankaj arjun
  bishal nishan ishan ashish manish manisha nisha usha dipak deepak dipa deepa rajan sajan sudip sandip pradip ram sagar maya john david michael james robert mary sarah anna maria`);
const MIDDLE = set('बहादुर बहादुर कुमार कुमारी प्रसाद माया राज लाल देवी नाथ मान सिंह bahadur kumar kumari prasad maya raj lal devi nath man');
const BEFORE = /(?:^|\s)(?:श्री|श्रीमती|सुश्री|श्रीमान्?|मिस्टर|मिस|डा\.?|प्रा\.?|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Prof\.?)\s+$/u;
const AFTER = /^\s+(?:जी|ज्यू|दाइ|दाई|दिदी|भाइ|बहिनी|सर|म्याम|म्याडम|काका|काकी|dai|didi|bhai|bahini|sir|ji)(?![\p{L}\p{M}])/iu;
const NAMED = /(?:(?:मेरो|उनको|उसको|उहाँको)\s+नाम\s+|\bmy name is\s+|\b(?:his|her) name is\s+|\bnamed\s+)$/iu;
const isGiven = (w) => GIVEN.has(w.toLowerCase()) || GIVEN.has(trim(w).toLowerCase());
const trim = (w) => w.replace(/(?:हरू|हरु)?(?:लाई|सँग|बाट|को|का|की|ले|मा|जी)$/u, (m, at) => (at >= 2 ? '' : m));
const words = (text) => [...text.matchAll(/[\p{L}\p{M}]+/gu)].map((m) => ({ w: m[0], i: m.index, end: m.index + m[0].length }));

/** Where people are named in a text. A word inside a person's name does not mean what it usually means. */
export function peopleIn(text, also = new Set()) {
  const ws = words(text), spans = [], person = (a, b) => spans.push({ i: ws[a].i, end: ws[b].end, name: ws.slice(a, b + 1).map((x) => trim(x.w)).join(' ') });
  const joined = (a, b) => b < ws.length && a >= 0 && /^\s+$/.test(text.slice(ws[a].end, ws[b].i)); // nothing but a space between them
  const nameLike = (w) => (/^[A-Za-z]/.test(w) ? /^[A-Z]/.test(w) : w.length > 1) && !saysNothing(w);
  for (let k = 0; k < ws.length; k++) {
    const { w, i, end } = ws[k], last = trim(w).toLowerCase();
    if (SURNAMES.has(last) && k && joined(k - 1, k)) {
      let a = k - 1; const ok = (n) => isGiven(ws[n].w) || MIDDLE.has(ws[n].w.toLowerCase());
      if (ok(a) || (!UNSURE.has(last) && nameLike(ws[a].w) && !/(?:को|का|की|ले|लाई|हरू|छ|हो|ने)$|^(?:र|वा|तर|अनि)$/u.test(ws[a].w))) { while (a > 0 && joined(a - 1, a) && k - a < 3 && (MIDDLE.has(ws[a].w.toLowerCase()) || ok(a - 1))) a--; person(a, k); continue; }
    }
    if ((BEFORE.test(text.slice(0, i)) || NAMED.test(text.slice(0, i))) && nameLike(w)) { person(k, k); continue; }
    if (isGiven(w) || also.has(trim(w)) || (AFTER.test(text.slice(end)) && nameLike(w) && !conceptFor(w) && /जी|ज्यू|ji/i.test(AFTER.exec(text.slice(end))[0]))) person(k, k);
  }
  return spans.filter((s) => !spans.some((o) => o !== s && o.i <= s.i && o.end >= s.end && o.end - o.i > s.end - s.i));
}

// --- one word, several meanings -----------------------------------------------------
// word | the words just before or after it | what it means then: a topic of lexicon.js, or null for nothing to show.
const RULES = [
  [/^चक्कर/u, { after: /^\s*(?:लाग|आउ|आए|आय)/u }, 'Dizziness'], [/^चक्कर/u, {}, null],
  [/^(?:कार्बन)/u, { after: /^\s*मोनो/u }, 'Carbon monoxide'], [/^मोनोअक्साइड|^monoxide/iu, {}, 'Carbon monoxide'],
  [/^हात/u, { after: /^\s*(?:हाल|पार|लाग्|पर्)/u }, null], [/^काम/u, { after: /^\s*(?:लाग्|लागि|नलाग)/u }, null],
  [/^निर्माण/u, { before: /(?:भविष्य|जीवन|करियर|चरित्र|सम्बन्ध|राष्ट्र|सपना|पहिचान|विश्वास|यात्रा|रगत|रक्त|हड्डी|कोष)[\p{L}\p{M}]*\s*$/u }, null], [/^उचाइ/u, { near: /सफलता|करियर|जीवन/u }, null],
  // A part of the body that hurts is the picture; the word for the pain adds nothing to it.
  [/^टाउको/u, { after: /^\s*(?:धेरै |निकै |साह्रै |बारम्बार )?दुख/u }, 'Headache'], [/^head$/i, { after: /^\s*(?:hurts?|aches?|pain)/i }, 'Headache'],
  [/^दुख/u, { before: /(?:टाउको|पेट|दाँत|घाँटी|कान|ढाड|कम्मर|घुँडा|छाती|आँखा)\s*(?:धेरै |निकै |साह्रै |बारम्बार )?$/u }, null],
  [/^घाँटी/u, { near: /छोए|छुनु|छाम|तापक्रम/u }, null],
  // Iron in food and blood is not the one for clothes.
  [/^(?:आइरन|iron)/iu, { near: /रगत|रक्त|क्याल्सियम|पोटासियम|भिटामिन|प्रोटिन|फाइबर|खनिज|पोषक|शरीर|खाना|blood|calcium|potassium|vitamin|protein|food|deficien/iu }, 'Iron-rich food'],
  // Held against the mother's chest is not a chest x-ray.
  [/^छाती/u, { near: /आमा|शिशु|बच्चा|बालक|काख|टाँस|अँगाल/u }, null],
  [/^हेरचाह/u, { near: /केयर|वृद्ध|ज्येष्ठ|अशक्त|दीर्घकालीन|संस्था|कामदार|रोजगार/u }, 'Caregiver'], [/^(?:परीक्षण|परिक्षण)/u, { near: /मेडिकल|स्वास्थ्य|रगत|प्रहरी|भिसा/u }, 'Health'],
  [/^खाता/u, { near: /कापी|कलम|विद्यार्थी|होमवर्क/u }, 'Books'],
  [/^सुन(?:ौँ|ौं|े|ेर|्दै|ि)/u, {}, null], [/^सुन$/u, { after: /^\s*(?:[,!।]|त\b|न\b|$)/u, far: /गहना|तोला|भाउ|चाँदी/u }, null],
  [/^बल/u, { after: /^\s*(?:लगा|गर|पुर|प्रयोग|दि|पूर्वक)/u }, null], [/^बल/u, { near: /शरीर|मांसपेशी|शक्ति|तागत|हड्डी/u }, null],
  [/^पर्दा/u, { before: /(?:मा|लाई|आवश्यक|समस्या|पानी|हिउँ|जाडो|काम|बिरामी|आपत|गाह्रो|दुःख)\s*$/u, far: /झ्याल|कोठा|कपडा|सिरक|ओछ्यान/u }, null],
  [/^पानी/u, { after: /^\s*पर्/u }, 'Rain'], [/^पानी/u, { after: /^\s*जहाज/u }, 'Ship'], [/^हावा/u, { after: /^\s*(?:कुरा|गफ)/u }, null],
  [/^हावा/u, { before: /(?:खुला|ताजा|स्वच्छ)\s*$/u }, 'Fresh air'],
  [/^ताल/u, { near: /सङ्गीत|संगीत|गीत|मादल|तबला|नाच|लय/u }, 'Music'], [/^मूल्य/u, { near: /मान्यता|नैतिक|संस्कार/u }, null],
  [/^[शस]ेयर|^shares?$/iu, { after: /^\s*(?:गर|this|it|the video)/iu }, null], [/^(?:जनवरी|फेब्रुअरी|मार्च|अप्रिल|मे|जुन|जून|जुलाई|अगस्ट|अगस्त|सेप्टेम्बर|अक्टोबर|नोभेम्बर|डिसेम्बर)(?:को|मा|देखि|सम्म|बाट)?$/u, {}, null], [/^नेट/u, { near: /जाली|भलिबल|फुटबल/u }, null],
  [/^चार्ज/u, { near: /शुल्क|रुपैयाँ|पैसा/u }, 'Money'],
  [/^apples?$/i, { near: /iphone|ipad|mac\b|ios|company|फोन|कम्पनी/iu }, 'Phone'], [/^mouse$/i, { near: /computer|click|keyboard/i }, 'Computer'],
  [/^bank$/i, { near: /river|stream/i }, 'River'], [/^clouds?$/i, { near: /data|server|storage|backup|computing/i }, 'Internet'],
  [/^watch$/i, { after: /^\s*(?:this|the|out|how|it|till|until|video|for|your)\b/i }, null], [/^light$/i, { after: /^\s*(?:meal|food|weight|clothes|snack|exercise)/i }, null],
  [/^book$/i, { after: /^\s*(?:a|your|now|an|the)\s*(?:ticket|appointment|table|room|flight|hotel|seat)?/i }, null], [/^fire$/i, { after: /^\s*(?:him|her|them|someone|employees?)\b/i }, null],
  [/^cold$/i, { near: /cough|fever|flu|sneez/i }, 'Fever'], [/^plant$/i, { near: /factory|power|industrial/i }, 'Industry'], [/^(?:python|java|bugs?)$/i, { near: /code|coding|program|software|developer/i }, 'IT'],
  [/^hands?$/i, { after: /^\s*(?:over|in|out)\b/i }, null], [/^heart$/i, { after: /^\s*of\b/i }, null], [/^park$/i, { after: /^\s*(?:the|your|my|a)\s*(?:car|bike)/i }, null],
];
const byName = (en) => CONCEPTS.find((c) => c.en === en) ?? null;
/** What this word means here: a topic, null for nothing to show, or undefined when there is only the usual meaning. */
export function senseOf(word, text, i) {
  for (const [re, { before, after, near, far }, to] of RULES) {
    if (!re.test(word)) continue;
    const a = text.slice(Math.max(0, i - 40), i), b = text.slice(i + word.length, i + word.length + 40);
    if ((before && !before.test(a)) || (after && !after.test(b)) || (near && !near.test(`${a} ${b}`)) || (far && far.test(`${a} ${b}`))) continue;
    return to && byName(to);
  }
  return undefined;
}

// --- the script as a whole ----------------------------------------------------------
const FIELDS = {
  politics: /राजनीति|मन्त्री|प्रधानमन्त्री|राष्ट्रपति|सांसद|संसद|चुनाव|निर्वाचन|पार्टी|नेता|मेयर|सरकार|politic|minister|president|election|parliament|mayor|government/iu,
  sport: /खेलाडी|फुटबल|क्रिकेट|भलिबल|खेलकुद|विश्वकप|गोल(?![\p{L}\p{M}])|म्याच|ओलम्पिक|player|football|cricket|match|world cup|olympic|goal|team/iu,
  screen: /फिल्म|चलचित्र|सिनेमा|अभिनेता|अभिनेत्री|नायक|नायिका|निर्देशक|सिरिज|film|movie|cinema|actor|actress|director|series|netflix/iu,
  music: /गीत|गायक|गायिका|सङ्गीत|संगीत|एल्बम|ब्यान्ड|song|singer|music|album|band|concert/iu,
  writing: /कवि|लेखक|उपन्यास|किताब|पुस्तक|साहित्य|कथा|poet|writer|author|novel|book|literature/iu,
  science: /वैज्ञानिक|विज्ञान|आविष्कार|भौतिक|रसायन|scien|physic|chemi|invent|discover/iu,
  faith: /भगवान|देवता|देवी|बुद्ध|मन्दिर|पूजा|शिव|हिन्दू|इस्लाम|क्रिश्चियन|गुम्बा|god|buddh|temple|hindu|christ|islam|prayer|saint/iu,
  business: /उद्योगपति|व्यवसायी|संस्थापक|कम्पनी|लगानी|अर्बपति|founder|ceo|company|entrepreneur|billionaire|invest|startup/iu,
  history: /इतिहास|राजा|रानी|राणा|युद्ध|शताब्दी|histor|king|queen|war|century|empire/iu,
};
/** Everything the script says, once, before choosing pictures. */
export function study(texts) {
  const all = texts.join(' \n '), names = new Set();
  for (const t of texts) for (const p of peopleIn(t)) for (const w of p.name.split(' ')) if (!SURNAMES.has(w.toLowerCase()) && !MIDDLE.has(w.toLowerCase())) names.add(w);
  const people = texts.map((t) => peopleIn(t, names)), topics = new Map(), said = new Set();
  texts.forEach((t, k) => { for (const { w, i, end } of words(t)) { said.add(bare(w)); if (people[k].some((p) => i < p.end && end > p.i)) continue; const s = senseOf(w, t, i), c = s === undefined ? conceptFor(w) : s; if (c) topics.set(c, (topics.get(c) ?? 0) + 1); } });
  return { all, names, people, topics, said, fields: new Set(Object.keys(FIELDS).filter((f) => FIELDS[f].test(all))) };
}
export const isPerson = (s, k, i, end) => s.people[k].some((p) => i < p.end && end > p.i);
/** The sentence around a place in a text. */
export function sentenceAt(text, i) { const a = Math.max(-1, ...['।', '?', '!', '\n'].map((c) => text.lastIndexOf(c, i - 1))) + 1, m = /[।?!\n]/.exec(text.slice(i)); return text.slice(a, m ? i + m.index : text.length); }

// --- what a page is about -----------------------------------------------------------
// Wikipedia says in a few words what each page is. The first line that fits decides.
const KINDS = [
  ['nothing', /\b(?:part of speech|parts of speech|grammar|given names?|surname|family name|name list|topics referred|disambiguation|wikimedia|concept|state of mind|possibility|ability to|quality of|study of|branch of|field of (?:study|science)|theory|belief|philosoph\w*|feeling|emotion|unit of|month|calendar|day of|relationship between|idea|principle|letter of|numeral|natural number|greeting|word|phrase|practice of|transfer of|communication|entities|set of|series of|act of|process of|legal\w*|agreement|condition of)\b/i],
  ['work', /\b(?:films?|movie|song|single|album|novel|book|band|musical group|duo|(?:tv|television|web|drama|anime|comic|book) series|sitcom|episode|video game|play by|poem|magazine|newspaper|opera|manga|anime|comics?|fictional|character|soundtrack|painting|sculpture|podcast|record label)\b/i],
  ['person', /\b(?:born|politician|actor|actress|singer|rapper|musician|composer|footballer|cricketer|player|athlete|boxer|wrestler|founder of|king of|queen of|emperor|monarch|president of|prime minister|poet|writer|author|novelist|scientist|physicist|chemist|mathematician|inventor|businessman|businesswoman|entrepreneur|saint|prophet|philosopher|deity|god|goddess|general|journalist|youtuber|model|director|producer|mountaineer|people)\b|\(\d{3,4}\s*[–-]|\b\d{4}\s*[–-]\s*\d{4}\b/i],
  ['land', /^(?:sovereign |island |landlocked )?(?:country|state|nation|continent|region)\b|\bcountry in\b|\bcapital\b|\bmetropolitan city\b/i],
  ['spot', /\b(?:village|municipality|town|city|district|commune|settlement|hamlet|neighbou?rhood|suburb|province|county|locality|census-designated|human settlement|ward|zone|railway station|barracks|township|parish)\b/i],
  ['landmark', /\b(?:mountains?|peak|river|lake|glacier|temple|stupa|monastery|mosque|church|monument|tower|bridge|airport|palace|national park|desert|island|ocean|sea|waterfall|fort|heritage site|stadium)\b/i],
  ['brand', /\b(?:company|brand|manufacturer|corporation|airline|mobile app|app|application|software|platform|online|website|social (?:media|network\w*)|bank|wallet|chatbot|smartphones?|mobile phones?|scooters?|motorcycles?|cars?|automobiles?|suv|satellite|retailer|e-commerce|operating system|programming language|university|college|school|hospital|non-profit|nonprofit|agency|organi[sz]ation|search engine|chain|service)\b/i],
  ['matter', /\b(?:chemical element|chemical compound|metal|mineral|metalloid|alloy)\b/i],
  ['thing', /\b(?:species|genus|family of|subfamily|breed|animals?|birds?|fish|insects?|reptiles?|mammals?|plants?|trees?|shrub|flowers?|fruits?|vegetables?|legumes?|grain|cereal|herb|spice|mushroom|nuts?|root|crop|foods?|dish|cuisine|drinks?|beverage|dessert|bread|soup|snack|sweet|confectionery|dairy|instruments?|devices?|tools?|machines?|equipment|appliance|furniture|garments?|clothing|footwear|headgear|jewell?ery|weapon|container|vehicles?|boat|ship|aircraft|toy|buildings?|structure|room|fabric|textile|organ|gland|bone|muscle|body part|disease|infection|festival|new year|holiday|celebration|dance|sport|martial art|ceremony|weather|natural phenomenon|household|kitchen|utensil|object|material|apparatus|currency|banknote|vessel|horn|drum)\b/i],
];
// Politicians, rulers, parties and flags are shown for Nepal only.
export const POWER = /\b(?:politicians?|political|statesman|stateswoman|statesperson|president|prime minister|chancellor|minister|premier|monarch|king|queen|emperor|empress|sultan|prince|princess|crown|dictator|head of (?:state|government)|heads? of the|governor|senator|congress(?:man|woman)|member of parliament|mayor|party leader|revolutionary|independence|first lady|ruler|activist and leader|(?<!religious |spiritual )leader|founding father|general secretary|chair(?:man|woman|person)? of the (?:chinese|communist|party|council)|communist party|nazi|military officer|junta|sovereign state|country in)\b/i;
export const COUNTRYLIKE = /\b(?:political party|government of|sovereign state|country in|head of state|flag|coat of arms|national emblem)\b/i;
/** A politician, ruler, party or flag of another country. Films and brands with such words in them are not meant. */
export const foreignPolitics = (title, about = '') => !/\bnepal/i.test(`${title} ${about}`) && (/^(?:national )?flag of\b/i.test(title) || /\b(?:political party|national flag|state flag|coat of arms|national emblem|head of state)\b/i.test(about) || (kindOf(about) === 'person' && POWER.test(about)));
export const kindOf = (about) => KINDS.find(([, re]) => re.test(about ?? ''))?.[0] ?? 'nothing';

const HERE = {
  spot: /गाउँ|गाविस|नगर|जिल्ला|शहर|सहर|पालिका|प्रदेश|अञ्चल|बजार|जन्म|घुम्न|यात्रा|पर्यट|बस्ने|पुग्न|राजधानी|village|town|city|district|visit|travel|tour|located|live in|born in/iu,
  matter: /धातु|तत्व|खनिज|खानी|रसायन|भिटामिन|पोषक|element|metal|mineral|mine\b|vitamin|nutrient/iu,
  brand: /कम्पनी|ब्रान्ड|ब्राण्ड|एप|एप्लिकेसन|सफ्टवेयर|वेबसाइट|डाउनलोड|लगइन|फोन|गाडी|बाइक|किन्|प्रोडक्ट|app\b|apps\b|application|software|website|download|install|company|brand|product|phone|bike|car\b/iu,
};
const WHO = [['politics', /politician|minister|president|mayor|leader/i], ['sport', /football|cricket|player|athlete|boxer|wrestler|mountaineer/i], ['screen', /actor|actress|film|director|producer|model/i], ['music', /singer|rapper|musician|composer/i], ['writing', /poet|writer|author|novelist|journalist/i], ['science', /scientist|physicist|chemist|mathematician|inventor/i], ['faith', /buddhis|saint|prophet|deity|god|hindu|christ|islam/i], ['business', /business|entrepreneur|founder|executive/i], ['history', /king|queen|emperor|monarch|general|ruler/i]];
const plain = (s) => String(s ?? '').toLowerCase().replace(/\s*\(.*\)$/, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/**
 * Is this page what the script is talking about, or does it only share the name?
 * @param page { title, about } @param said { word, sentence, study, shared } shared: several things have this name
 */
export function fits(page, { word = '', sentence = '', study: s = null, shared = false } = {}) {
  const kind = kindOf(page.about);
  if (kind === 'nothing') return false;
  const whole = s?.all ?? sentence;
  if (kind === 'work') return (/film|movie|series|sitcom|anime|episode/i.test(page.about) && FIELDS.screen.test(sentence)) || (/song|single|album|band|musical|opera/i.test(page.about) && FIELDS.music.test(sentence)) || (/novel|book|poem|magazine|newspaper|comic|manga/i.test(page.about) && FIELDS.writing.test(sentence)) || (/game/i.test(page.about) && /\bgames?\b|गेम/iu.test(sentence));
  if (kind === 'person') {
    // A first name or a surname alone could be anyone. The full name counts only when the script is about what they are known for.
    const full = plain(word || page.title).split(' ').length > 1, fields = WHO.filter(([, re]) => re.test(page.about)).map(([f]) => f);
    return fields.some((f) => FIELDS[f].test(full ? whole : sentence));
  }
  if (kind === 'spot') return HERE.spot.test(sentence);
  if (kind === 'matter') return HERE.matter.test(sentence);
  if (kind === 'brand') return !shared || HERE.brand.test(sentence);
  return true;
}

// --- does a photo show it? ----------------------------------------------------------
const stem = (w) => w.toLowerCase().replace(/(?:ing|ers?|ies|es|s|y)$/, '').slice(0, 6);
const PLACES = set('nepal kathmandu nepali nepalese pokhara terai himalaya himalayas himalayan tihar everest mount germany german japan korea india indian');
const LINKS = set('in of at on the a an and for with by from to near during');
/** How a word is used in a title or category: 'plain' (Dried ginger), 'name' (Carbon Barracks, John Nein), 'unsure', or null. */
export function usedAs(word, text) {
  const ts = [...text.matchAll(/[\p{L}\p{M}'’]+/gu)].map((m) => ({ w: m[0], i: m.index, end: m.index + m[0].length })), want = stem(word); let best = null;
  const capital = (t) => t && /^\p{Lu}/u.test(t.w) && !PLACES.has(t.w.toLowerCase()) && !LINKS.has(t.w.toLowerCase());
  const near = (a, b) => a && b && /^\s+$/.test(text.slice(a.end, b.i));
  ts.forEach((t, k) => {
    if (stem(t.w) !== want) return;
    const p = near(ts[k - 1], t) ? ts[k - 1] : null, n = near(t, ts[k + 1]) ? ts[k + 1] : null;
    const role = !capital(t) || PLACES.has(t.w.toLowerCase()) ? 'plain' : capital(p) || capital(n) || (k > 0 && !p && /[,]\s*$/.test(text.slice(0, t.i))) || /^\s*,\s*\p{Lu}/u.test(text.slice(t.end)) ? 'name' : k === 0 || (p && LINKS.has(p.w.toLowerCase())) ? 'plain' : 'name';
    if (best !== 'plain') best = role;
  });
  return best;
}
const ABOUT_SOMEONE = /\b(?:births|deaths|living people|surname|given name|interviews?|gamers?|esports|politicians|actors|actresses|singers|footballers|players|musicians|people by name)\b/i;
/** 0 when the photo only shares a name with what is asked for, otherwise how well its title and categories say it shows it. */
export function shows(query, { title, cats }) {
  const core = [...new Set(query.split(/[^\p{L}]+/u).filter((w) => w.length > 1 && !LINKS.has(w.toLowerCase())))], asked = core.filter((w) => !PLACES.has(w.toLowerCase())), list = asked.length ? asked : core;
  const people = /\b(?:person|people|man|woman|child\w*|student|worker|nurse|doctor|farmer|player|singer|family|baby|mother|father|police|teacher)\b/i.test(query);
  if (cats?.length && !people && cats.some((c) => ABOUT_SOMEONE.test(c))) return 0;
  let n = 0, there = 0, sorted = 0;
  for (const w of list) {
    let inTitle = usedAs(w, title); const inCats = (cats ?? []).map((c) => usedAs(w, c));
    if (inTitle) there++;
    if (inTitle && list.length > 1 && /^\p{Lu}/u.test(w)) inTitle = 'plain'; // asked for by its own name: Sydney Opera House
    if (inCats.includes('plain')) { if (inTitle) n += inTitle === 'plain' ? 1.5 : 0.6; else sorted++; } // its makers sorted it under this very thing
    else if (inTitle === 'plain') n += cats?.length && inCats.includes('name') ? 0 : 1;
  }
  // Two of the words together, or one with its place, can hardly be a name by accident: "City Traffic", "Nepal Telecom Office Kathmandu".
  if (there > 1) return Math.max(n, 1);
  // Sorted there, but its title is about something else: a bridge next to the police office. Only the very same subject counts.
  if (!n && sorted) return cats.some((c) => plain(c).replace(/s\b/g, '') === plain(query).replace(/s\b/g, '')) ? 0.75 : 0;
  return n || (there && core.length > list.length && core.some((w) => PLACES.has(w.toLowerCase()) && usedAs(w, title)) ? 0.5 : 0);
}
