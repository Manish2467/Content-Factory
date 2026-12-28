// How the cartoon people stand and move. Feet are at 0,0; up is negative.
// The elbow hangs beside the body and the forearm does the moving, as on a real person.
const { sin, cos, abs, PI, max, min } = Math;
const UPPER = 100, FORE = 104, SHOULDER = -466;
const soft = (k) => { const v = max(0, min(1, k)); return v * v * (3 - 2 * v); };

// Two-bone arm or leg: finds the elbow or knee so the hand or foot reaches its target.
export function reach(ax, ay, bx, by, l1, l2, side) {
  const dx = bx - ax, dy = by - ay, d = max(20, min(Math.hypot(dx, dy), l1 + l2 - 2)), a = Math.atan2(dy, dx);
  const k = Math.acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return { mid: [ax + l1 * cos(a + side * k), ay + l1 * sin(a + side * k)], end: [ax + d * cos(a), ay + d * sin(a)] };
}

/** One arm. side is -1 or 1, hand is the target, elbow may be given by the pose. */
export function arm(side, hand, elbow, breathe = 0, narrow = 0) {
  const sx = side * (72 - narrow), sy = SHOULDER + breathe;
  if (elbow) return { from: [sx, sy], mid: elbow, end: hand };
  const hang = [sx + side * 22, sy + 97.5];
  // Close hands: the arm points towards the viewer, so the forearm is simply drawn shorter.
  if (Math.hypot(hand[0] - hang[0], hand[1] - hang[1]) <= FORE) return { from: [sx, sy], mid: hang, end: hand };
  // Work as if it were the right arm. Raised hands bend outwards, all others keep the elbow low.
  const dx = (hand[0] - sx) * side, dy = hand[1] - sy;
  const out = dy < 0 ? dx > dy * 0.75 : dx * 97.5 > dy * 22;
  return { from: [sx, sy], ...reach(sx, sy, hand[0], hand[1], UPPER, FORE, (out ? 1 : -1) * side) };
}

const REST = { l: [-108, -282], r: [108, -282], fl: [-38, 0], fr: [38, 0], y: 0, tilt: 0, turn: 0 };
const step = (t, w, len = 82, lift = 34) => { const s = sin(t * w), c = cos(t * w); return { fl: [s * len, -max(0, c) * lift], fr: [-s * len, -max(0, -c) * lift], y: -abs(c) * 8 }; };
export const ACTS = {
  idle: (t) => ({ l: [-108 + sin(t * 1.4) * 3, -282], r: [108 - sin(t * 1.4) * 3, -282] }),
  // One hand explains while the other mostly rests, then they swap.
  talk: (t) => { const k = (1 + sin(t * 0.9)) / 2, up = (v, w) => [150 + sin(t * 2.3 + w) * 12, -340 - v * 84 + sin(t * 1.9 + w) * 10], l = up(1 - soft(k), 2), r = up(soft(k), 0); return { l: [-l[0], l[1]], r, tilt: sin(t * 1.3) * 2 }; },
  // Only the forearm swings, from an elbow that stays still.
  wave: (t) => { const a = 0.22 + sin(t * 6) * 0.3; return { er: [158, -440], r: [158 + sin(a) * 102, -440 - cos(a) * 102], tilt: 3 }; },
  walk: (t) => { const s = sin(t * 5.6); return { ...step(t, 5.6), l: [-74 - s * 40, -290], r: [74 + s * 40, -290] }; },
  haul: (t) => { const s = sin(t * 5.6); return { ...step(t, 5.6), l: [-116, -272], r: [74 + s * 34, -290] }; },
  shelter: (t) => { const s = sin(t * 5.6); return { ...step(t, 5.6), l: [-74 - s * 40, -290], r: [112, -546] }; },
  climb: (t) => { const s = sin(t * 3.6); return { l: [-80 - s * 34, -300], r: [90 + s * 34, -300], fl: [-20 + s * 52, -max(0, s) * 74], fr: [20 - s * 52, -max(0, -s) * 74], y: -abs(s) * 10, tilt: 4 }; },
  cheer: (t) => { const w = sin(t * 4) * 10; return { el: [-142, -532], l: [-154 + w, -632], er: [142, -532], r: [154 - w, -632], y: -(1 + sin(t * 4)) * 11 }; },
  type: (t) => ({ l: [-46, -318 - max(0, sin(t * 7)) * 7], r: [46, -318 - max(0, -sin(t * 7)) * 7], tilt: sin(t) * 1.5 }),
  write: (t) => ({ l: [-70, -314], r: [44 + sin(t * 1.3) * 22 + sin(t * 7) * 4, -318 + cos(t * 7) * 3], tilt: 5 }),
  hold: (t) => ({ l: [-48, -400 + sin(t * 1.8) * 4], r: [48, -400 + sin(t * 1.8) * 4] }),
  read: (t) => ({ l: [-50, -404 + sin(t * 1.5) * 3], r: [50, -404 + sin(t * 1.5) * 3], tilt: 4 + sin(t * 1.2) * 2 }),
  phone: (t) => ({ r: [66, -438 + sin(t * 1.8) * 4], tilt: 5 }),
  think: (t) => ({ er: [98, -390], r: [38, -494 + sin(t * 1.6) * 2], tilt: 4 + sin(t * 1.1) * 2 }),
  point: (t) => ({ r: [196, -508 + sin(t * 2.2) * 9], tilt: -2 }),
  show: (t) => ({ r: [176, -424 + sin(t * 1.9) * 9] }),
  tool: (t) => ({ r: [152 + sin(t * 4.2) * 12, -418 - (1 + cos(t * 4.2)) * 10], l: [40, -346], tilt: 4 }),
  hammer: (t) => { const k = soft((1 + sin(t * 4.2)) / 2); return { r: [142 + sin(k * PI) * 26, -322 - k * 210], l: [30, -312], tilt: 5 - k * 4, turn: 84 * (1 - k) - 22 }; },
  dig: (t) => { const k = sin(t * 2.8); return { r: [128, -296 - k * 20], el: [-64, -384], l: [52, -404 - k * 20], y: k * 4, tilt: 6, turn: -50 }; },
  stir: (t) => ({ r: [160 + cos(t * 3.4) * 16, -330 + sin(t * 3.4) * 7], l: [-70, -330], tilt: 4 }),
  examine: (t) => ({ r: [172 + sin(t * 1.8) * 7, -392], tilt: 5 }),
  shake: (t) => ({ r: [180, -398 + sin(t * 6) * 7] }),
  dance: (t) => { const s = sin(t * 3.4), c = cos(t * 3.4); return { l: [-158 + s * 26, -530 + c * 64], r: [158 + s * 26, -530 - c * 64], fl: [-46, -max(0, s) * 40], fr: [46, -max(0, -s) * 40], y: -abs(s) * 12, tilt: s * 7 }; },
  kick: (t) => { const k = soft(sin(t * 3)); return { l: [-164, -400 - k * 20], r: [150, -340], fr: [60 + k * 130, -k * 120], tilt: -k * 6 }; },
  bat: (t) => { const k = sin(t * 3); return { l: [2 + k * 20, -306], r: [46 + k * 28, -316], tilt: k * 4, fl: [-58, 0], fr: [58, 0] }; },
  play: (t) => ({ l: [-150, -408 + sin(t * 1.8) * 8], r: [34, -330 + sin(t * 6.5) * 18], tilt: sin(t * 3) * 4 }),
  look: (t) => ({ er: [152, -532], r: [76, -602 + sin(t * 1.4) * 2], tilt: -4 }),
  cry: (t) => ({ el: [-120, -448], l: [-46, -546], er: [120, -448], r: [46, -546], tilt: 8 + sin(t * 2.4) * 2 }),
};

const MOVES = ['walk', 'haul', 'climb', 'shelter'];
/**
 * Whole pose with both elbows worked out. t sets the movement; clock is seconds since the scene began.
 * act is a name, or a list such as [['walk', 0], ['wave', 1.6]]: at each time it eases into the next act.
 */
export function pose(act, t, { clock = t, dir = 0, breathe = 0 } = {}) {
  const at = (name, d) => { const p = { ...REST, ...ACTS[name](t) }, n = abs(d) * 20; return { ...p, dir: d, L: arm(-1, p.l, p.el, breathe, n), R: arm(1, p.r, p.er, breathe, n) }; };
  if (typeof act === 'string') return at(act, dir);
  const i = max(0, act.findLastIndex(([, from]) => clock >= from)), side = (name) => (MOVES.includes(name) ? dir : 0);
  const now = at(act[i][0], side(act[i][0])), k = i ? soft((clock - act[i][1]) / 0.5) : 1;
  if (k === 1) return now;
  const mix = (p, q) => (typeof p === 'number' ? p + (q - p) * k : Array.isArray(p) ? p.map((v, j) => mix(v, q[j])) : Object.fromEntries(Object.keys(p).filter((x) => q[x] !== undefined).map((x) => [x, mix(p[x], q[x])])));
  return mix(at(act[i - 1][0], side(act[i - 1][0])), now);
}
