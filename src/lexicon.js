import { WORDS } from './words.js';
import { PICTURE_WORDS } from './picture-words.js';
import { THINGS } from '../render/things-list.js';

// Words people say -> a photo search. Used when no AI picks the visuals.
// words | Nepali label | English label | weight (3 = concrete, 1 = vague) | photo search; alternative
// A word ending in * matches any ending.
const ROWS = `
जर्मनी जर्मन germany german|जर्मनी|Germany|3|Berlin Brandenburg Gate;Germany city street
आउसबिल्डुङ आउसबिल्डुंग ausbildung apprenticeship apprentice|आउसबिल्डुङ|Ausbildung|3|worker machine workshop;craftsman working workshop;welder working
नेपाल नेपाली nepal nepali|नेपाल|Nepal|3|Kathmandu Nepal;Nepal village mountains
काठमाडौं काठमाण्डौ kathmandu|काठमाडौं|Kathmandu|3|Kathmandu city;Boudhanath stupa
हिमाल हिमालय himalaya himalayas everest सगरमाथा|हिमाल|Himalayas|3|Himalaya Nepal mountain;Mount Everest
पहाड hill hills|पहाड|Hills|2|Nepal hills landscape
mountain mountains पर्वत|पर्वत|Mountains|3|Himalaya Nepal mountain;snow mountain
तराई terai|तराई|Terai|2|Nepal rice field farmer;Terai Nepal
बुद्ध लुम्बिनी buddha lumbini|बुद्ध|Buddha|3|Lumbini Nepal temple;Buddha Nepal
मन्दिर temple temples|मन्दिर|Temple|3|Nepal temple
संस्कृति परम्परा culture tradition traditions festival चाडपर्व दशैं तिहार|संस्कृति|Culture|2|Nepal festival dance;Tihar Nepal
जापान japan tokyo|जापान|Japan|3|Tokyo street Japan
कोरिया korea seoul|कोरिया|Korea|3|Seoul city Korea
अस्ट्रेलिया australia sydney|अस्ट्रेलिया|Australia|3|Sydney Opera House
अमेरिका america usa|अमेरिका|America|3|New York City skyline
क्यानडा canada toronto|क्यानडा|Canada|3|Toronto skyline Canada
बेलायत लन्डन london britain|बेलायत|Britain|3|London Tower Bridge
चीन china|चीन|China|3|Shanghai skyline
भारत india delhi|भारत|India|3|India Gate Delhi
कतार qatar doha|कतार|Qatar|3|Doha skyline
दुबई dubai|दुबई|Dubai|3|Dubai skyline
इजरायल इजरायलबीच israel jerusalem|इजरायल|Israel|3|Tel Aviv skyline;Jerusalem skyline;Israel flag
मलेसिया malaysia|मलेसिया|Malaysia|3|Kuala Lumpur skyline;Petronas Towers
साउदी saudi riyadh|साउदी|Saudi|3|Riyadh skyline
कुवेत kuwait|कुवेत|Kuwait|3|Kuwait City skyline
पोर्चुगल portugal lisbon|पोर्चुगल|Portugal|3|Lisbon street;Lisbon tram
पोल्याण्ड पोल्यान्ड poland warsaw|पोल्याण्ड|Poland|3|Warsaw old town
रोमानिया romania|रोमानिया|Romania|3|Bucharest street
क्रोएसिया croatia|क्रोएसिया|Croatia|3|Dubrovnik old town
युरोप europe|युरोप|Europe|3|European city street old town
विदेश abroad overseas|विदेश|Abroad|2|airport terminal passengers;airplane taking off
नर्सिङ नर्स nurse nurses nursing|नर्सिङ|Nursing|3|nurse stethoscope;nurse patient hospital;nurse
अस्पताल hospital hospitals|अस्पताल|Hospital|3|hospital building modern;hospital corridor
डाक्टर चिकित्सक doctor doctors|डाक्टर|Doctor|3|doctor examining patient;doctor stethoscope
औषधि medicine medicines|औषधि|Medicine|3|medicine tablets;pharmacy shelves
स्वास्थ्य हेल्थ health|स्वास्थ्य|Health|2|health clinic checkup;people jogging park
होटल होटेल hotel hotels hospitality|होटल|Hotel|3|hotel lobby reception;hotel receptionist
रेस्टुरेन्ट भान्छा कुक restaurant chef kitchen|भान्छा|Kitchen|3|chef cooking restaurant kitchen
आईटी आइटी सफ्टवेयर प्रोग्राम* it software programming programmer coding developer|आईटी|IT|3|laptop code screen;programming laptop;computer programming
कम्प्युटर ल्यापटप computer computers laptop laptops|कम्प्युटर|Computer|3|person using laptop;laptop computer desk
अटोमोबाइल मेकानिक automobile automotive mechanic mechanics|अटोमोबाइल|Automobile|3|car mechanic repairing;car repair garage
गाडी कार car cars vehicle vehicles|गाडी|Cars|3|cars city traffic
इलेक्ट्रिसियन बिजुली विद्युत electricity electrician electrical|बिजुली|Electricity|3|electrician working;power lines electricity
निर्माण construction builder|निर्माण|Construction|3|construction worker building site
इन्जिनियर* engineer engineers engineering|इन्जिनियर|Engineer|3|construction worker;engineer construction
कारखाना उद्योग factory factories industry|उद्योग|Industry|3|factory workers production line
तालिम प्रशिक्षण training trainee|तालिम|Training|3|worker workshop tools;worker industrial machine
सीप skill skills|सीप|Skills|2|carpenter working wood;carpenter workshop
पढाइ पढाई पढ्* अध्ययन study studying studies|पढाइ|Studying|2|student studying library;students reading books
विद्यार्थी student students|विद्यार्थी|Students|3|university students campus;students classroom
विद्यालय स्कुल school schools classroom|विद्यालय|School|3|school classroom students
विश्वविद्यालय कलेज university college|विश्वविद्यालय|University|3|university campus building
शिक्षक teacher teachers|शिक्षक|Teacher|3|teacher classroom teaching
परीक्षा exam exams test|परीक्षा|Exam|3|student writing;students exam
प्रमाणपत्र डिग्री certificate degree graduate graduation|प्रमाणपत्र|Certificate|3|graduation students;university graduation
भाषा language languages|भाषा|Language|3|language class students;dictionary book open
किताब पुस्तक book books|किताब|Books|3|stack of books library
कम्पनी कार्यालय अफिस company companies office|कम्पनी|Company|2|modern office building;office workers meeting
काम रोजगार* जागिर job jobs work working worker workers employment|काम|Work|1|people working office;factory workers
करियर career careers|करियर|Career|2|job interview office;business people meeting
अन्तर्वार्ता interview interviews|अन्तर्वार्ता|Interview|3|job interview
आवेदन निवेदन फारम application apply applying form forms|आवेदन|Application|3|signing contract pen;writing notebook pen;application form
पासपोर्ट राहदानी भिसा passport passports visa visas|पासपोर्ट|Passport|3|passport travel;passport stamps
विमान जहाज हवाईजहाज plane planes airplane flight flights|विमान|Flight|3|airplane sky landing;airplane window clouds
विमानस्थल एयरपोर्ट airport airports|विमानस्थल|Airport|3|airport terminal passengers
तलब कमाइ कमाउ* आम्दानी salary salaries wage wages income earn earning|तलब|Salary|3|euro banknotes;counting money hands
पैसा रुपैयाँ नगद money cash rupee rupees|पैसा|Money|3|Nepal rupee;Nepal banknote;counting money
युरो यूरो euro euros|युरो|Euro|3|euro banknotes coins
डलर dollar dollars|डलर|Dollar|3|dollar banknotes
बैंक bank banks banking|बैंक|Bank|3|bank building;ATM machine person
लगानी शेयर invest investment stock stocks|लगानी|Investment|3|stock market screen;coins growing
बचत saving savings|बचत|Savings|3|piggy bank coins
ऋण loan loans debt|ऋण|Loan|3|calculator;calculator desk
कर tax taxes|कर|Tax|3|calculator;calculator desk
महँगी मूल्य भाउ price prices inflation|मूल्य|Price|2|market vegetables price;supermarket shelves
बजार पसल market markets shop shops store|बजार|Market|3|market street vendors Nepal;shop shelves
व्यापार व्यवसाय business businesses startup|व्यवसाय|Business|2|small business shop owner;business meeting
किसान खेती कृषि farmer farmers farming agriculture|खेती|Farming|3|farmer field Nepal
खाना खाद्य food foods meal|खाना|Food|3|dal bhat Nepal food;fresh food plate
पानी water|पानी|Water|3|drinking water glass;river water
चिया कफी tea coffee|चिया|Tea|3|cup of tea;coffee cup
मोबाइल फोन phone phones smartphone smartphones mobile|फोन|Phone|3|smartphone hand;person using smartphone
इन्टरनेट internet online अनलाइन|इन्टरनेट|Internet|3|network cables server;fiber optic cable
वाइफाइ wifi router|वाइफाइ|Wi-Fi|3|wireless router
सर्भर क्लाउड server servers cloud datacenter|सर्भर|Servers|3|data center servers
रोबोट एआई ai robot robots|एआई|AI|3|humanoid robot;robot arm
ह्याक* ठगी hacker hackers hacking scam scams fraud|ठगी|Scam|3|person laptop dark;padlock keyboard
पासवर्ड सुरक्षा password passwords security|सुरक्षा|Security|2|padlock keyboard;door lock key
क्यामेरा फोटो camera cameras photo photos|क्यामेरा|Camera|3|photographer camera
भिडियो youtube युट्युब video videos|भिडियो|Video|3|video camera filming
ब्याट्री चार्ज battery batteries charging charger|ब्याट्री|Battery|3|smartphone charging cable;battery cells
सौर्य solar|सौर्य|Solar|3|solar panels roof
घर house houses home homes|घर|Home|2|house garden exterior;family house;Nepal village house
कोठा भाडा apartment rent room|कोठा|Room|3|apartment living room
परिवार family families|परिवार|Family|3|family parents children park
बच्चा बालबालिका child children kids|बालबालिका|Children|3|children playing school
आमा mother|आमा|Mother|3|mother child
साथी friend friends|साथी|Friends|2|friends laughing together
युवा youth young|युवा|Youth|2|young people group students
महिला women woman|महिला|Women|2|woman working Nepal
सपना भविष्य dream dreams future|भविष्य|Future|1|sunrise hiker mountain;sunrise clouds
सफलता success successful|सफलता|Success|2|hiker mountain summit;graduation caps
खुड्किलो सिँढी step steps stairs|पहिलो खुड्किलो|First step|2|person climbing stairs;stairs steps
अवसर opportunity opportunities|अवसर|Opportunity|1|sunrise mountains;sunrise clouds
मेसेज म्यासेज सन्देश message messages sms|मेसेज|Message|3|smartphone hand;person using smartphone
लिंक लिङ्क क्लिक link links click|लिंक|Link|3|smartphone hand;hand computer mouse;person using laptop
ओटिपी पिन otp pin kyc|OTP र PIN|OTP and PIN|3|typing keypad;keypad numbers
वेबसाइट website websites browser|वेबसाइट|Website|3|laptop computer desk;person using laptop
नक्कली सावधान सतर्क* fake beware warning|सावधान|Warning|3|padlock keyboard;danger sign
खाता account accounts|खाता|Account|2|ATM machine person;bank building
एप app apps|एप|App|2|person using smartphone;smartphone hand
डिजिटल digital|डिजिटल|Digital|2|person using laptop;smartphone hand
क्यासब्याक जित्* cashback prize win winner|उपहार|Prize|3|counting money hands;Nepal banknote
समय घडी time clock|समय|Time|1|clock face;wristwatch
यात्रा travel travelling trip tourism पर्यटन पर्यटक tourist tourists|यात्रा|Travel|3|trekking Nepal hikers;traveller backpack
सडक road roads traffic|सडक|Road|3|road traffic Kathmandu
रेल ट्रेन train trains railway|रेल|Train|3|modern train station
bus buses|बस|Bus|3|city bus
वर्षा rain|वर्षा|Rain|3|rain street umbrella;clouds sky
मौसम weather climate|मौसम|Weather|1|rain street umbrella;clouds sky
जाडो चिसो winter snow हिउँ|जाडो|Winter|3|snow winter village;winter snow
शिशु नवजात baby babies newborn infant infants|शिशु|Baby|3|newborn baby;baby sleeping blanket
कपडा लुगा clothes clothing|कपडा|Clothes|3|baby clothes;clothes shop
स्तनपान दूध breastfeeding milk|दूध|Feeding|3|glass of milk;mother baby
नुहाउ* स्नान bath bathing|नुहाउने|Bath|3|baby bath;bathtub
निद्रा सुत्* सुता* sleep sleeping|निद्रा|Sleep|3|person sleeping bed;bed bedroom
धुनु* धुने सरसफाइ wash washing hygiene|हात धुने|Clean hands|3|washing hands soap;hand washing
ज्वरो बिरामी सङ्क्रमण fever sick illness infection|बिरामी|Fever|3|thermometer fever;clinical thermometer
रूख जंगल tree trees forest|जंगल|Forest|3|forest trees path
खेल फुटबल sport sports football soccer|खेल|Sport|3|football match players
क्रिकेट cricket|क्रिकेट|Cricket|3|cricket match batsman
संगीत गीत music song songs|संगीत|Music|3|musician playing guitar
कानुन law legal court|कानुन|Law|3|courthouse building;gavel
सरकार government|सरकार|Government|2|Singha Durbar Kathmandu;parliament building
`;

// Spelling varies a lot in typed Nepali; compare a simplified form.
export const norm = (w) => w.toLowerCase().normalize('NFC').replace(/[ँं]/g, '').replace(/ी/g, 'ि').replace(/ू/g, 'ु').replace(/ई/g, 'इ').replace(/ऊ/g, 'उ').replace(/[शष]/g, 'स').replace(/व/g, 'ब').replace(/ङ/g, 'ग').replace(/ण/g, 'न').replace(/[\u200c\u200d]/g, '');
const ENDINGS = ['हरुको', 'हरुमा', 'हरुले', 'हरुलाई', 'हरु', 'बाटै', 'बाट', 'देखि', 'सम्मको', 'सम्म', 'सँगै', 'सँग', 'लाई', 'द्वारा', 'भित्र', 'को', 'का', 'की', 'मै', 'मा', 'ले', 'नै', 'कै', 'जस्ता', 'जस्तो', 'जस्तै', 'युक्त', 'सम्बन्धी', 'सम्बन्धि'].map(norm);
export function bare(word) {
  let w = norm(word);
  for (let n = 0; n < 3; n++) { const e = ENDINGS.find((x) => w.endsWith(x) && w.length - x.length >= 2); if (!e) break; w = w.slice(0, -e.length); }
  return w;
}
const exact = new Map(), prefix = [], drawn = new Map(), called = new Map();
const call = (scene, words) => called.set(scene, [...(called.get(scene) ?? []), ...words]);
const CONCEPTS = ROWS.trim().split('\n').map((row) => {
  const [words, ne, en, weight, query] = row.split('|');
  const c = { ne, en, weight: Number(weight), query };
  for (const w of words.split(' ')) if (w.endsWith('*')) prefix.push([norm(w.slice(0, -1)), c]); else { exact.set(norm(w), c); exact.set(bare(w), c); }
  return c;
});
// The picture dictionary adds to the words above and never replaces them, except milk, which is more than feeding a baby.
exact.delete('milk');
for (const row of WORDS.trim().split('\n')) {
  const [words, ne, en, weight, query, scene] = row.split('|'), c = { ne, en, weight: Number(weight), query, more: true };
  if (scene) { drawn.set(en, scene); call(scene, words.split(' ')); }
  for (const w of words.split(' ')) for (const k of new Set([norm(w), bare(w)])) if (!exact.has(k) && (k === norm(w) || k.length > 3)) exact.set(k, c);
  CONCEPTS.push(c);
}
// A thing with its own drawing is shown as itself: "heater" is a heater, not a fire.
for (const [scene, t] of Object.entries(THINGS)) {
  const old = t.said.map((w) => exact.get(norm(w))).find(Boolean), name = t.title.toLowerCase().split(' and ')[0], near = old && name.split(' ').every((w) => old.query.toLowerCase().includes(w));
  const c = { ne: t.said[0], en: t.title, weight: 3, query: near ? old.query : [name, old?.query].filter(Boolean).join(';'), more: true };
  drawn.set(t.title, scene); call(scene, t.said); for (const w of t.said) exact.set(norm(w), c); CONCEPTS.push(c);
}
// Things with a ready picture. A word that already means something keeps its meaning.
for (const row of PICTURE_WORDS.trim().split('\n')) {
  const [words, en, scene, query = en.toLowerCase()] = row.split('|'), all = words.split(' '), list = all.map((w) => w.replace('!', '')), c = { ne: list[0], en, weight: 3, query, more: true };
  if (!drawn.has(en)) drawn.set(en, scene);
  call(scene, list);
  for (const w of all) if (w.startsWith('!')) for (const k of [norm(w.slice(1)), bare(w.slice(1))]) exact.delete(k);
  const fresh = list.flatMap((w) => [norm(w), bare(w)]).filter((k, i, all) => all.indexOf(k) === i && !exact.has(k) && k.length > 1); for (const k of fresh) exact.set(k, c);
  if (fresh.length) CONCEPTS.push(c);
}
const MILK = CONCEPTS.find((c) => c.en === 'Milk'); for (const w of ['दूध', 'दुध']) exact.set(norm(w), MILK);
/** Drawings for the words of the picture dictionary: English label -> scene. */
export const DRAWN = drawn;
/** Every word that means a drawing: em.locked -> ताला tala padlock. */
export const CALLED = called;
/** Nepali words by their sound, so a different spelling (अधुवा, अदुवो) is still understood. */
export const nepaliWords = () => [...exact].filter(([w]) => /^[\u0900-\u097f]+$/.test(w));
export const conceptFor = (word) => /^it$/i.test(word) && word !== 'IT' ? null : exact.get(norm(word)) ?? exact.get(bare(word)) ?? prefix.find(([p]) => norm(word).startsWith(p))?.[1] ?? null;
export { CONCEPTS };
/** Nepali pictures of everyday things, tried first when a script is about life in Nepal. */
export const LOCAL = Object.fromEntries(`Nursing nurse|Hospital hospital|Doctor doctor|Medicine pharmacy|Health health camp|Hotel hotel|Kitchen cooking|Cars traffic|Electricity electricity|Construction construction worker|Engineer construction worker|Industry factory|Training training|Skills craftsman|Studying students|Students students|School school|University university|Teacher teacher|Exam students|Books library|Company office|Work worker|Career office|Interview office|Salary banknote|Money banknote|Prize banknote|Bank bank|Account bank|Price vegetable market|Market market|Business shop|Food food|Water water tap|Tea tea|Home house|Family family|Children children|Mother mother child|Friends friends|Youth youth|Women women|Travel trekking|Road road|Bus bus|Rain rain|Weather clouds|Forest forest|Sport football|Cricket cricket|Music music|Baby mother baby|Clothes clothes market|Winter snow|Culture festival|Success trekking summit|Opportunity sunrise|Future sunrise|Time clock tower`.split('|').map((x) => { const k = x.slice(0, x.indexOf(' ')); return [k, `${x.slice(k.length + 1)} Nepal`]; }));
const ABROAD = /^(Germany|Ausbildung|Japan|Korea|Australia|America|Canada|Britain|China|India|Qatar|Dubai|Israel|Malaysia|Saudi|Kuwait|Portugal|Poland|Romania|Croatia|Europe|Abroad)$/;
export const isAbroad = (concept) => ABROAD.test(concept.en);
/** The photo search for a concept, Nepali pictures first when local is set. */
export const queryFor = (concept, local) => (local && LOCAL[concept.en] ? `${LOCAL[concept.en]};${concept.query}` : concept.query);

/** In a script about a baby, "बच्चा" and "child" mean the baby. */
export const aboutBaby = (text) => /शिशु|नवजात|newborn|infant|\bbab(?:y|ies)\b/iu.test(text);
