// The name book: people, parties, flags, logos, places and culture of Nepal, and well-known names from elsewhere (no foreign politics or flags), with the names people use
// for them in Nepali and English and the exact free picture of each. It is read from brand/names.json, so a name in a
// script is recognised without internet and never confused with a namesake. `npm run names` makes the list new again.
import { at } from './config.js';
import { readJSON } from './util.js';
import { bare, conceptFor, norm } from './lexicon.js';
import { GIVEN, saysNothing, SURNAMES } from './context.js';

// How people really say it: short names, nicknames and party letters. name | words | only when the script is about this
const POLITICS = /चुनाव|निर्वाचन|मन्त्री|प्रधानमन्त्री|राष्ट्रपति|सांसद|संसद|सरकार|पार्टी|दल|नेता|अध्यक्ष|मेयर|राजनीति|एमाले|कांग्रेस|काँग्रेस|माओवादी|सभापति|गठबन्धन|election|minister|president|parliament|government|party|politic|mayor/iu;
const SHORT = `
K. P. Sharma Oli|ओली,केपी ओली,के.पी. ओली,केपी शर्मा ओली,oli,kp oli|politics
Pushpa Kamal Dahal|प्रचण्ड,पुष्पकमल दाहाल,पुष्पकमल दाहाल प्रचण्ड,prachanda
Sher Bahadur Deuba|देउवा,शेरबहादुर देउवा,deuba|politics
Rabi Lamichhane|रवि लामिछाने,रबि लामिछाने,rabi lamichhane,ravi lamichhane
Balen Shah|बालेन,बालेन शाह,बालेन साह,बालेन्द्र शाह,balen,balen shah,balendra shah
Gagan Thapa|गगन थापा,गगनकुमार थापा,gagan thapa
Sushila Karki|सुशीला कार्की,sushila karki
Araniko|अरनिको,araniko
Kul Man Ghising|कुलमान,कुलमान घिसिङ,kulman,kulman ghising
Harka Raj Rai|हर्क साम्पाङ,हर्क साम्पाङ राई,harka sampang
Communist Party of Nepal (Unified Marxist–Leninist)|एमाले,नेकपा एमाले,नेकपा (एमाले),uml,cpn uml,cpn-uml
Nepali Congress|कांग्रेस,काँग्रेस,नेपाली कांग्रेस,नेपाली काँग्रेस,nepali congress
Nepali Communist Party|नेपाली कम्युनिस्ट पार्टी
Communist Party of Nepal (Maoist Centre)|माओवादी,माओवादी केन्द्र,नेकपा माओवादी केन्द्र,maoist centre
Rastriya Swatantra Party|रास्वपा,राष्ट्रिय स्वतन्त्र पार्टी,rsp,rastriya swatantra party
Rastriya Prajatantra Party|राप्रपा,राष्ट्रिय प्रजातन्त्र पार्टी,rpp,rastriya prajatantra party
Lionel Messi|मेस्सी,मेसी,लियोनेल मेस्सी,messi
Cristiano Ronaldo|रोनाल्डो,क्रिस्टियानो रोनाल्डो,ronaldo
Neymar|नेमार,neymar
Kylian Mbappé|एमबाप्पे,एम्बाप्पे,mbappe
Virat Kohli|कोहली,विराट कोहली,kohli
Elon Musk|एलन मस्क,इलोन मस्क,मस्क,elon musk
Bill Gates|बिल गेट्स,bill gates
Mark Zuckerberg|जुकरबर्ग,मार्क जुकरबर्ग,zuckerberg
Shah Rukh Khan|शाहरुख खान,shah rukh khan,shahrukh khan
Albert Einstein|आइन्स्टाइन,अल्बर्ट आइन्स्टाइन,einstein
United Nations|संयुक्त राष्ट्रसंघ,संयुक्त राष्ट्र संघ,संयुक्त राष्ट्र सङ्घ,राष्ट्रसंघ,united nations
World Health Organization|डब्लुएचओ,विश्व स्वास्थ्य संगठन,विश्व स्वास्थ्य सङ्गठन,world health organization
FIFA|फिफा,fifa
Nepal|
Pashupatinath Temple|पशुपतिनाथ,पशुपतिनाथ मन्दिर,पशुपति मन्दिर,pashupatinath
Eiffel Tower|आइफल टावर,एफिल टावर,eiffel tower
Statue of Liberty|स्ट्याचु अफ लिबर्टी,statue of liberty
Taj Mahal|ताजमहल,ताज महल,taj mahal
Burj Khalifa|बुर्ज खलिफा,burj khalifa
Real Madrid CF|रियल मड्रिड,real madrid
FC Barcelona|एफसी बार्सिलोना,fc barcelona
Namaste|नमस्ते,नमस्कार,हात जोडेर नमस्ते,हात जोड्ने
Pranāma|ढोग,ढोग्ने,ढोग्न,ढोग्छन्,ढोग्नु,खुट्टा ढोग्ने,प्रणाम
Handshake|हात मिलाउने,हात मिलाउनु
Bindi|टिकुली
Mangalasutra|मंगलसूत्र,मङ्गलसूत्र
Choerospondias|लप्सी
Sanai|सनई,सहनाई
Maghe Sankranti|माघी,माघे संक्रान्ति,माघे सङ्क्रान्ति
Vesak|बुद्ध जयन्ती,बुद्ध पूर्णिमा
Prayer flag|लुङ्दार,लुङदार
Turban|पगडी,फेटा
Hijab|हिजाब
Hindu wedding|हिन्दू विवाह,नेपाली विवाह
Butter tea|भोटे चिया,सोल्जा
Dal bhat|दालभात,दाल भात
Lakhey|लाखे,लाखे नाच
Kumari (goddess)|जीवित देवी,जीवित देवी कुमारी
Samay Baji|समयबजी,समय बजी
Dhunge dhara|ढुङ्गेधारा,ढुंगेधारा
Dandi biyo|डन्डीबियो,डण्डीबियो,डण्डी बियो
Sherpa|शेर्पा|people
Sherpa|शेर्पा समुदाय,शेर्पा जाति
Newar people|नेवार|people
Newar people|नेवार समुदाय,नेवारी समुदाय
Magars|मगर|people
Rai people|राई|people
Limbu people|लिम्बू,लिम्बु|people
Tamang people|तामाङ|people
`.trim().split('\n').map((r) => { const [name, words, about] = r.split('|'); return { name, words: words.split(',').filter(Boolean), about }; });

// A namesake is no picture of someone: "my friend Sunil Thapa" is not the actor. Lesser known people need a word about what they do.
const OURS = /(?:मेरो|मेरी|हाम्रो|हाम्री|साथी|मित्र|दाइ|दाजु|भाइ|दिदी|बहिनी|छिमेकी|बुवा|आमा|काका|मामा|\bmy|\bour|friend|brother|sister|neighbou?r|uncle|aunt)[\s,]+(?:\S+\s+)?$/iu;
const ROLE = new RegExp(`${POLITICS.source}|गायक|गायिका|गीत|संगीत|सङ्गीत|कलाकार|नायक|नायिका|अभिनेता|अभिनेत्री|चलचित्र|फिल्म|सिनेमा|खेलाडी|क्रिकेट|फुटबल|कप्तान|कवि|लेखक|साहित्य|पत्रकार|राजा|रानी|महाराज|वैज्ञानिक|आरोही|उद्योगी|अभियन्ता|singer|song|actor|actress|film|movie|player|cricket|football|captain|poet|writer|king|queen|scientist|climber|founder`, 'iu');
const PEOPLE = /समुदाय|जाति|जनजाति|संस्कृति|भेषभूषा|community|people|culture/iu;

const key = (w) => norm(w).replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const tokens = (text) => [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map((m) => ({ w: m[0], i: m.index, end: m.index + m[0].length }));
const split = (name) => tokens(name).map((t) => key(t.w)).filter(Boolean);

let book;
/** Every entry, and an index from the first word of a name to all names that start with it. */
export function namebook() {
  if (book) return book;
  const { list = [] } = readJSON(at('brand/names.json'), {}), byName = new Map(), first = new Map();
  for (const n of ['en', 'page']) for (const e of list) if (e[n] && !byName.has(e[n].toLowerCase())) byName.set(e[n].toLowerCase(), e);
  const add = (words, e, about, sure = false) => {
    if (!words.length) return;
    const l = first.get(words[0]) ?? [], same = l.find((x) => x.words.join(' ') === words.join(' ')); first.set(words[0], l);
    if (!same) { l.push({ words, e, about, sure }); return; }
    // Two things with one name: the clearly better known one, one of Nepal before one from abroad, or neither.
    if (same.sure || same.e === e) return;
    if (Boolean(same.e.np) !== Boolean(e.np) ? e.np : e.n > same.e.n * 2) Object.assign(same, { e, about, off: false }); else if (Boolean(same.e.np) === Boolean(e.np) && same.e.n <= e.n * 2) same.off = true;
  };
  for (const s of SHORT) { const e = byName.get(s.name.toLowerCase()); if (e) for (const w of s.words) { const words = split(w); add(words, e, words.length === 1 ? s.about : null, true); } }
  for (const e of list) for (const n of [e.en, ...(e.ne ?? []), ...(e.also ?? [])]) {
    if (/^(?:national )?flag of /i.test(e.en)) break; // a flag is found through its country
    if (n !== e.en && /^(?:(?:deputy |vice )?(?:prime minister|president|minister|chief minister|governor|mayor|king|queen)) of /i.test(e.en)) break; // an office, not a name
    const words = split(n);
    // The name of a people is often a surname too, so it counts only when the script speaks of a people.
    if (/ people$/.test(e.en) && words.length === 1 && [...words[0]].length > 2) { add(words, e, 'people'); continue; }
    if (/^[a-z]/.test(e.en) && !e.np) continue; // "day", "light", "tradition": a word, not a name
    // One word alone is a name only when it is no ordinary word and no first name or surname.
    if (words.length === 1 && (e.kind === 'person' || [...words[0]].length < 3 || (e.kind !== 'country' && ordinary(n)) || (/^[a-z]/i.test(n) && !e.np && e.kind !== 'country'))) continue;
    add(words, e);
  }
  for (const l of first.values()) l.sort((a, b) => b.words.length - a.words.length);
  return (book = { list, byName, first });
}
const ordinary = (w) => saysNothing(w) || Boolean(conceptFor(w)) || SURNAMES.has(w.toLowerCase()) || GIVEN.has(w.toLowerCase());

const FLAG = /^(?:राष्ट्रिय\s+)?(?:झण्डा|झन्डा|ध्वजा|flag)/iu, MARK = /^(?:को\s+)?(?:लोगो|लोगाे|चुनाव चिन्ह|चुनाव चिह्न|निर्वाचन चिन्ह|निर्वाचन चिह्न|logo|symbol)/iu;
const JOINS = /^\s*(?:,|र|तथा|एवं|and|&)\s*$/u;
/** Someone named in full once is meant when only the surname follows, unless two people share it. */
function surnames(whole) {
  const by = new Map();
  for (const x of find(whole, whole, new Map())) if (x.e.kind === 'person') { const w = key(tokens(x.label).at(-1)?.w ?? ''), l = by.get(w) ?? new Set(); if (split(x.label).length > 1) by.set(w, l.add(x.e)); }
  return new Map([...by].filter(([, l]) => l.size === 1).map(([w, [e]]) => [w, e]));
}
let lately = ['', new Map()];
/** The names of the book in a text: { name, i, end, label, view }. `view` is flag or logo when the words ask for it. */
export function namesIn(text, whole = text) {
  if (lately[0] !== whole) lately = [whole, surnames(whole)];
  const out = find(text, whole, lately[1]);
  // "एमाले, राप्रपा र कांग्रेसको झण्डा": the flag belongs to every name in the list before it.
  for (let n = out.length - 1; n >= 0; n--) {
    const x = out[n], next = out[n + 1], gap = /^\s*/.exec(text.slice(x.end))[0].length, after = text.slice(x.end + gap), asks = FLAG.exec(after) ?? MARK.exec(after);
    const wants = FLAG.test(after) ? 'flag' : MARK.test(after) ? 'logo' : next?.view && JOINS.test(text.slice(x.end, next.i)) ? next.view : /\bflags? of (?:the )?$/i.test(text.slice(0, x.i)) ? 'flag' : null;
    if (wants) x.view = [wants, wants === 'flag' ? 'logo' : 'flag'].find((v) => x.e[v]);
    if (x.view && asks) x.end += gap + asks[0].length; // the word "flag" is part of the name now
  }
  // A country the app already has good photos of shows its flag only when the flag is meant.
  return out.filter((x) => x.view || x.e.kind !== 'country' || !ordinary(tokens(x.label).at(-1).w)).map(({ e, ...x }) => ({ ...x, kind: e.kind, name: x.view ? `${x.view === 'flag' ? 'Flag' : 'Logo'} of ${e.en}` : e.en }));
}
function find(text, whole, known) {
  const { first } = namebook(), ts = tokens(text), out = [];
  for (let k = 0; k < ts.length; k++) {
    const heads = [key(ts[k].w), bare(ts[k].w)], hit = heads.flatMap((h) => first.get(h) ?? []).filter(({ words, about, off, e, sure }) => {
      if (off || (e.kind === 'person' && (OURS.test(text.slice(0, ts[k].i)) || (!sure && e.n < 15 && !ROLE.test(whole))))) return false;
      if ((about === 'politics' && !POLITICS.test(whole)) || (about === 'people' && !PEOPLE.test(text))) return false;
      return words.every((w, n) => { const t = ts[k + n]; if (!t) return false; if (n && !/^[\s.’'()-]+$/.test(text.slice(ts[k + n - 1].end, t.i))) return false; const said = key(t.w); return said === w || (n === words.length - 1 && /[\u0900-\u097f]/.test(t.w) && bare(t.w) === bare(w)); });
    }).sort((a, b) => b.words.length - a.words.length || b.e.n - a.e.n)[0];
    if (!hit) { const exact = known.get(key(ts[k].w)), e = exact ?? known.get(key(tidy(ts[k].w))); if (e) out.push({ e, i: ts[k].i, end: ts[k].end, label: exact ? ts[k].w : tidy(ts[k].w) }); continue; }
    // Letters such as USA or RSP must be written as a name, not as a word inside English text.
    const last = ts[k + hit.words.length - 1], full = text.slice(ts[k].i, last.end), label = key(last.w) === hit.words.at(-1) ? full : tidy(full);
    if (/^[a-z]/.test(label) && hit.words.length === 1) continue;
    out.push({ e: hit.e, i: ts[k].i, end: last.end, label }); k += hit.words.length - 1;
  }
  return out;
}
const tidy = (label) => { const ws = label.split(' '), w = ws.at(-1); ws[ws.length - 1] = w.replace(/(?:हरूको|हरूले|हरूलाई|हरू|बाट|देखि|सम्म|सँग|लाई|द्वारा|को|का|की|मा|ले)$/u, (m, i) => (i >= 2 ? '' : m)); return ws.join(' '); };

/** The entry behind a name, also behind "Flag of Nepal" and "Logo of FIFA". */
export function bookOf(name) {
  const { byName } = namebook(), m = /^(flag|logo) of (.+)$/i.exec(name), e = m && byName.get(m[2].toLowerCase()), view = m?.[1].toLowerCase();
  if (e?.[view]) return { e, view };
  const direct = byName.get(String(name).toLowerCase());
  return direct ? { e: direct, view: null } : null;
}
