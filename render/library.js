// Thousands of animations made from parts: who (28) does what (20) and where (15), and everyday objects drawn from icons.
// The names say how to draw them: "do.nurse.phone.hospital", "it.apple".
// who: title | flat clothes, number | 3D look | size
export const WHO = Object.fromEntries(`
man:Man:person:1:man:1|woman:Woman:person:0:woman:1|elderman:Old man:elder:1:grandpa:1|elderwoman:Old woman:elder:0:grandma:1|boy:Boy:student:3:boy:.74|girl:Girl:student:0:girl:.74|nepaliman:Nepali man:nepali:1:topi:1|nepaliwoman:Nepali woman:nepali:0:saree:1
doctor:Doctor:doctor:1:doctor:1|ladydoctor:Lady doctor:doctor:0:doctor2:1|nurse:Nurse:nurse:0:nurse:1|patient:Patient:patient:1:patient:1|worker:Construction worker:worker:1:worker:1|engineer:Engineer:worker:3:engineer:1|mechanic:Mechanic:mechanic:1:mechanic:1|chef:Chef:chef:1:chef:1
waiter:Waiter:hotel:1:waiter:1|farmer:Farmer:farmer:1:farmer:1|police:Police officer:police:1:police:1|student:Student:student:1:school:.86|teacher:Teacher:teacher:0:kurta:1|graduate:Graduate:graduate:0:grad:1|office:Office worker:office:1:office:1|businesswoman:Businesswoman:boss:0:woman2:1
boss:Boss:boss:1:boss:1|athlete:Athlete:sport:1:athlete:1|traveller:Traveller:traveller:1:hiker:1|thief:Thief:thief:1:thief:1
`.trim().split(/[|\n]/).map((r) => { const [k, title, role, n, look, s] = r.split(':'); return [k, { title, role, n: Number(n), look, s: Number(s) }]; }));

// what: title, flat drawing, 3D drawing
export const DOES = {
  talk: ['talking', { act: 'talk', talk: true }, { arms: 'one', talk: true }],
  wave: ['waving hello', { act: 'wave' }, { wave: true, expr: 'grin' }],
  point: ['pointing', { act: 'point', talk: true }, { arms: 'point', talk: true }],
  think: ['thinking', { act: 'think' }, { arms: 'think', expr: 'neutral', nod: 5 }],
  phone: ['using a phone', { act: 'phone', item: 'phone' }, { arms: 'one', held: 'phone' }],
  read: ['reading a book', { act: 'read', both: 'book' }, { arms: 'hold', held: 'book' }],
  papers: ['checking papers', { act: 'hold', both: 'board' }, { arms: 'hold', held: 'paper' }],
  cheer: ['celebrating', { act: 'cheer' }, { arms: 'cheer', expr: 'laugh', hop: 0.1 }],
  dance: ['dancing', { act: 'dance' }, { arms: 'cheer', expr: 'grin', hop: 0.18, fast: 7 }],
  walk: ['walking', { act: 'walk', go: true }, { go: 0.75, wrap: 3.2 }],
  tea: ['drinking tea', { act: 'phone', item: 'cup' }, { arms: 'one', held: 'cup' }],
  money: ['holding money', { act: 'show', item: 'notes' }, { arms: 'hold', held: 'money', expr: 'grin' }],
  photo: ['taking a photo', { act: 'hold', both: 'camera' }, { arms: 'hold', held: 'camera' }],
  mic: ['speaking on a microphone', { act: 'phone', item: 'mic', talk: true }, { arms: 'one', held: 'mic', talk: true }],
  worry: ['looking worried', { act: 'cry', mood: 'sad' }, { arms: 'think', expr: 'nervous', nod: 7 }],
  carry: ['carrying a box', { act: 'hold', both: 'box' }, { arms: 'hold', held: 'bag' }],
  eat: ['eating', { act: 'hold', both: 'plate' }, { arms: 'hold', held: 'bowl' }],
  baby: ['holding a baby', { act: 'hold', both: 'baby', mood: 'smile' }, { arms: 'hug', held: 'baby' }],
  guitar: ['playing the guitar', { act: 'play', both: 'guitar' }, { arms: 'work', held: 'guitar', expr: 'grin' }],
  passport: ['showing a passport', { act: 'hold', both: 'pass' }, { arms: 'hold', held: 'paper', expr: 'grin' }],
};
export const WHERE = { home: 'at home', kitchen: 'in a kitchen', bedroom: 'in a bedroom', village: 'in a village', mountains: 'in the mountains', farm: 'on a farm', street: 'on a city street', market: 'in a market', shop: 'in a shop', school: 'at school', hospital: 'in a hospital', office: 'in an office', temple: 'at a temple', park: 'in a park', airport: 'at an airport' };

/** The parts of a made-up name, or null. */
export function parts(name) {
  const [kind, who, does, where, more] = String(name).split('.');
  return kind === 'do' && more === undefined && Object.hasOwn(WHO, who) && Object.hasOwn(DOES, does ?? '') && Object.hasOwn(WHERE, where ?? '') ? { who: WHO[who], does: DOES[does], act: does, where } : null;
}
export const PEOPLE = Object.fromEntries(Object.entries(WHO).flatMap(([w, a]) => Object.entries(DOES).flatMap(([d, b]) => Object.entries(WHERE).map(([p, c]) => [`do.${w}.${d}.${p}`, `${a.title} ${b[0]} ${c}`]))));

const TONES = ['#E4572E', '#2E7CD6', '#2C9C6B', '#8E5BD0', '#D9850F', '#D13C6A', '#0E93A6'];
export const toneOf = (name) => TONES[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % TONES.length];
