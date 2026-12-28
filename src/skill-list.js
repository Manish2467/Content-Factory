// The animation skills (skills/animation-skills, MIT): what each one shows and what can be changed in it.
// A field's key says where its value goes in the scene's own settings: "lines.0" is the first of `lines`.
// `lift` moves a scene's own words up when it is used inside a video, where the captions need that place: first its style, then changes to the file.
// `unseen` are the boxes that are left out there.
// `letters: 'plain'` marks words drawn with a tiny built-in alphabet that has only A to Z and digits.
const t = (key, label, max, more) => ({ key, label, max, ...more });
const color = (key, label) => ({ key, label, type: 'color' });
const check = (key, label) => ({ key, label, type: 'check' });
const number = (key, label, min, most, more) => ({ key, label, type: 'number', min, most, ...more });
const choice = (key, label, options) => ({ key, label, type: 'choice', options });
export const WORLDS = { savanna: 'Savanna', steppe: 'Steppe at night', sea: 'Sea', dune: 'Desert', ice: 'Ice', orbit: 'Space station', moon: 'Moon', mars: 'Mars' };

export const SKILLS = {
  graph: { name: 'Graph', group: 'For business', about: 'A line draws itself while a big number counts up.', seconds: () => 4, light: (s) => !s.dark, lift: ['#root>*{translate:0 -110px}'],
    spec: { label: 'Followers', values: [1.2, 2.1, 3.4, 5, 9, 24, 51, 78, 100], labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'], final: 100000, prefix: '', suffix: '', decimals: 0, dark: false },
    fields: [t('label', 'Title', 30), { key: 'values', label: 'Numbers, oldest first', type: 'numbers', min: 2, most: 24 }, { key: 'labels', label: 'Words under the line', type: 'words', most: 24, max: 9, empty: true }, number('final', 'Number it ends on', 0, 1e12), t('prefix', 'Before the number', 6, { empty: true, trim: false }), t('suffix', 'After the number', 8, { empty: true, trim: false }), choice('commas', 'Commas', { np: '1,00,000', en: '100,000' }), check('dark', 'Black background')] },
  'map-route': { name: 'Map route', group: 'For business', about: 'A route draws itself through a 3D city to your place.', seconds: () => 4, three: true, light: () => true,
    spec: { destination: 'Iron Yard Gym', minutes: 9, distance: 2.8, unit: 'km', places: ['North Quay', 'Botanic Gardens', 'Market Hall', 'Elm Park', 'The Canal'], accent: '#2f7cf6', seed: 7 },
    fields: [t('destination', 'Where it goes', 26), number('minutes', 'Minutes', 1, 999, { whole: true }), number('distance', 'Kilometres', 0.1, 9999), t('places.0', 'Place near the start', 18, { empty: true }), t('places.1', 'Park on the left', 18, { empty: true }), t('places.2', 'Place on the way', 18, { empty: true }), t('places.3', 'Park on the right', 18, { empty: true }), t('places.4', 'River', 18, { empty: true }), color('accent', 'Route colour'), number('seed', 'City number (each one is different)', 1, 999, { whole: true })] },
  breakdown: { name: 'Breakdown', group: 'For business', about: 'A phone comes apart in six layers, each with your label.', seconds: () => 4.2, three: true, lift: ['#root>*{translate:0 -170px}#hd{translate:0 -60px}'],
    spec: { title: 'Phone', subtitle: 'Exploded view', labels: [['Cover glass', 'toughened · 0.6 mm'], ['OLED display', '6.3 in · 120 Hz'], ['Titanium frame', 'grade 5 · 7.8 mm'], ['Logic board', '3 nm chip · 8 GB'], ['Battery', '3,582 mAh'], ['Back glass', 'matte · magnet ring']], time: '9:41', date: 'Saturday 1 November', accent: '#F08A5D' },
    fields: [t('title', 'Title', 18), t('subtitle', 'Line under it', 24, { empty: true }), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [t(`labels.${i}.0`, `Label ${i + 1}`, 16, { empty: true }), t(`labels.${i}.1`, `Note ${i + 1}`, 22, { empty: true })]), t('time', 'Time on the phone', 5), t('date', 'Date on the phone', 24), color('accent', 'Colour')] },
  'minimalistic-graphics': { name: 'Minimal steps', group: 'For business', about: 'A dot climbs steps, for progress and habits.', seconds: (s) => 0.42 + Math.min(0.5, Math.max(0.3, 1.6 / (s.steps - 1))) * (s.steps - 2) + 0.58 + 1.6, light: (s) => s.light,
    spec: { lines: ['every step feels small.', 'until you look back.'], steps: 5, light: false },
    fields: [t('lines.0', 'First line', 30), t('lines.1', 'Second line', 30, { empty: true }), number('steps', 'Steps', 3, 7, { whole: true }), check('light', 'White background')] },
  'dan-koe': { name: 'Dan Koe tree', group: 'For business', about: 'One dot grows into a tree, for choices and growth.', seconds: (s) => 0.3 + (s.depth - 1) * 0.25 + 0.27 + 1.43, light: (s) => s.light,
    spec: { lines: ['one choice.', 'then the next.'], depth: 9, seed: 5, light: false },
    fields: [t('lines.0', 'First line', 30), t('lines.1', 'Second line', 30, { empty: true }), number('depth', 'How big the tree grows', 6, 10, { whole: true }), number('seed', 'Tree number (each one is different)', 1, 999, { whole: true }), check('light', 'White background')] },
  vox: { name: 'Vox paper map', group: 'Stories', about: 'A paper map of Tibet pops up and a plane goes around it.', seconds: () => 4.4, three: true, lift: ['', ['ground(B[0], B[1] + .50) + .04, B[1] + .50)', 'ground(B[0], B[1] + .92) + .04, B[1] + .92)']], world: 'world.json',
    spec: { title: ['Why planes', 'avoid Tibet'], highlight: 'Tibet', label: 'avg 14,800 ft', region: 'TIBET', from: 'EUROPE', to: 'EAST ASIA', accent: '#ffd800', line: '#e0261c' },
    fields: [t('title.0', 'Headline', 16), t('title.1', 'Headline, second line', 16, { empty: true }), t('highlight', 'Word to mark (as in the headline)', 16, { empty: true }), t('label', 'Yellow label', 18), t('region', 'Word on the mountains', 10), t('from', 'Word at the start', 12), t('to', 'Word at the end', 12), color('accent', 'Marker colour'), color('line', 'Route colour')] },
  ps2: { name: 'PS2 game', group: 'Stories', about: 'An old video game car chase that ends in a big gold title.', seconds: () => 4.4, three: true, lift: ['#radar{top:1010px!important}#prompt{top:1272px!important}'],
    spec: { title: 'MISSION PASSED', sub: 'home before bingo', prompt: 'Press ✕ to drift', plate: 'NANA', car: '#d8c49a', cardigan: '#e0568c', stars: 5 },
    fields: [t('title', 'Gold title', 16), t('sub', 'Line under it', 26, { empty: true }), t('prompt', 'Button line (✕ ○ □ △ become buttons)', 22, { empty: true }), t('plate', 'Number plate', 7), number('stars', 'Wanted stars', 1, 5, { whole: true }), color('car', 'Car'), color('cardigan', 'Her cardigan')] },
  sims: { name: 'Sims house', group: 'Stories', about: 'A life game: someone burns toast, the needs drop, a message pops up.', seconds: () => 4.4, three: true, lift: ['.needs{top:920px}', ['y: 1200 + i * 79', 'y: 1008 + i * 79']],
    spec: { lines: ['New skill: Cooking', 'level 0'], needs: ['Hunger', 'Fun', 'Comfort', 'Energy'], wallpaper: 'teal', shirt: '#6a5136' },
    fields: [t('lines.0', 'Message', 19), t('lines.1', 'Message, second line', 24, { empty: true }), ...[0, 1, 2, 3].map((i) => t(`needs.${i}`, `Bar ${i + 1}`, 8)), choice('wallpaper', 'Wallpaper', { teal: 'Teal', mustard: 'Mustard', rose: 'Rose', sky: 'Sky' }), color('shirt', 'Shirt')] },
  roblox: { name: 'Roblox lava', group: 'Stories', about: 'The classroom floor turns to lava and a blocky kid jumps for it.', seconds: () => 4.4, three: true, lift: ['', ['t1: 2.02, size: 116, y: 1310', 't1: 2.02, size: 116, y: 1200'], ['t1: T_BIG, size: 116, y: 1310', 't1: T_BIG, size: 116, y: 1200'], ['size: 196, y: 1352', 'size: 196, y: 1190']],
    spec: { lines: ['the floor', 'is', 'LAVA'], oof: 'oof', board: ['NO', 'RUNNING'], hoodie: '#2f6bff', beanie: '#ffc928' },
    fields: [t('lines.0', 'First words', 14), t('lines.1', 'Next words', 14), t('lines.2', 'Big word', 8), t('oof', 'Small word on the friend', 8), t('board.0', 'Blackboard', 9, { letters: 'plain', empty: true }), t('board.1', 'Blackboard, second line', 9, { letters: 'plain', empty: true }), color('hoodie', 'Hoodie'), color('beanie', 'Hat')] },
  'low-poly': { name: 'Low-poly dog', group: 'Stories', about: 'A dog waits at a station, a train passes, he is still there in the snow.', seconds: () => 4.8, three: true, lift: ['.cap{top:1130px!important}'],
    spec: { lines: ['he waited every day', 'for almost 10 years'], sign: 'SHIBUYA', prev: 'EBISU', next: 'HARAJUKU', snow: true },
    fields: [t('lines.0', 'First line', 26), t('lines.1', 'Second line', 26, { empty: true }), t('sign', 'Station', 20, { letters: 'plain' }), t('prev', 'Station before', 9, { letters: 'plain', empty: true }), t('next', 'Station after', 9, { letters: 'plain', empty: true }), check('snow', 'Snow after the train')] },
  minecraft: { name: 'Minecraft house', group: 'Stories', about: 'A cottage builds itself block by block, then the lights come on.', seconds: () => 4, three: true,
    spec: { lines: ['block by block', 'home.'] },
    fields: [t('lines.0', 'First line', 17), t('lines.1', 'Big word', 9)] },
  kurzgesagt: { name: 'Kurzgesagt planets', group: 'Space and ideas', about: 'All the planets fall into place between Earth and the Moon, to scale.', seconds: () => 4, lift: ['.cap{display:none}#scene,.tag{translate:0 -100px!important}'], unseen: ['lines.0', 'lines.1', 'lines.2'],
    spec: { lines: ['Could every planet fit', 'between Earth and the Moon?', 'At its farthest, yes.'], tag: 'They all fit' },
    fields: [t('lines.0', 'First line', 30), t('lines.1', 'Second line', 30), t('lines.2', 'Answer', 30), t('tag', 'Label at the end', 18)] },
  anthropic: { name: 'Anthropic worlds', group: 'Space and ideas', about: 'One horizon, whole worlds cutting past, then your title.', seconds: () => 4.4,
    spec: { title: 'Keep going', worlds: Object.keys(WORLDS), grain: 1 },
    fields: [t('title', 'Title', 16), { key: 'worlds', label: 'Worlds, in this order', type: 'several', options: WORLDS, min: 2 }] },
  'stick-figure': { name: 'Stick figure', group: 'Finished videos', about: 'A finished English video: why pirates wore eye patches. Its pictures are fixed to that story.', finished: true },
  'zach-3d-films': { name: 'Zach 3D', group: 'Finished videos', about: 'A finished 3D video: could old armour stop a bullet? It comes without its voice, and its pictures are fixed to that story.', finished: true },
};
