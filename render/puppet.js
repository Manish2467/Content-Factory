// Moves one picture of a character: arms, legs, head, face and the colour of the clothes. The picture itself is bent,
// so its shading, skin and cloth stay. Plain arithmetic on pixels: the page, the video and the tests all use this file.
const { min, max, abs, sin, cos, PI, hypot, atan2, acos, sqrt, round, floor, ceil } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const soft = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const RAD = PI / 180;

// --- feelings -------------------------------------------------------------------------
// smile: corners of the mouth. inner, outer: ends of the eyebrows, up is 1. lid: upper eyelid, 1 is closed. under: lower eyelid.
export const FEELINGS = {
  neutral: {}, happy: { smile: 0.8, under: 0.25, outer: 0.25 }, laughing: { smile: 1, under: 0.5, lid: 0.32, outer: 0.4, open: 0.5 }, sad: { smile: -0.8, inner: 0.9, outer: -0.35, lid: 0.25 },
  angry: { smile: -0.6, inner: -1, outer: 0.45, lid: 0.22, under: 0.15 }, surprised: { inner: 1, outer: 1, wide: 1, open: 0.6 }, worried: { smile: -0.4, inner: 0.95, outer: -0.25 },
  crying: { smile: -1, inner: 1, outer: -0.4, lid: 0.55, under: 0.2, tears: 1, open: 0.15 }, scared: { smile: -0.6, inner: 1, outer: 0.5, wide: 1, open: 0.35 }, sleepy: { lid: 0.62, inner: 0.25 },
  sleeping: { lid: 1 }, sick: { smile: -0.5, inner: 0.7, lid: 0.42 }, thinking: { smile: -0.12, inner: 0.15, outer: 0.7, lid: 0.12 }, proud: { smile: 0.6, lid: 0.35, outer: 0.5 },
};

// --- actions --------------------------------------------------------------------------
// Arms: [upper, lower] in degrees from hanging straight down (0) to out sideways (90) to up (180), or a place for the hand to go.
// a is the arm nearest the person spoken to, b is the other. y is how far the body rises, in heights.
const s = (t, v, k = 1, o = 0) => sin(t * v + o) * k;
export const ACTS = {
  idle: () => ({}),
  talk: (t) => ({ a: [26 + s(t, 2.1, 6), 74 + s(t, 3.3, 16)], head: s(t, 2.3, 2) }),
  wave: (t) => ({ a: [112, 172 + s(t, 9, 20)], head: 3 }),
  point: (t) => ({ a: [78 + s(t, 2, 2), 88 + s(t, 2, 3)], lean: 1 }),
  show: (t) => ({ a: [48, 96 + s(t, 2, 5)], b: [48, 96 + s(t, 2, 5, 1)] }),
  give: (t) => ({ a: [52, 74 + s(t, 2, 4)], lean: 2 }),
  namaste: (t) => ({ both: 'palms', head: 0, bow: soft(0.4, 0.9, t % 4) - soft(1.6, 2.2, t % 4) }),
  clap: (t) => ({ both: 'palms', gap: max(0, sin(t * 11)) }),
  cheer: (t) => ({ a: [150 + s(t, 7, 8), 172 + s(t, 7, 10)], b: [150 - s(t, 7, 8), 172 - s(t, 7, 10)], y: abs(sin(t * 5)) * 0.025 }),
  jump: (t) => { const u = (t * 1.25) % 1, k = sin(PI * clamp((u - 0.2) / 0.6)); return { a: [60 + k * 90, 80 + k * 90], b: [60 + k * 90, 80 + k * 90], y: k * 0.14 - (u < 0.2 || u > 0.8 ? 0.02 : 0), tuck: k * 0.12 }; },
  dance: (t) => ({ a: [100 + s(t, 6, 40), 150 + s(t, 6, 30)], b: [100 - s(t, 6, 40), 150 - s(t, 6, 30)], lean: s(t, 6, 5), head: s(t, 6, -6), y: abs(sin(t * 6)) * 0.02, step: t * 6 }),
  think: (t) => ({ a: 'chin', head: 4 + s(t, 1.2, 2) }),
  cough: (t) => { const u = t % 2.2, k = u < 1.2 ? max(0, sin(u * 10.5)) : 0; return { a: 'mouth', bow: 0.35 + k * 0.5, head: -2 * k, y: -0.008 * k, puff: k }; },
  sneeze: (t) => { const u = t % 2.6, k = u < 0.9 ? -soft(0, 0.8, u) * 0.4 : (1 - soft(1.05, 2, u)); return { both: 'mouth', bow: k * 0.9, puff: u > 0.9 && u < 1.2 ? 1 : 0 }; },
  cry: (t) => ({ both: 'eyes', bow: 0.4, y: -abs(s(t, 6, 0.006)) }),
  headache: (t) => ({ both: 'temples', bow: 0.3, head: s(t, 2.4, 5) }),
  stomach: (t) => ({ both: 'belly', bow: 0.5 + s(t, 3, 0.1), head: 3 }),
  heart: () => ({ a: 'heart', head: 2 }),
  hips: () => ({ a: [48, -38], b: [48, -38] }),
  scold: (t) => ({ a: [62, 150 + s(t, 10, 12)], b: [48, -38], lean: 2, head: s(t, 10, 1.5) }),
  shrug: (t) => ({ a: [30, 104 + s(t, 2, 4)], b: [30, 104 + s(t, 2, 4)], head: 6 }),
  startle: (t) => ({ a: [44, 146 + s(t, 14, 3)], b: [44, 146 + s(t, 14, 3)], lean: -3, y: 0.05 * max(0, 1 - t * 3) }),
  shiver: (t) => ({ both: 'arms', head: s(t, 38, 1.2), sway: s(t, 41, 0.004), bow: 0.25 }),
  phone: (t) => ({ a: 'ear', head: 4 + s(t, 1.4, 1.5) }),
  look: (t) => ({ a: 'brow', head: s(t, 1, 6) }),
  eat: (t) => ({ a: sin(t * 3) > -0.2 ? 'mouth' : 'chest', head: s(t, 3, 1.5) }),
  drink: () => ({ a: 'mouth', head: -5 }),
  hug: () => ({ a: [64, 40], b: [64, 40], lean: 3 }),
  nod: (t) => ({ bow: 0.18 + s(t, 7, 0.18) }),
  no: (t) => ({ head: s(t, 7, 7), a: [40, 130 + s(t, 9, 16)] }),
  walk: (t) => ({ a: [10 + s(t, 6.5, 14), 14 + s(t, 6.5, 20)], b: [10 - s(t, 6.5, 14), 14 - s(t, 6.5, 20)], step: t * 6.5, y: abs(sin(t * 6.5)) * 0.012, lean: 1.5 }),
  run: (t) => ({ a: [34 + s(t, 11, 30), 96 + s(t, 11, 20)], b: [34 - s(t, 11, 30), 96 - s(t, 11, 20)], step: t * 11, stride: 1.6, y: abs(sin(t * 11)) * 0.03, lean: 7 }),
  sit: (t) => ({ sit: 1, a: [16, -14 + s(t, 1.6, 2)], b: [16, -14] }),
  sleep: () => ({ lie: 1, a: [8, 4], b: [8, 4] }),
};

// --- cutting --------------------------------------------------------------------------
const seg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)); return hypot(p[0] - a[0] - x * k, p[1] - a[1] - y * k); };
const at = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
export const BODY = 1, ARM = [2, 3], LEG = [4, 5];

/** Says for every second pixel which part of the body it is. Grows from the bones, and stops at gaps and at changes of colour. */
export function share(img, info) {
  const { w, h, data } = img, W = ceil(w / 2), H = ceil(h / 2), n = W * H, j = info.joints, cost = new Uint16Array(n).fill(65535), who = new Uint8Array(n), on = new Uint8Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) on[y * W + x] = data[(min(h - 1, y * 2) * w + min(w - 1, x * 2)) * 4 + 3] > 40 ? 1 : 0;
  const rings = Array.from({ length: 64 }, () => []);
  const put = (x, y, l) => { x = round(x / 2); y = round(y / 2); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (!on[i] || cost[i] === 0) return; cost[i] = 0; who[i] = l; rings[0].push(i); };
  const line = (a, b, l) => { const m = ceil(hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= m; k++) put(...at(a, b, k / max(1, m)), l); };
  for (const k of [0, 1]) {
    line(at(j.shoulder[k], j.elbow[k], 0.4), j.elbow[k], ARM[k]); line(j.elbow[k], j.hand[k], ARM[k]);
    const top = info.hem ? [j.foot[k][0], min(info.hem + 6, j.foot[k][1] - 4)] : at(j.hip[k], j.knee[k], 0.4);
    if (!info.hem) line(top, j.knee[k], LEG[k]); line(info.hem ? top : j.knee[k], j.foot[k], LEG[k]);
  }
  // The trunk, and everything above the chin
  const mid = (a, b) => at(a, b, 0.5), low = info.hem ? [info.hem - 4, 0.8] : [mid(...j.hip)[1], 0.75], cs = mid(...j.shoulder), ch = mid(...j.hip), hs = abs(j.shoulder[1][0] - j.shoulder[0][0]) / 2, hh = info.hem ? (info.hemWidth ?? hs * 2) / 2 : hs;
  for (let y = cs[1]; y <= low[0]; y += 2) { const k = clamp((y - cs[1]) / (low[0] - cs[1])), c = mix(cs[0], ch[0], k), r = mix(hs * 0.62, hh * low[1], k); for (let x = c - r; x <= c + r; x += 2) put(x, y, BODY); }
  line(j.neck, cs, BODY);
  for (let y = 0; y < j.chin[1]; y += 2) for (let x = info.head[0]; x <= info.head[2]; x += 2) put(x, y, BODY);
  const px = (i) => (min(h - 1, floor(i / W) * 2) * w + min(w - 1, (i % W) * 2)) * 4;
  let left = rings[0].length;
  for (let d = 0; left > 0; d++) {
    const ring = rings[d % 64]; rings[d % 64] = [];
    for (const i of ring) {
      left--; if (cost[i] !== d) continue;
      const x = i % W, p = px(i);
      for (const o of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (o < 0 || o >= n || !on[o]) continue;
        const q = px(o), diff = abs(data[p] - data[q]) + abs(data[p + 1] - data[q + 1]) + abs(data[p + 2] - data[q + 2]), c = d + 1 + min(60, diff >> 3);
        if (c < cost[o]) { cost[o] = c; who[o] = who[i]; rings[c % 64].push(o); left++; }
      }
    }
  }
  return { W, H, who };
}

/** Fills the pixels in want from the known ones around them, from the edge inwards. */
function bleed(data, w, known, want, limit = 400) {
  let edge = want;
  for (let pass = 0; pass < limit && edge.length; pass++) {
    const next = [], done = [];
    for (const i of edge) {
      let r = 0, g = 0, b = 0, m = 0;
      for (const o of [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1]) if (known[o]) { r += data[o * 4]; g += data[o * 4 + 1]; b += data[o * 4 + 2]; m++; }
      if (m) { data[i * 4] = r / m; data[i * 4 + 1] = g / m; data[i * 4 + 2] = b / m; done.push(i); } else next.push(i);
    }
    if (!done.length) break;
    for (const i of done) known[i] = 1;
    edge = next;
  }
}

// --- colour of the clothes ------------------------------------------------------------
export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Another colour with the same folds and shadows. from is the colour it has now. */
export function dye([r, g, b], from, to) {
  const lf = max(1, hypot(...from)), lp = hypot(r, g, b), dot = (r * from[0] + g * from[1] + b * from[2]) / lf;
  if (lf < 75) { const k = clamp(1 - hypot(r - from[0], g - from[1], b - from[2]) / 130); const up = lp / lf; return [r, g, b].map((v, i) => clamp(mix(v, to[i] * min(1.35, 0.55 + up * 0.45), k), 0, 255)); }
  const same = lp < 30 ? 1 : soft(0.955, 0.985, dot / lp); // dark pixels are shadow whatever their colour
  const light = dot / lf, shade = min(1, light), over = max(0, light - 1) * 0.6;
  return [r, g, b].map((v, i) => clamp(mix(v, mix(to[i] * shade, 255, clamp(over)), same), 0, 255));
}
/** The clothes pixels a colour may touch: never the head, hands or anything of skin colour. */
function paint(img, info, share2, wear) {
  if (!wear?.top && !wear?.bottom) return img;
  const { w, h } = img, data = new Uint8ClampedArray(img.data), { W, who } = share2, c = info.clothes, skin = info.face?.skin, sl = skin ? hypot(...skin) : 1, waist = info.waist;
  const near = (p, q) => { const a = hypot(...p) || 1, b = hypot(...q) || 1; return (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / a / b; };
  for (let y = floor(info.joints.chin[1]); y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (!data[i + 3]) continue;
    const l = who[(y >> 1) * W + (x >> 1)], low = l >= 4 || (l === BODY && y > waist), kind = low ? 'bottom' : 'top', to = wear[kind], from = c[kind];
    if (!to || !from) continue;
    const p = [data[i], data[i + 1], data[i + 2]];
    if (skin && near(p, skin) > near(p, from) + 0.002 && hypot(...p) > sl * 0.12) continue;
    const out = dye(p, from, to); data[i] = out[0]; data[i + 1] = out[1]; data[i + 2] = out[2];
  }
  return { w, h, data };
}

// --- building -------------------------------------------------------------------------
const CELL = 14;
/** A part with its own picture and a net over it. weigh(x, y) says how much each bone moves that point. */
function part(w, h, alphaAt, data, weigh) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alphaAt[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  x0 = max(0, x0 - 1); y0 = max(0, y0 - 1); x1 = min(w - 1, x1 + 1); y1 = min(h - 1, y1 + 1);
  const pw = x1 - x0 + 1, ph = y1 - y0 + 1, px = new Uint8ClampedArray(pw * ph * 4);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const i = (y * pw + x) * 4, o = (y + y0) * w + x + x0; px[i] = data[o * 4]; px[i + 1] = data[o * 4 + 1]; px[i + 2] = data[o * 4 + 2]; px[i + 3] = alphaAt[o]; }
  const nx = ceil(pw / CELL), ny = ceil(ph / CELL), pts = [], tris = [];
  for (let b = 0; b <= ny; b++) for (let a = 0; a <= nx; a++) { const x = min(pw - 1, a * CELL), y = min(ph - 1, b * CELL); pts.push({ x: x + x0, y: y + y0, u: x, v: y, k: weigh(x + x0, y + y0) }); }
  for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
    let any = false; for (let y = b * CELL; !any && y <= min(ph - 1, (b + 1) * CELL); y += 1) for (let x = a * CELL; x <= min(pw - 1, (a + 1) * CELL); x += 1) if (px[(y * pw + x) * 4 + 3]) { any = true; break; }
    if (any) { const i = b * (nx + 1) + a; tris.push([i, i + 1, i + nx + 1], [i + 1, i + nx + 2, i + nx + 1]); }
  }
  return { x: x0, y: y0, w: pw, h: ph, px, pts, tris };
}

/** Gets a character ready to move. img: { w, h, data } with a clear background. wear: { top, bottom } new colours, as [r, g, b]. */
export function build(img, info, wear) {
  const j = info.joints, cut = share(img, info), { W, who } = cut, { w, h, data } = paint(img, info, cut, wear), n = w * h;
  const lab = new Uint8Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]) {
    const q = (y >> 1) * W + (x >> 1); let l = who[q]; // the faint outermost pixels belong to whatever is next to them
    for (let d = 1; !l && d < 4; d++) l = who[q + d] || who[q - d] || who[q + d * W] || who[q - d * W] || who[q + d * W + d] || who[q - d * W - d] || who[q + d * W - d] || who[q - d * W + d];
    lab[y * w + x] = l || BODY;
  }
  const ar = info.armR, lr = info.legR, parts = {};
  // Thin scraps of the body beside an arm go with the arm, or they stay behind like torn cloth when it lifts.
  { const r = 6, mx = (j.shoulder[0][0] + j.shoulder[1][0]) / 2, y0 = max(r, floor(min(j.shoulder[0][1], j.shoulder[1][1]) + ar * 0.6)), y1 = min(h - r - 1, ceil(max(j.elbow[0][1], j.elbow[1][1]) + ar * 2)), core = new Uint8Array(n), wide = new Uint8Array(n);
    const all = (f, i, step) => { for (let d = -r; d <= r; d += 2) if (!f(i + d * step)) return false; return true; }, any = (f, i, step) => { for (let d = -r; d <= r; d++) if (f(i + d * step)) return true; return false; }, body = (i) => lab[i] === BODY || lab[i] === LEG[0] || lab[i] === LEG[1], tmp = new Uint8Array(n);
    for (let y = y0 - r; y <= y1 + r; y++) for (let x = r; x < w - r; x++) tmp[y * w + x] = all(body, y * w + x, 1) ? 1 : 0;
    for (let y = y0; y <= y1; y++) for (let x = r; x < w - r; x++) core[y * w + x] = all((i) => tmp[i], y * w + x, w) ? 1 : 0;
    tmp.fill(0); for (let y = y0; y <= y1; y++) for (let x = r; x < w - r; x++) tmp[y * w + x] = any((i) => core[i], y * w + x, 1) ? 1 : 0;
    for (let y = y0 + r; y <= y1 - r; y++) for (let x = r; x < w - r; x++) { const i = y * w + x; if (lab[i] !== BODY || any((q) => tmp[q], i, w)) continue; const k = x < mx ? 0 : 1; if (hypot(x - j.shoulder[k][0], y - j.shoulder[k][1]) > ar * 0.95 && seg([x, y], j.shoulder[k], j.elbow[k]) < ar * 2.2) wide[i] = k + 1; }
    for (let i = 0; i < n; i++) if (wide[i]) lab[i] = ARM[wide[i] - 1]; }
  /** Alpha of a set of pixels, soft where it was cut out of the picture, not where the picture ends. */
  const softly = (keep, r = 2) => { const a = new Uint8Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!keep[i]) continue; let c = 0, m = 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const o = i + v * w + u; if (x + u < 0 || x + u >= w || y + v < 0 || y + v >= h || !data[o * 4 + 3]) continue; m++; c += keep[o]; } a[i] = round(data[i * 4 + 3] * clamp((c / m) * 1.9 - 0.75)); } return a; };
  for (const k of [0, 1]) {
    const S = j.shoulder[k], E = j.elbow[k], D = j.hand[k], up = [E[0] - S[0], E[1] - S[1]], ul = hypot(...up) || 1, dn = [D[0] - E[0], D[1] - E[1]], dl = hypot(...dn) || 1, keep = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (lab[i] === ARM[k] || (lab[i] === BODY && y > j.chin[1] && hypot(x - S[0], y - S[1]) < ar * 0.95)) keep[i] = 1; }
    let bx = up[0] / ul + dn[0] / dl, by = up[1] / ul + dn[1] / dl; const bl = hypot(bx, by) || 1; bx /= bl; by /= bl;
    parts[`arm${k}`] = part(w, h, softly(keep, 3), data, (x, y) => { const f = soft(-ar, ar, (x - E[0]) * bx + (y - E[1]) * by), u = soft(-ar * 0.7, ar * 0.9, ((x - S[0]) * up[0] + (y - S[1]) * up[1]) / ul); return [1 - max(u, f), max(u, f) - f, f]; });
    // The leg goes on under the clothes, in its own colour.
    const P = j.hip[k], N = j.knee[k], F = j.foot[k], leg = new Uint8Array(n), skin = new Uint8ClampedArray(data), known = new Uint8Array(n), want = [];
    let topY = h; for (let i = 0; i < n; i++) if (lab[i] === LEG[k]) { leg[i] = known[i] = 1; topY = min(topY, floor(i / w)); }
    for (let y = max(1, floor(P[1])); y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!leg[i] && lab[i] === BODY && seg([x, y], P, N) < lr * 0.92) { want.push(i); leg[i] = 1; } }
    bleed(skin, w, known, want);
    const thigh = [N[0] - P[0], N[1] - P[1]], tl = hypot(...thigh) || 1;
    parts[`leg${k}`] = part(w, h, softly(leg), skin, (x, y) => { const f = soft(-lr, lr, ((x - N[0]) * thigh[0] + (y - N[1]) * thigh[1]) / tl); return [0, 1 - f, f]; });
  }
  // The body keeps a narrow edge under each arm, so nothing opens when the arm lifts.
  const keep = new Uint8Array(n), body = new Uint8ClampedArray(data), known = new Uint8Array(n), want = [], hw = abs(j.shoulder[1][0] - j.shoulder[0][0]) / 2, hipY = (j.hip[0][1] + j.hip[1][1]) / 2, cx = (j.shoulder[0][0] + j.shoulder[1][0]) / 2;
  const edge = 3; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, l = lab[i]; if (!l) continue;
    if (l === BODY) { keep[i] = known[i] = 1; continue; }
    if (l === ARM[0] || l === ARM[1]) {
      const S = j.shoulder[l - 2]; let near = hypot(x - S[0], y - S[1]) < ar * 0.9;
      for (let d = 1; !near && d <= edge; d++) near = lab[i + d] === BODY || lab[i - d] === BODY || lab[i - d * w] === BODY;
      if (near) keep[i] = known[i] = 1;
      else if (abs(x - cx) < hw * 0.9 && y > S[1] && y < hipY && x > 0 && x < w - 1) { keep[i] = 1; want.push(i); }
    } else if (y < hipY + lr * 0.5) keep[i] = known[i] = 1;
  }
  bleed(body, w, known, want);
  const neckY = j.neck[1], nr = max(10, (j.shoulder[0][1] - j.chin[1]) * 0.55);
  parts.body = part(w, h, softly(keep), body, (x, y) => { const head = soft(neckY + nr, neckY - nr, y), chest = soft(hipY, mix(hipY, neckY, 0.6), y); return [1 - max(chest, head), max(chest, head) - head, head]; });
  if (info.face) {
    const b = parts.body, clean = new Uint8ClampedArray(b.px), has = new Uint8Array(b.w * b.h).fill(1), gone = [];
    for (const e of info.face.eyes) for (let y = max(1, floor(e.y - b.y - e.h * 0.76)); y <= min(b.h - 2, e.y - b.y + e.h * 0.76); y++) for (let x = max(1, floor(e.x - b.x - e.w * 0.76)); x <= min(b.w - 2, e.x - b.x + e.w * 0.76); x++) if (((x + b.x - e.x) / (e.w * 0.72)) ** 2 + ((y + b.y - e.y) / (e.h * 0.72)) ** 2 < 1) { has[y * b.w + x] = 0; gone.push(y * b.w + x); }
    bleed(clean, b.w, has, gone);
    for (let n2 = 0; n2 < 70; n2++) for (const i of gone) for (let c = 0; c < 3; c++) { const o = i * 4 + c; clean[o] = (clean[o - 4] + clean[o + 4] + clean[o - b.w * 4] + clean[o + b.w * 4] + 2) >> 2; } // smooth, like skin
    parts.plain = new Uint8ClampedArray(b.px); parts.clean = clean;
  }
  return { info, parts, w, h };
}

// --- the face -------------------------------------------------------------------------
const bell = (x, y) => Math.exp(-(x * x + y * y));
/** Redraws the face part of the body picture with these feelings. All sizes come from the face itself. */
function express(p, f, t) {
  const F = p.info.face, b = p.parts.body, src = p.parts.plain, clean = p.parts.clean, dst = b.px, W = b.w, { eyes, brows, mouth: m } = F;
  const chin = p.info.joints.chin[1] - b.y, mx = m.x - b.x, my = m.y - b.y, mw = m.w, gap = abs(eyes[1].x - eyes[0].x), x0 = max(1, floor(min(eyes[0].x, eyes[1].x) - b.x - gap * 0.75)), x1 = min(W - 2, ceil(max(eyes[0].x, eyes[1].x) - b.x + gap * 0.75));
  const top = min(...brows.map((q) => q.y - q.h - q.w * 0.5), ...eyes.map((e) => e.y - e.h)) - b.y, y0 = max(1, floor(top - gap * 0.1)), y1 = min(b.h - 2, ceil(chin + (chin - my) * 0.15));
  const open = clamp(f.open ?? 0) * min(mw * 0.5, (chin - my) * 0.55), smile = (f.smile ?? 0) * mw * ((f.smile ?? 0) < 0 ? 0.2 : 0.15), filled = (m.thick ?? 0) > mw * 0.15, curve = filled ? 0 : m.curve ?? 0, jaw = max(1, chin - my), up = open * 0.22, hw = mw * mix(0.5, 0.36, clamp((f.open ?? 0) * (f.round ?? 0.6)));
  const E = eyes.map((e) => ({ x: e.x - b.x, y: e.y - b.y, w: e.w * 0.54, h: e.h * 0.55 })), B = brows.map((q, k) => ({ x: q.x - b.x, y: q.y - b.y, w: q.w, side: k ? 1 : -1 }));
  const lift = gap * 0.13, inner = f.inner ?? 0, outer = f.outer ?? 0, wide = f.wide ?? 0, lid = clamp(f.lid ?? 0), under = clamp(f.under ?? 0) * (1 - lid * 0.7), dark = F.dark ?? [40, 24, 20], line = max(1.2, E[0].h * 0.1);
  const pick = (from, x, y, out) => { x = clamp(x, 0, W - 1.001); y = clamp(y, 0, b.h - 1.001); const xi = floor(x), yi = floor(y), a = x - xi, c = y - yi, i = (yi * W + xi) * 4, u = (1 - a) * (1 - c), v = a * (1 - c), q = (1 - a) * c, z = a * c; for (let k = 0; k < 4; k++) out[k] = from[i + k] * u + from[i + 4 + k] * v + from[i + W * 4 + k] * q + from[i + W * 4 + 4 + k] * z; };
  const c = [0, 0, 0, 0], sk = [0, 0, 0, 0];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let sx = x, sy = y, inside = 0;
    // mouth: the corners go up or down, and the jaw opens
    const mxn = (x - mx) / hw, arc = abs(mxn) < 1 ? sqrt(1 - mxn * mxn) : 0, bend = soft(chin - 2, chin - jaw * 0.45, y) * smile * (soft(0.15, 1, abs((x - mx) / (mw * 0.5))) * 1.15 - 0.4) * Math.exp(-(((y - my) / (mw * 0.62)) ** 2)) * Math.exp(-(max(0, abs(x - mx) / (mw * 0.5) - 1) ** 2) * 5);
    sy += bend;
    if (smile) sx -= smile * 0.55 * ((x - mx) / mw) * bell((x - mx) / (mw * 0.8), (y - my) / (mw * 0.5));
    { const calm = soft(chin - 2, chin - jaw * 0.45, y); sx = mix(x, sx, calm); sy = mix(y, sy, calm); } // the line of the chin stays
    const lipY = my - bend - curve * min(1.6, ((x - mx) / (mw * 0.5)) ** 2);
    if (open > 0.6 && filled) { // a mouth drawn open only gets taller
      const T = my - m.h / 2 - bend, dd = open * 0.8 * Math.exp(-(((x - mx) / (mw * 0.8)) ** 4)), low = T + m.h + dd, room = max(1, chin - T - m.h);
      if (y > low) sy = T + m.h + (y - low) * (room / max(1, room - dd)) + bend; else if (y > T) sy = T + (y - T) * (m.h / (m.h + dd)) + bend;
    } else if (open > 0.6) {
      const a = lipY - up * arc, d = lipY + open * arc;
      if (arc && y > a && y < d) inside = min(1, (y - a) / 1.4, (d - y) / 1.4);
      const wideArc = Math.exp(-(((x - mx) / (mw * 0.75)) ** 2) * 1.6);
      if (y >= lipY) { const dd = open * max(arc, wideArc * 0.75); sy = y >= lipY + dd ? lipY + (y - lipY - dd) * (jaw / max(1, jaw - dd)) + bend : lipY + bend; } else sy += up * max(arc, wideArc * 0.6) * soft(lipY - mw * 0.55, lipY, y);
    }
    for (const q of B) { const dx = (x - q.x) * q.side, near = Math.exp(-(((y - q.y) / (gap * (y < q.y ? 0.17 : 0.26))) ** 2)) * Math.exp(-((dx / (q.w * 0.95)) ** 4)); sy += near * lift * mix(inner, outer, soft(-q.w * 0.5, q.w * 0.5, dx)); if (inner < 0) sx += near * inner * gap * 0.05 * -q.side * -1; }
    if (wide) for (const e of E) { const d = hypot((x - e.x) / e.w, (y - e.y) / e.h); if (d < 1.8) { const k = 1 - 0.16 * wide * soft(1.8, 0.9, d); sx = e.x + (sx - e.x) * k; sy = e.y + (sy - e.y) * k; } }
    pick(src, sx, sy, c);
    for (const e of E) {
      const dx = (x - e.x) / (e.w * 1.12), dy = (y - e.y) / (e.h * 1.12); if (dx * dx + dy * dy >= 1.05) continue;
      const arch = sqrt(max(0, 1 - dx * dx)) * e.h * 1.12, close = lid + under >= 0.98, drop = e.y + arch * (2 * lid - 1) + (lid >= 0.98 ? -arch * 0.55 : 0), rise = e.y + arch * (1 - 2 * under);
      const on = clamp((1.05 - dx * dx - dy * dy) * e.h * 0.5);
      if (lid > 0.02) { const k = close ? on : clamp(drop - y + 0.5) * on; if (k > 0) { pick(clean, x, y, sk); const sh = 0.93 + 0.05 * clamp((drop - y) / e.h); for (let q = 0; q < 3; q++) c[q] = mix(c[q], sk[q] * sh, k); } const l = clamp(line * (close ? 1.25 : 1) - abs(y - drop) + 0.5) * soft(1, 0.8, abs(dx)); if (l > 0) for (let q = 0; q < 3; q++) c[q] = mix(c[q], dark[q], l * 0.9); }
      if (under > 0.02 && !close) { const k = clamp(y - rise + 0.5) * on; if (k > 0) { pick(clean, x, y, sk); for (let q = 0; q < 3; q++) c[q] = mix(c[q], sk[q], k); } const l = clamp(line * 0.6 - abs(y - rise) + 0.5) * soft(1, 0.7, abs(dx)); if (l > 0) for (let q = 0; q < 3; q++) c[q] = mix(c[q], sk[q] * 0.62, l * 0.7); }
    }
    if (inside > 0) {
      const a = lipY - up * arc, d = lipY + open * arc, k = (y - a) / max(1, d - a), teeth = open > mw * 0.1 ? clamp(min(open * 0.24, mw * 0.09) - (y - a) + 0.5) : 0, tongue = soft(0.62, 0.8, k - (1 - arc) * 0.4) * 0.8, r = mix(mix(74, 40, k), 190, tongue), g = mix(mix(20, 10, k), 86, tongue), bl = mix(mix(24, 14, k), 84, tongue);
      c[0] = mix(c[0], mix(r, 244, teeth), inside); c[1] = mix(c[1], mix(g, 240, teeth), inside); c[2] = mix(c[2], mix(bl, 232, teeth), inside);
    }
    if (f.tears) for (const e of E) { const run = (t * 0.55 + (e.x > mx ? 0.45 : 0)) % 1, tx = e.x + (e.x > mx ? 0.35 : -0.35) * e.w, ty = e.y + e.h * 0.9 + run * (chin - e.y - e.h) * 0.9, wet = Math.exp(-(((x - tx) / (e.w * 0.16)) ** 2)) * soft(e.y + e.h * 0.7, e.y + e.h, y) * soft(ty + 2, ty - 4, y) * 0.35, dr = clamp(1.6 - hypot((x - tx) / (e.w * 0.2), (y - ty) / (e.w * 0.3))) * f.tears; const k = max(wet, min(0.85, dr)); if (k > 0.02) { c[0] = mix(c[0], 190, k); c[1] = mix(c[1], 226, k); c[2] = mix(c[2], 250, k); } }
    const i = (y * W + x) * 4; dst[i] = c[0]; dst[i + 1] = c[1]; dst[i + 2] = c[2]; dst[i + 3] = c[3];
  }
}

// --- moving ---------------------------------------------------------------------------
const spin = (a, [x, y], k = 1, dir = null) => { // turn by a around a point; k makes it shorter along dir
  const c = cos(a), q = sin(a); let m = [c, q, -q, c];
  if (k !== 1) { const [u, v] = dir, S = [1 + (k - 1) * u * u, (k - 1) * u * v, (k - 1) * u * v, 1 + (k - 1) * v * v]; m = [m[0] * S[0] + m[2] * S[1], m[1] * S[0] + m[3] * S[1], m[0] * S[2] + m[2] * S[3], m[1] * S[2] + m[3] * S[3]]; }
  return [...m, x - m[0] * x - m[2] * y, y - m[1] * x - m[3] * y];
};
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const go = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const angle = (a, b, side) => atan2((b[0] - a[0]) * side, b[1] - a[1]); // 0 is down, 90 degrees is out sideways

/** Where every bone goes. st: { act, seat, feel, t, clock, talk 0..1, near: 1 or 0, the arm to use } */
export function move(p, st) {
  const j = p.info.joints, H = p.h, t = st.t ?? 0, did = (ACTS[st.act] ?? ACTS.idle)(t), A = st.seat ? { ...ACTS.sit(t), ...did, y: 0, step: undefined } : did, ease = st.still ? 1 : soft(0, 0.4, t), F = p.info.face, arm = st.near ?? 1;
  const breathe = sin((st.clock ?? t) * 1.9) * 0.0022 * H, hipC = at(...j.hip, 0.5), bow = (A.bow ?? 0) * ease, lean = ((A.lean ?? 0) * (arm ? 1 : -1) * ease + sin((st.clock ?? t) * 0.9) * 0.35) * RAD;
  const root = [1, 0, 0, 1, (A.sway ?? 0) * H, -(A.y ?? 0) * H * ease], low = st.seat ? 1 : (A.sit ?? 0) * ease; // seat: was sitting already, whatever the arms do now
  const thighL = hypot(j.knee[0][0] - j.hip[0][0], j.knee[0][1] - j.hip[0][1]); root[5] += low * thighL * 0.62 + bow * H * 0.008;
  const pelvis = root, chest = mul(root, mul([1, 0, 0, 1, 0, -breathe], spin(lean, hipC)));
  // A nod is the head coming down a little and getting shorter, as it does when seen from the front.
  const head = mul(chest, mul([1, 0, 0, 1, 0, bow * H * 0.022], mul(spin(((A.head ?? 0) * (arm ? 1 : -1) * ease + sin((st.clock ?? t) * 1.3) * 0.7 + (st.talk ?? 0) * 1.1) * RAD, j.neck), [1, 0, 0, 1 - bow * 0.05, 0, j.neck[1] * bow * 0.05])));
  const eye = (k) => (F ? F.eyes[k] : { x: j.neck[0] + (k ? 1 : -1) * H * 0.04, y: j.chin[1] - H * 0.09, w: 20, h: 20 }), m = F?.mouth ?? { x: j.neck[0], y: j.chin[1] - H * 0.03, w: 40 }, hr = p.info.armR * 1.15;
  const spot = (name, k) => { const q = k ? 1 : -1, x = F ? (F.eyes[0].x + F.eyes[1].x) / 2 : j.neck[0], S = at(...j.shoulder, 0.5); switch (name) {
    case 'mouth': return go(head, [m.x + q * hr * 0.5, m.y + hr * 0.75]); case 'chin': return go(head, [x + q * hr * 0.55, j.chin[1] + hr * 0.25]); case 'eyes': return go(head, [eye(k).x, eye(k).y + hr * 0.7]);
    case 'temples': return go(head, [eye(k).x + q * eye(k).w * 0.9, eye(k).y]); case 'brow': return go(head, [eye(k).x + q * eye(k).w * 0.6, eye(k).y - eye(k).h * 0.9]); case 'ear': return go(head, [p.info.head[k ? 2 : 0] - q * hr * 0.3, m.y - hr * 0.6]);
    case 'heart': return go(chest, [S[0] - q * hr * 0.3, mix(S[1], hipC[1], 0.35)]); case 'belly': return go(chest, [hipC[0] + q * hr * 0.55, mix(S[1], hipC[1], 0.78)]); case 'arms': return go(chest, [mix(S[0], j.shoulder[1 - k][0], 0.62), mix(S[1], hipC[1], k ? 0.42 : 0.56)]);
    case 'palms': return go(chest, [S[0] + q * (hr * 0.42 + (A.gap ?? 0) * hr * 2), min(S[1] + (S[1] - j.chin[1]) * 0.9, mix(S[1], hipC[1], 0.24))]);
    default: return go(chest, [S[0] + q * (hr * 0.55 + (A.gap ?? 0) * hr * 2.2), mix(S[1], hipC[1], 0.36)]); } };
  const arms = [0, 1].map((k) => {
    const q = k ? 1 : -1, S = j.shoulder[k], E = j.elbow[k], D = j.hand[k], want = A.both ?? (k === arm ? A.a : A.b), ru = angle(S, E, q), rf = angle(E, D, q), L1 = hypot(E[0] - S[0], E[1] - S[1]), L2 = hypot(D[0] - E[0], D[1] - E[1]);
    let u = ru + sin((st.clock ?? t) * 1.5 + k) * 0.02, f = rf + sin((st.clock ?? t) * 1.5 + k) * 0.03;
    if (typeof want === 'string') {
      const S2 = go(chest, S), T = spot(want, k), dx = (T[0] - S2[0]) * q, dy = T[1] - S2[1], d = clamp(hypot(dx, dy), abs(L1 - L2) + 2, (L1 + L2) * 0.995), base = atan2(dx, dy), k1 = acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), u2 = sin(base + k1) > sin(base - k1) ? base + k1 : base - k1, ex = sin(u2) * L1, ey = cos(u2) * L1, f2 = atan2(sin(base) * d - ex, cos(base) * d - ey); // the elbow points away from the body
      const near = (a, b) => (a - b > PI ? a - 2 * PI : b - a > PI ? a + 2 * PI : a); u = mix(u, near(u2, u), ease); f = mix(f, near(f2, u), ease);
    } else if (want) { u = mix(u, want[0] * RAD, ease); f = mix(f, want[1] * RAD, ease); }
    const up = mul(chest, spin(-(u - ru) * q, S)), fore = mul(chest, mul([1, 0, 0, 1, 0, 0], [cos(-(f - rf) * q), sin(-(f - rf) * q), -sin(-(f - rf) * q), cos(-(f - rf) * q), 0, 0])), e2 = go(up, E), g = go(fore, E);
    fore[4] += e2[0] - g[0]; fore[5] += e2[1] - g[1];
    return { m: [chest, up, fore], front: typeof want === 'string' && ease > 0.05, hand: go(fore, D) };
  });
  const legs = [0, 1].map((k) => {
    const q = k ? 1 : -1, P = j.hip[k], N = j.knee[k], step = A.step === undefined ? 0 : sin(A.step + (k ? PI : 0)) * ease, raise = max(0, step) * 0.16 * (A.stride ?? 1) + (A.tuck ?? 0), dirT = [(N[0] - P[0]) / thighL, (N[1] - P[1]) / thighL], kt = 1 - raise * 0.9 - low * 0.62, swing = -step * 9 * (A.stride ?? 1) * RAD * (arm ? 1 : -1);
    const thigh = mul(root, mul(spin(swing + low * -q * 0.16, P), spin(0, P, kt, dirT))), n2 = go(thigh, N), ks = 1 - raise * 0.8, shin = [1, 0, 0, ks, n2[0] - N[0], n2[1] - N[1] * ks];
    return { m: [root, thigh, shin] };
  });
  return { body: [pelvis, chest, head], arms, legs, skirt: low, A, lie: (A.lie ?? 0) };
}

/** Lays one part over the picture. */
function lay(out, q, bones, k, ox, oy, squash) {
  const { px, w: pw, h: ph, pts, tris } = q, { w, h, data } = out, X = new Float32Array(pts.length), Y = new Float32Array(pts.length);
  pts.forEach((p, i) => { let x = 0, y = 0, py = p.y; if (squash && py > squash[0]) py = squash[0] + (py - squash[0]) * squash[1]; for (let b = 0; b < 3; b++) { const c = p.k[b]; if (!c) continue; const m = bones[b]; x += c * (m[0] * p.x + m[2] * py + m[4]); y += c * (m[1] * p.x + m[3] * py + m[5]); } X[i] = x * k + ox; Y[i] = y * k + oy; });
  for (const [a, b, c] of tris) {
    const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (abs(area) < 1e-4) continue;
    const y0 = max(0, ceil(min(ay, by, cy) - 0.5)), y1 = min(h - 1, floor(max(ay, by, cy) - 0.5)), A = pts[a], B = pts[b], C = pts[c];
    for (let y = y0; y <= y1; y++) {
      const Yc = y + 0.5; let lo = 1e9, hi = -1e9;
      for (const [x1, yy1, x2, yy2] of [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]]) { if ((yy1 <= Yc) === (yy2 <= Yc)) continue; const x = x1 + ((Yc - yy1) * (x2 - x1)) / (yy2 - yy1); if (x < lo) lo = x; if (x > hi) hi = x; }
      const s0 = max(0, ceil(lo - 0.5)), s1 = min(w - 1, ceil(hi - 0.5) - 1);
      for (let x = s0; x <= s1; x++) {
        const Xc = x + 0.5, wb = ((Xc - ax) * (cy - ay) - (cx - ax) * (Yc - ay)) / area, wc = ((bx - ax) * (Yc - ay) - (Xc - ax) * (by - ay)) / area, wa = 1 - wb - wc;
        const u = clamp(wa * A.u + wb * B.u + wc * C.u, 0, pw - 1.001), v = clamp(wa * A.v + wb * B.v + wc * C.v, 0, ph - 1.001), ui = u | 0, vi = v | 0, fu = u - ui, fv = v - vi, i = (vi * pw + ui) * 4, i2 = i + pw * 4;
        const w1 = (1 - fu) * (1 - fv) * px[i + 3], w2 = fu * (1 - fv) * px[i + 7], w3 = (1 - fu) * fv * px[i2 + 3], w4 = fu * fv * px[i2 + 7], al = w1 + w2 + w3 + w4; if (al < 1) continue;
        const r = (px[i] * w1 + px[i + 4] * w2 + px[i2] * w3 + px[i2 + 4] * w4) / al, g = (px[i + 1] * w1 + px[i + 5] * w2 + px[i2 + 1] * w3 + px[i2 + 5] * w4) / al, bl = (px[i + 2] * w1 + px[i + 6] * w2 + px[i2 + 2] * w3 + px[i2 + 6] * w4) / al, o = (y * w + x) * 4;
        if (al >= 254) { data[o] = r; data[o + 1] = g; data[o + 2] = bl; data[o + 3] = 255; continue; }
        const sa = al / 255, da = data[o + 3] / 255, ra = sa + da * (1 - sa); data[o] = (r * sa + data[o] * da * (1 - sa)) / ra; data[o + 1] = (g * sa + data[o + 1] * da * (1 - sa)) / ra; data[o + 2] = (bl * sa + data[o + 2] * da * (1 - sa)) / ra; data[o + 3] = ra * 255;
      }
    }
  }
}

/** The face for a moment: the feeling, a blink now and then, and the mouth while speaking. */
export function faceNow({ feel = 'neutral', t = 0, clock = t, talk = 0, act, seed = 0 }) {
  const f = { ...(FEELINGS[feel] ?? {}) }, ease = 0.0 + soft(0, 0.3, t), b = (clock * 0.29 + seed * 0.37) % 1;
  for (const k of ['smile', 'inner', 'outer', 'wide', 'under', 'open', 'lid']) if (f[k]) f[k] *= ease;
  if (b > 0.962 && (f.lid ?? 0) < 0.8) f.lid = max(f.lid ?? 0, sin(((b - 0.962) / 0.038) * PI) * 1.15);
  if (act === 'sleep') f.lid = 1;
  if (act === 'cough' || act === 'sneeze') { f.lid = max(f.lid ?? 0, 0.8); f.open = 0.35; }
  if (talk) { f.open = max((f.open ?? 0) * 0.5, talk); f.round = 0.35 + 0.65 * abs(sin(clock * 5.3)); } else if (act !== 'sleep') f.open = f.open ?? 0;
  return f;
}

/** Draws a moment. Returns { w, h, data, x, y }: x and y are where the point between the feet is in the picture. */
export function draw(p, st, k = 1) {
  const pose = move(p, st), pad = p.h * 0.36, w = ceil((p.w + pad * 2) * k), h = ceil((p.h + pad * 1.1) * k), out = { w, h, data: new Uint8ClampedArray(w * h * 4) }, ox = pad * k, oy = pad * k, { parts, info } = p, j = info.joints, feet = at(...j.foot, 0.5);
  if (info.face) express(p, faceNow(st), st.clock ?? st.t ?? 0);
  const squash = pose.skirt && info.hem ? [(j.hip[0][1] + j.hip[1][1]) / 2, 1 - 0.5 * pose.skirt] : null;
  for (const n of [0, 1]) if (parts[`leg${n}`]) lay(out, parts[`leg${n}`], pose.legs[n].m, k, ox, oy);
  if (parts.body) lay(out, parts.body, pose.body, k, ox, oy, squash);
  for (const n of [0, 1]) if (parts[`arm${n}`]) lay(out, parts[`arm${n}`], pose.arms[n].m, k, ox, oy);
  return { ...out, x: ox + feet[0] * k, y: oy + info.floor * k, pose };
}
