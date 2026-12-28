// How each style makes a video: its sounds, its music, the small icon of every shot, and which style suits which line.
import { artOf } from './library.js';

/** A small picture for the scenes drawn by hand, for item bars, bubbles and lists. */
const MARKS = Object.fromEntries(`
talk:speech-balloon question:thinking-face idea:light-bulb thanks:folded-hands crowd:raising-hands nepal:mountain mountains:snow-capped-mountain hills:national-park temple:hindu-temple buddha:wheel-of-dharma kathmandu:cityscape culture:party-popper
airport:airplane-departure plane:airplane travel:backpack passport:luggage workshop:hammer-and-wrench mechanic:wrench construction:building-construction engineer:triangular-ruler electric:high-voltage factory:factory hospital:hospital nurse:syringe doctor:stethoscope medicine:pill health:flexed-biceps
hotel:hotel kitchen:cooking food:pot-of-food coding:laptop study:books classroom:school language:speech-balloon exam:memo campus:classical-building graduate:graduation-cap office:briefcase meeting:handshake interview:handshake form:clipboard payday:money-bag bank:bank invest:chart-increasing save:money-bag
market:shopping-cart shop:convenience-store farm:sheaf-of-rice water:droplet tea:teacup-without-handle phone:mobile-phone message:envelope link:link otp:key warning:warning charge:battery internet:globe-with-meridians wifi:satellite-antenna servers:desktop-computer robot:robot scam:warning lock:locked camera:camera video:video-camera solar:sun
house:house room:couch-and-lamp family:house-with-garden kids:kite friends:heart-hands women:briefcase mother:baby-bottle baby:baby-bottle babysleep:bed sleep:bed babywarm:socks babybath:bathtub wash:soap fever:thermometer dream:star success:trophy steps:ladder door:door time:alarm-clock
road:automobile bus:bus train:train rain:cloud-with-rain winter:snowflake forest:evergreen-tree football:soccer-ball cricket:cricket-game music:musical-notes law:balance-scale government:classical-building
germany:castle japan:mount-fuji korea:cityscape australia:kangaroo america:statue-of-liberty canada:maple-leaf britain:castle china:dragon india:hindu-temple gulf:desert europe:castle
`.trim().split(/\s+/).map((x) => x.split(':')));
const DO = { talk: 'speech-balloon', wave: 'waving-hand', point: 'light-bulb', think: 'thinking-face', phone: 'mobile-phone', read: 'open-book', papers: 'clipboard', cheer: 'party-popper', dance: 'musical-notes', walk: 'running-shoe', tea: 'teacup-without-handle', money: 'money-bag', photo: 'camera', mic: 'microphone', worry: 'worried-face', carry: 'package', eat: 'pot-of-food', baby: 'baby-bottle', guitar: 'guitar', passport: 'luggage' };
const KIND = { counter: 'bar-chart', bars: 'bar-chart', line: 'chart-increasing', range: 'straight-ruler', levels: 'ladder', stack: 'card-index-dividers', flow: 'counterclockwise-arrows-button', steps: 'footprints' };
const em = (k) => (k ? artOf(`em.${k}`) : null);
/** The icon of what is shown: { art } from the sets, { name } for a drawing of our own, or null. */
export function markOf(v) {
  if (!v) return null;
  if (v.type === 'grid') return markOf(v.tiles.find((t) => t.scene) ? { type: 'scene', ...v.tiles.find((t) => t.scene).scene } : null);
  if (v.type === 'diagram') { const art = em(KIND[v.style]) ?? em('light-bulb'); return art && { art }; }
  if (v.type !== 'scene') { const art = em(v.type === 'app' ? 'mobile-phone' : v.type === 'message' ? 'envelope' : 'framed-picture'); return art && { art }; }
  if (v.art) return { art: v.art, name: v.name };
  const art = em(MARKS[v.name] ?? DO[String(v.name).split('.')[2]]);
  return art ? { art } : { name: v.name };
}
export const MARKED = MARKS;

// ---------------- sound ----------------
/** cut: a new picture · line: a new sentence · item: something pops in · number: a number lands. [sound, volume] */
export const SOUNDS = {
  zach: { cut: ['snap', 0.2], line: ['boom', 0.3], number: ['boom', 0.36] }, minecraft: { cut: ['block', 0.3], line: ['block', 0.36], number: ['coin', 0.2] },
  roblox: { cut: ['coin', 0.15], line: ['jump', 0.16], number: ['coin', 0.24] }, lowpoly: { cut: ['wood', 0.24], line: ['wood', 0.32], number: ['wood', 0.3] },
  sims: { cut: ['select', 0.16], line: ['select', 0.22], number: ['chime', 0.2] }, ps2: { cut: ['tick', 0.12], line: ['deep', 0.3], number: ['deep', 0.3] },
  stick: { cut: ['whoosh', 0.2], line: ['whoosh', 0.28], number: ['pop', 0.26] }, board: { cut: ['marker', 0.3], line: ['marker', 0.34], number: ['marker', 0.32] },
  vox: { cut: ['paper', 0.3], line: ['paper', 0.4], number: ['paper', 0.36] }, kurzgesagt: { cut: ['glide', 0.2], line: ['glide', 0.26], number: ['chime', 0.2] },
  line: { cut: ['tick', 0.1], line: ['tick', 0.16], number: ['tick', 0.18] },
  papercut: { cut: ['turn', 0.34], line: ['tear', 0.34], number: ['stamp', 0.4] }, chalk: { cut: ['scribble', 0.3], line: ['slide', 0.34], number: ['scribble', 0.36] }, crayon: { cut: ['turn', 0.24], line: ['turn', 0.34], number: ['ding', 0.24] },
  redpaper: { cut: ['slide', 0.26], line: ['gong', 0.26], number: ['gong', 0.32] }, shadow: { cut: ['curtain', 0.26], line: ['curtain', 0.36], number: ['gong', 0.28] }, pixel: { cut: ['blip', 0.16], line: ['blip', 0.24], number: ['coin', 0.24] }, clay: { cut: ['squash', 0.28], line: ['boing', 0.22], number: ['sticky', 0.34] },
};
const MUSIC = { minecraft: 'bed-blocks', roblox: 'bed-blocks', ps2: 'bed-night', zach: 'bed-night', kurzgesagt: 'bed-space', line: 'bed-space', lowpoly: 'bed-curious', sims: 'bed-bright', stick: 'bed-bright', board: 'bed-curious', vox: 'bed-curious', papercut: 'bed-bright', chalk: 'bed-curious', crayon: 'bed-bright', redpaper: 'bed-curious', shadow: 'bed-night', pixel: 'bed-blocks', clay: 'bed-bright' };
/** The music that fits a style, when the owner did not choose any. */
export const musicFor = (skin, tracks) => tracks.find((f) => f.includes(MUSIC[skin] ?? '\u0000')) ?? null;
/** The sounds of a video made in these styles. skinAt(shot) names the style of a shot. */
export function soundsOf(shots, scenes, skinAt) {
  const out = [], first = new Set(scenes.map((s) => s.from));
  for (const s of shots) {
    const S = SOUNDS[skinAt(s)] ?? SOUNDS.zach, v = s.visual;
    if (s.from > 0 && !s.cont && !v.same) { const [name, volume] = first.has(s.from) ? S.line : S.cut; out.push({ name, at: Math.max(0, s.from - (name === 'glide' || name === 'whoosh' ? 5 : 1)), volume }); }
    if (v.type === 'diagram' && s.frames > 50) out.push({ name: S.number[0], at: s.from + Math.round(Math.min(s.frames * 0.55, 80)), volume: S.number[1] });
    for (const t of v.tiles ?? []) out.push({ name: 'pop', at: s.from + t.at + 4, volume: 0.2 });
    if (v.type === 'icons' || v.items) (v.names ?? v.items).slice(0, 5).forEach((_, k) => out.push({ name: 'pop', at: s.from + 8 + k * 14, volume: 0.2 }));
  }
  return out;
}

// ---------------- the mix ----------------
const HAS = (list) => (v) => new Set(list.split(' ')).has(v.name);
const health = HAS('hospital nurse doctor medicine fever heart brain lungs stomach kidney liver bone tooth eye ear nose blood germ vaccine headache cough vaccine inhaler nebulizer bpmachine'), money = HAS('payday bank invest save market shop gold bag'), home = HAS('house room family kids friends mother baby babysleep sleep babywarm babybath wash kitchen food tea water'), online = HAS('phone message link otp warning internet wifi servers robot scam lock coding charge camera video'), land = HAS('nepal mountains hills temple buddha kathmandu culture village forest farm river moon fire wind sunshine rain winter'), move = HAS('road bus train plane airport travel construction mechanic workshop factory football cricket motorbike bicycle steps success'), big = HAS('dream idea question time law government graduate door');
/** Which styles suit a line, best first. */
const suits = (s, i, n) => {
  const v = s.visual, all = [v, ...(s.more ?? [])];
  if (i === 0) return ['zach', 'vox', 'minecraft']; // the first seconds must stop the thumb
  if (i === n - 1) return ['kurzgesagt', 'zach', 'line'];
  if (all.some((x) => x.type === 'diagram' && ['steps', 'flow', 'levels'].includes(x.style)) || all.some((x) => ['icons', 'grid'].includes(x.type))) return ['board', 'stick', 'vox'];
  if (all.some((x) => x.type === 'diagram')) return ['vox', 'kurzgesagt', 'board'];
  if (all.some((x) => ['photo', 'image', 'video', 'app', 'screen'].includes(x.type))) return ['vox', 'zach', 'ps2'];
  if (all.some(online)) return ['ps2', 'pixel', 'roblox', 'line']; if (all.some(health)) return ['zach', 'kurzgesagt', 'board']; if (all.some(money)) return ['vox', 'roblox', 'line'];
  if (all.some(home)) return ['sims', 'clay', 'crayon', 'lowpoly', 'stick']; if (all.some(land)) return ['lowpoly', 'shadow', 'papercut', 'minecraft', 'kurzgesagt']; if (all.some(move)) return ['minecraft', 'ps2', 'roblox']; if (all.some(big)) return ['line', 'redpaper', 'chalk', 'kurzgesagt', 'board'];
  return ['stick', 'papercut', 'clay', 'sims', 'roblox'];
};
export const MIXED = ['zach', 'minecraft', 'roblox', 'lowpoly', 'sims', 'ps2', 'stick', 'board', 'vox', 'kurzgesagt', 'line', 'papercut', 'chalk', 'crayon', 'redpaper', 'shadow', 'pixel', 'clay'];
/** One style for every line. A style changes only where a new line begins, never twice within three seconds, and the least used one that suits comes first. */
export function mixOf(lines, fps = 30) {
  const used = new Map(), out = []; let held = 0;
  lines.forEach((s, i) => {
    const last = out.at(-1);
    if (last && held < fps * 3) { out.push(last); held += s.frames; return; }
    const fit = suits(s, i, lines.length), rest = MIXED.filter((x) => !fit.includes(x)), score = (x) => (used.get(x) ?? 0) * 2.2 + (fit.includes(x) ? fit.indexOf(x) : 3 + rest.indexOf(x) * 0.1);
    const pick = [...fit, ...rest].filter((x) => x !== last).sort((a, b) => score(a) - score(b))[0];
    used.set(pick, (used.get(pick) ?? 0) + 1); out.push(pick); held = s.frames;
  });
  return out;
}
