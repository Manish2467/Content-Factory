// Reads a story the way a play is written: places, who speaks, how, and what they do meanwhile.
import { PLACES, placeOf } from '../render/stage-places.js';

export const STORY_MAX_LINES = 60, MOST = 4;
const nfc = (t) => String(t).normalize('NFC'), low = (t) => nfc(t).toLowerCase().trim();
// A Devanagari word ends where no letter or vowel sign follows.
const re = (s) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${s})`, 'iu');

// What brackets can say. The first that fits wins.
const FEEL = [
  ['laughing', 'laugh|giggl|हाँस|हास्'], ['crying', 'cry|weep|tears|sob|रुँद|रुद|रोए|रोई|रुन|आँसु'], ['sick', 'sick|ill\\b|fever|weak|pain|hurt|बिरामी|ज्वर|दुख|दुखे'], ['sleepy', 'sleepy|tired|yawn|निद्रा|थकि|थाक'], ['sleeping', 'sleeping|asleep|सुति|निदा'],
  ['scared', 'scared|afraid|fear|terrif|डरा|डर'], ['worried', 'worr|nervous|anxious|concern|चिन्ति|चिन्ता|आत्ति'], ['angry', 'angr|mad\\b|furious|annoy|shout|रिस'], ['surprised', 'surpris|shock|amaz|छक्क|चकित|अचम्म'],
  ['sad', 'sad|upset|unhappy|दुःखी|दुखी|उदास|निराश'], ['proud', 'proud|गर्व'], ['thinking', 'think|wonder|confus|सोच'], ['happy', 'happy|glad|smil|cheerful|excited|joy|खुसी|खुशी|मुस्क|रमा'], ['neutral', 'neutral|normal|calm|सामान्य|शान्त'],
].map(([k, s]) => [k, re(s)]);
const ACT = [
  ['wave', 'wav(?:e|es|ing)|hello|bye|हात हल्ला'], ['point', 'point|देखाउँ?दै|औंल|औँल'], ['namaste', 'namaste|pray|greet|bow|नमस्ते|नमस्कार|प्रार्थना'], ['clap', 'clap|ताली'], ['cheer', 'cheer(?:s|ing)?\\b|celebrat|hands up|जितेको'],
  ['jump', 'jump|hop\\b|उफ्र'], ['dance', 'danc|नाच'], ['cough', 'cough|खोक'], ['sneeze', 'sneez|हाच्छिउ|हाछ्युँ'], ['headache', 'headache|head hurts|holds? (?:his|her|the|their) head|टाउको'], ['stomach', 'stomach|belly|tummy|पेट'], ['heart', 'heart|love|chest|छाती|माया'],
  ['cry', 'cry|weep|sob|रुँद|रुद|रोए|रोई'], ['scold', 'scold|wag|warn|गाली'], ['hips', 'hips|कम्मर'], ['shrug', "shrug|don't know|थाहा छैन"], ['shiver', 'shiver|cold\\b|freez|काम्द|जाडो'], ['startle', 'startl|jumps back|झस्क'], ['phone', 'phone|mobile|फोन|मोबाइल'],
  ['eat', 'eat|खाँद|खाद'], ['drink', 'drink|sip|पिउँद|पिउद'], ['give', 'giv(?:e|es|ing)|offer|hand(?:s|ing) (?:over|him|her)|दिँद|दिद'], ['show', 'show|present|देखाउ'], ['hug', 'hug|अँगाल|अंगाल'], ['nod', 'nod|yes\\b|टाउको हल्ला|हुन्छ भन्द'], ['no', 'shak(?:e|es|ing) (?:his|her|the|their) head|no\\b'],
  ['think', 'think|wonder|सोच'], ['look', 'look|search|हेर्द|खोज्द'], ['run', 'run|दौड|दगुर'], ['walk', 'walk|हिँड|हिड'], ['sleep', 'sleep(?!y)|lying|lies down|asleep|सुत|निदा'], ['sit', 'sit|seat|बस(?:ेर|ेको|ी|्द)'], ['idle', 'stand|still|उभि'], ['talk', 'talk|speak|बोल'],
].map(([k, s]) => [k, re(s)]);
const COMES = re("enter|com(?:es|ing) in|arriv|walks? in|walking in|runs? in|आउँद|आउद|आइपुग|भित्र"), GOES = re('leav|exits?|goes away|walks? (?:out|away)|जाँद|जाद|निस्क'), CLOSE = re('close.?up|closeup|नजिकबाट');
const COLOURS = { red: ['#d3382f', 'red|रातो'], maroon: ['#7d2432', 'maroon'], orange: ['#ea7a26', 'orange|सुन्तला'], yellow: ['#f0bf2c', 'yellow|पहेँलो|पहेंलो|पहेलो'], green: ['#2f9150', 'green|हरियो'], blue: ['#2f66c4', '(?:dark )?blue|नीलो|निलो'], sky: ['#6db7e8', 'sky|light blue|आकाशे'], purple: ['#7a45ad', 'purple|violet|बैजनी|प्याजी'], pink: ['#ea6fa5', 'pink|गुलाबी'], brown: ['#7a4c2c', 'brown|खैरो'], black: ['#26262b', 'black|कालो'], white: ['#f3f1ea', 'white|सेतो'], grey: ['#878d98', 'gr[ae]y|खरानी'] };
const COLOUR = Object.entries(COLOURS).map(([k, [h, s]]) => [k, h, s]), order = [...COLOUR].sort((a, b) => (a[0] === 'sky' ? -1 : b[0] === 'sky' ? 1 : 0));
const LOW = 'pants?|trousers?|jeans|skirt|shorts|bottoms?|lower|salwar|suruwal|leggings|सुरुवाल|पाइन्ट|प्यान्ट|स्कर्ट|जिन्स', UP = 'shirt|t-?shirt|top|kurta|jacket|coat|sweater|dress|sari|saree|blouse|cholo|daura|clothes|कमिज|सर्ट|कुर्ता|ज्याकेट|स्वेटर|साडी|सारी|चोलो|दौरा|लुगा|टिसर्ट';

/** What a bracket says: how they feel, what they do, and the colour of the clothes. looks: names of extra pictures. */
export function direct(text, looks = []) {
  const d = {}, left = [];
  for (const bit of nfc(text).split(/[,;،]| and (?=\w)| र /).map((x) => x.trim()).filter(Boolean)) {
    let hit = false;
    const look = looks.find((l) => low(l.tag) === low(bit)); if (look) { d.look = look.id; hit = true; }
    const c = order.find(([, , s]) => re(s).test(bit)), low1 = re(LOW).test(bit), up = re(UP).test(bit);
    if (c && (low1 || up || /^\S+(?:\s+\S+)?$/.test(bit))) { d.wear = { ...d.wear, [low1 && !up ? 'bottom' : 'top']: c[1] }; hit = true; }
    if (!c && (/^(?:own|normal|same) (?:clothes|colou?rs?)$/i.test(bit))) { d.bare = true; hit = true; }
    if (CLOSE.test(bit)) { d.close = true; hit = true; }
    if (COMES.test(bit)) { d.comes = true; hit = true; } else if (GOES.test(bit)) { d.goes = true; hit = true; }
    const f = FEEL.find(([, r]) => r.test(bit)), a = ACT.find(([k, r]) => r.test(bit) && !(d.comes && ['walk', 'run'].includes(k)));
    if (f) { d.feel ??= f[0]; hit = true; } if (a) { if (a[0] === 'sit') d.seat = true; if (!d.act || d.act === 'sit') d.act = a[0]; hit = true; }
    if (!hit) left.push(bit);
  }
  if (d.act === 'cough' || d.act === 'sneeze') d.feel ??= 'sick'; if (d.act === 'cry') d.feel ??= 'crying'; if (d.act === 'sleep') d.feel = 'sleeping'; if (d.feel === 'sleeping') d.act ??= 'sleep'; if (d.feel === 'crying') d.act ??= 'cry';
  if (['headache', 'stomach'].includes(d.act)) d.feel ??= 'sick'; if (['cheer', 'dance', 'jump'].includes(d.act)) d.feel ??= 'laughing'; if (d.act === 'scold') d.feel ??= 'angry';
  return { ...d, ...(left.length && { left }) };
}

// What the spoken words themselves suggest, when no bracket says it.
const SAYS = [
  [{ act: 'namaste', feel: 'happy' }, 'नमस्ते|नमस्कार|namaste'], [{ act: 'wave', feel: 'happy' }, 'hello|hi\\b|bye|बाई|हेलो|फेरि भेटौँ|फेरि भेटौं'], [{ act: 'cough', feel: 'sick' }, 'खोकी लाग्|खोकी लागे|i have a cough'], [{ act: 'headache', feel: 'sick' }, 'टाउको दुख|headache'], [{ act: 'stomach', feel: 'sick' }, 'पेट दुख|stomach'],
  [{ act: 'shiver', feel: 'worried' }, 'जाडो भयो|जाडो लाग|so cold'], [{ feel: 'sick' }, 'ज्वरो|बिरामी|दुख्यो|fever|i am sick'], [{ act: 'cry', feel: 'crying' }, 'रुन मन|बित्नुभयो|मर्‍यो'], [{ act: 'startle', feel: 'surprised' }, 'अरे|ओहो|हँ|के रे|what\\?!|oh no|wow'], [{ feel: 'scared' }, 'डर लाग|बचाऊ|बचाउ|भूत|help me'],
  [{ act: 'scold', feel: 'angry' }, 'चुप|किन गरेको|कति पटक|shut up|how dare'], [{ act: 'cheer', feel: 'laughing' }, 'हुर्रे|जित्|बधाई|हाहा|hurray|we won|haha|yay'], [{ act: 'heart', feel: 'happy' }, 'माया|धन्यवाद|thank|love you'], [{ act: 'point' }, 'हेर्नुहोस्|हेर त|ऊ त्यहाँ|look at|over there'], [{ act: 'shrug', feel: 'thinking' }, "थाहा छैन|don't know"], [{ act: 'think', feel: 'thinking' }, 'सोच्|let me think|hmm'],
  [{ act: 'no' }, 'हुँदैन|हुन्न|होइन|नगर|no,|never'], [{ act: 'nod', feel: 'happy' }, 'हुन्छ|ठिक छ|ठीक छ|हस्|yes|okay|sure'], [{ feel: 'worried' }, 'चिन्ता|के भयो|अब के गर्ने|what happened|worried'], [{ feel: 'happy' }, 'खुसी|खुशी|राम्रो|रमाइलो|मिठो|happy|great|nice'],
].map(([d, s]) => [d, re(s)]);
export function guess(text) {
  let d = SAYS.find(([, r]) => r.test(nfc(text)))?.[0] ?? {}; const asks = /\?\s*$/.test(text);
  if (asks && ['sick', 'crying'].includes(d.feel)) d = { act: 'show', feel: 'worried' }; // asking about an illness is not having it
  return { ...d, ...(!d.act && asks && { act: 'show', ...(!d.feel && { feel: 'neutral' }) }) };
}

const PLACE = /^\s*[[(]?\s*(?:place|scene|location|स्थान|ठाउँ|ठाउं|दृश्य)\s*[0-9०-९]*\s*[:：-]\s*(.+?)\s*[\])]?\s*$/iu, ALONE = /^\s*\[([^\]]+)\]\s*$/;
const TELLER = /^(?:narrator|narration|voice.?over|कथावाचक|वाचक|सूत्रधार)$/iu;
const LINE = /^\s*(?:[-*•]\s*)?\*{0,2}([^:：()[\]\n*]{1,40}?)\*{0,2}\s*(?:[([]([^)\]]*)[)\]])?\s*[:：]\*{0,2}\s*(.*)$/u, DOES = /^\s*([^:：()[\]\n]{1,40}?)\s*[([]([^)\]]*)[)\]]\s*$/u;
const STANDS = new Set(['idle', 'walk', 'run', 'jump', 'dance', 'sleep']); // someone who does this is not on a chair any more
const HOLDS = new Set(['sit', 'sleep', 'phone', 'hips', 'idle', 'shiver']); // these go on until something else is written

/** @returns {{lines, notes}} one entry per spoken line, with everyone who is on stage while it is said */
export function readStory(text, characters, places = []) {
  const rows = nfc(text ?? '').replace(/\r\n?/g, '\n').split('\n'), notes = [], blocks = [];
  if (!characters.length) throw new Error('Add at least one character first');
  const sorted = [...characters].sort((a, b) => b.name.length - a.name.length), who = (name) => sorted.find((c) => low(c.name) === low(name));
  const mentioned = (t) => sorted.filter((c) => re(nfc(c.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t));
  const stage = (t) => { const own = places.find((p) => low(p.name) === low(t)); return own ? { place: 'home', back: own.id, title: own.name } : { place: placeOf(t) ?? 'home', title: t, found: Boolean(placeOf(t)) }; };
  const block = (p) => { blocks.push({ ...p, items: [] }); return blocks.at(-1); };
  let now = null;
  rows.forEach((row, n) => {
    if (!/[\p{L}\p{N}]/u.test(row)) return;
    const at = PLACE.exec(row), alone = ALONE.exec(row);
    if (at || (alone && (stage(alone[1]).found || stage(alone[1]).back))) { const p = stage((at ?? alone)[1]); if (!p.back && !p.found) notes.push(`Line ${n + 1}: "${p.title}" is not a place this app has, so Home is used. Add your own picture for it, or choose: ${Object.values(PLACES).map((x) => x.title).join(', ')}.`); now = block(p); return; }
    now ??= block({ place: 'home', title: 'Home' });
    const m = LINE.exec(row), does = !m && DOES.exec(row), name = (m ?? does)?.[1]?.trim(), c = name && who(name);
    if (alone && !c) { notes.push(`Line ${n + 1}: [${alone[1]}] was not understood, so it was left out`); return; }
    if (does && c) { now.items.push({ c, cue: direct(does[2], c.looks), row: n + 1 }); return; }
    const teller = name && TELLER.test(name);
    // "Name:" of someone who was never added must not be read aloud as if it were narration.
    if (m && !c && !teller && name.split(/\s+/).length <= 3 && !/[।.?!,]/.test(name)) throw new Error(`Line ${n + 1}: there is no character called "${name}". Add this character first, or change the name to one of: ${characters.map((x) => x.name).join(', ')}.`);
    let say = (m && (c || teller) ? m[3] : row).trim(); const inner = [];
    say = say.replace(/[([]([^)\]]{1,80})[)\]]/g, (all, x) => { if (Object.keys(direct(x, c?.looks)).some((k) => k !== 'left')) { inner.push(x); return ' '; } return all.startsWith('[') ? ' ' : all; }).replace(/\*\*|__|`/g, '').replace(/^["“”]+|["“”]+$/gu, '').replace(/\s+/g, ' ').replace(/\s+([,!?।])/g, '$1').trim();
    const cue = direct([m && (c || teller) ? m[2] ?? '' : '', ...inner].filter(Boolean).join(', '), c?.looks);
    if (cue.left && c) notes.push(`Line ${n + 1}: "${cue.left.join(', ')}" was not understood, so it was left out`);
    if (!/[\p{L}\p{N}]/u.test(say)) { if (c) now.items.push({ c, cue, row: n + 1 }); return; }
    if (say.length > 400) throw new Error(`Line ${n + 1} is very long. Divide it into two or more lines.`);
    now.items.push({ c: c ?? null, cue, say, row: n + 1 });
  });
  const spoken = blocks.reduce((n, b) => n + b.items.filter((x) => x.say).length, 0);
  if (!spoken) throw new Error('Write what the characters say, like this: Sita (happy): नमस्ते!');
  if (spoken > STORY_MAX_LINES) throw new Error(`The story has ${spoken} spoken lines. Keep it under ${STORY_MAX_LINES}, or make two videos.`);

  const lines = [], wears = new Map(), looks = new Map();
  for (const [bi, b] of blocks.entries()) {
    if (!b.items.some((x) => x.say)) continue;
    const cast = []; for (const x of b.items) for (const c of x.c ? [x.c] : mentioned(x.say)) if (!cast.includes(c)) cast.push(c);
    if (!cast.length) cast.push(...(lines.at(-1)?.actors.map((a) => characters.find((c) => c.id === a.who)).filter(Boolean) ?? []).slice(0, MOST));
    if (cast.length > MOST) throw new Error(`${cast.length} characters are together in ${b.title}: ${cast.map((c) => c.name).join(', ')}. Up to ${MOST} fit in the picture. Write a new [Place: …] line where some of them leave.`);
    const first = new Map(); for (const x of b.items) if (x.c && !first.has(x.c)) first.set(x.c, x); // someone who comes in later is not there before
    const here = new Set(cast.filter((c) => !first.get(c)?.cue.comes)), moods = new Map(), keeps = new Map(), last = new Map(), seated = new Set(); let waiting = new Map();
    for (const x of b.items) {
      if (x.c) {
        const q = x.cue;
        if (q.bare) { wears.delete(x.c); looks.delete(x.c); } if (q.wear) wears.set(x.c, { ...wears.get(x.c), ...q.wear });
        if (q.look) { const shows = direct(x.c.looks.find((l) => l.id === q.look).tag); if (!shows.feel && !shows.act) looks.set(x.c, q.look); } // a sad picture is only for when they are sad
        if (q.feel) moods.set(x.c, q.feel); if (STANDS.has(q.act) || q.goes) seated.delete(x.c); else if (q.seat) seated.add(x.c); if (q.act) { if (HOLDS.has(q.act)) keeps.set(x.c, q.act); else keeps.delete(x.c); }
        if (q.comes) here.add(x.c);
      }
      if (!x.say) { waiting.set(x.c, { ...waiting.get(x.c), ...x.cue }); continue; }
      const told = !x.c && guess(x.say), doing = !x.c ? mentioned(x.say) : [], idea = x.c ? guess(x.say) : {};
      const speaker = x.c && (x.cue.feel ?? moods.get(x.c) ?? idea.feel ?? 'neutral');
      const actors = cast.filter((c) => here.has(c)).map((c) => {
        const w = waiting.get(c) ?? {}, say = c === x.c, q = say ? { ...w, ...x.cue } : w, told1 = doing.includes(c) ? { ...told, ...direct(x.say) } : {};
        let act = q.act ?? told1.act ?? (say ? keeps.get(c) ?? idea.act ?? 'talk' : keeps.get(c) ?? 'idle'), feel = say ? speaker : q.feel ?? told1.feel ?? moods.get(c);
        if (q.goes && HOLDS.has(act)) { act = say ? 'talk' : 'idle'; keeps.delete(c); if (feel === 'sleeping') feel = 'neutral'; }
        if (act === 'sleep' && say) { act = 'talk'; keeps.delete(c); if (feel === 'sleeping') feel = 'sleepy'; } // nobody talks in their sleep
        const seat = (seated.has(c) || told1.seat) && !STANDS.has(q.act ?? told1.act) && !q.goes; if (seat && (act === 'idle' || (act === 'talk' && c.looks.slice(1).some((l) => direct(l.tag).act === 'sit')))) act = 'sit'; if (!seat && act === 'sit') act = say ? 'talk' : 'idle';
        feel ??= ({ laughing: 'happy', happy: 'happy', crying: 'worried', sick: 'worried', scared: 'worried', angry: 'worried', surprised: 'surprised' })[speaker] ?? 'neutral';
        const extra = c.looks.slice(1), pic = extra.find((l) => l.id === looks.get(c)) ?? extra.find((l) => direct(l.tag).act === act && ACT.some(([k]) => k === act)) ?? extra.find((l) => direct(l.tag).feel === feel && !direct(l.tag).act), pose = pic && direct(pic.tag).act === act;
        const before = last.get(c), a = { who: c.id, spot: cast.indexOf(c), act, feel, ...(say && { say: true }), ...(seat && (act !== 'sit' || before?.seat || before?.act === 'sit') && { seat: true }), ...(wears.has(c) && { wear: wears.get(c) }), ...(pic && { look: pic.id }), ...(pose && { posed: true }), ...((q.comes || x.cue.comes && say) && { comes: true }), ...(q.goes && { goes: true }) };
        const was = before; if (was && was.act === a.act && was.look === a.look && !a.comes) a.hold = true; last.set(c, a); return a;
      });
      for (const [c, q] of [...waiting, ...(x.c ? [[x.c, x.cue]] : [])]) if (q.goes) here.delete(c);
      waiting = new Map();
      const nth = lines.filter((l) => l.block === bi).length;
      lines.push({ block: bi, who: x.c?.id ?? null, name: x.c?.name ?? '', say: x.say, feel: speaker || 'neutral', place: b.place, ...(b.back && { back: b.back }), title: b.title, count: cast.length, ...(nth && { same: true }), cam: x.cue.close || (x.c && actors.length > 1 && nth % 3 === 1 && !actors.some((a) => a.comes || a.goes || a.act === 'sleep')) ? 'near' : 'wide', actors });
    }
  }
  return { lines, notes };
}

const MOOD = { happy: 'happy', laughing: 'happy', proud: 'happy', surprised: 'excited', sad: 'sad', crying: 'sad', sick: 'sad', angry: 'loud', scared: 'fast', sleepy: 'slow', thinking: 'slow' };
/** How a line is told to the voice. */
export const spokenAs = (l) => `${MOOD[l.feel] ? `[${MOOD[l.feel]}] ` : ''}${l.say}`;
export const EXAMPLE = (names) => { const [a = 'Sita', b = a] = names; return `[Place: kitchen]\n${a} (worried): हजुरलाई के भयो?\n${b} (coughing): चिसोले खोकी लाग्यो।\n${a} (pointing): अदुवा चिया पिउनुहोस्!\n\n[Place: village]\n${b} (happy, waving): अब त मलाई सन्चो भयो!\n${a} (laughing): कति राम्रो!`; };
