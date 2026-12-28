// Works out a character from one picture: what is background, where the joints and the face are, and the colours it wears.
import { hex } from '../render/puppet.js';

const { min, max, abs, hypot, round, floor } = Math;
const mid = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const dist = (d, i, c) => abs(d[i] - c[0]) + abs(d[i + 1] - c[1]) + abs(d[i + 2] - c[2]);
const tint = (r, g, b) => { const s = r + g + b + 24; return [r / s, g / s]; }; // colour without its brightness

/** Clears the background. mask: one byte a pixel from this computer's picture tool, when it has one. */
export function clearBack({ w, h, data }, mask = null) {
  const n = w * h, a = new Uint8Array(n);
  let clear = 0; for (let i = 0; i < n; i += 7) if (data[i * 4 + 3] < 30) clear++;
  if (clear * 7 > n * 0.04) for (let i = 0; i < n; i++) a[i] = data[i * 4 + 3];
  else if (mask) for (let i = 0; i < n; i++) a[i] = mask[i] > 140 ? 255 : 0;
  else {
    const rim = []; for (let x = 0; x < w; x += 3) rim.push(x, (h - 1) * w + x); for (let y = 0; y < h; y += 3) rim.push(y * w, y * w + w - 1);
    const back = [0, 1, 2].map((k) => mid(rim.map((i) => data[i * 4 + k]))), same = rim.filter((i) => dist(data, i * 4, back) < 60).length;
    if (same < rim.length * 0.7) throw new Error('The background is too busy to remove. Use a picture with a plain background, or a PNG with no background.');
    a.fill(255); const go = []; const bt = tint(...back), lum = back[0] + back[1] + back[2];
    const isBack = (i) => { const p = i * 4; if (dist(data, p, back) < 54) return true; const s = data[p] + data[p + 1] + data[p + 2]; if (s > lum || s < lum * 0.62) return false; const q = tint(data[p], data[p + 1], data[p + 2]); return abs(q[0] - bt[0]) + abs(q[1] - bt[1]) < 0.016; }; // a soft shadow on the floor goes too
    for (const i of rim) if (a[i] && isBack(i)) { a[i] = 0; go.push(i); }
    while (go.length) { const i = go.pop(), x = i % w; for (const o of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (o >= 0 && o < n && a[o] && isBack(o) && dist(data, o * 4, [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]) < 40) { a[o] = 0; go.push(o); } }
  }
  // The picture tool may keep a scrap of the shadow between the feet. On a plain background it is easy to tell.
  if (mask) {
    const at = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], back = at(w * 3 + 3), bt = tint(...back), lum = back[0] + back[1] + back[2]; let y1 = 0; for (let i = n - 1; i >= 0; i--) if (a[i]) { y1 = floor(i / w); break; }
    if ([w * 4 - 4, (h >> 1) * w + 3, (h >> 1) * w + w - 4].every((i) => dist(data, i * 4, back) < 40)) for (let y = floor(y1 * 0.9); y <= y1; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!a[i]) continue; const p = at(i), s = p[0] + p[1] + p[2], q = tint(...p); if (s > lum * 0.72 && s < lum * 1.04 && abs(q[0] - bt[0]) + abs(q[1] - bt[1]) < 0.02) a[i] = 0; }
  }
  // Only the largest piece, then one pixel off the edge so no old background shows.
  const seen = new Int32Array(n), sizes = [0]; let id = 0;
  for (let i = 0; i < n; i++) if (a[i] > 20 && !seen[i]) { id++; let c = 0; const go = [i]; seen[i] = id; while (go.length) { const q = go.pop(), x = q % w; c++; for (const o of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (o >= 0 && o < n && a[o] > 20 && !seen[o]) { seen[o] = id; go.push(o); } } sizes.push(c); }
  const big = sizes.indexOf(max(...sizes)); if (!big || sizes[big] < n * 0.02) throw new Error('No character was found in that picture. Use one with the whole character on a plain background.');
  const out = new Uint8ClampedArray(n * 4), inside = (i) => seen[i] === big && a[i] > 200;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (seen[i] !== big) continue;
    let c = 0, m = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (x + u < 0 || x + u >= w || y + v < 0 || y + v >= h) { m++; c++; continue; } m++; if (inside(i + v * w + u)) c++; }
    const al = clear * 7 > n * 0.04 ? a[i] : inside(i) ? max(0, min(1, (c / m - 0.45) / 0.5)) * 255 : 0; if (al < 8) continue;
    let p = i; if (c < m) { let best = 1e9; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const X = x + u, Y = y + v, o = Y * w + X; if (X < 3 || X >= w - 3 || Y < 3 || Y >= h - 3 || !inside(o) || !inside(o - 2) || !inside(o + 2) || !inside(o - 2 * w) || !inside(o + 2 * w)) continue; const d = u * u + v * v; if (d < best) { best = d; p = o; } } }
    out[i * 4] = data[p * 4]; out[i * 4 + 1] = data[p * 4 + 1]; out[i * 4 + 2] = data[p * 4 + 2]; out[i * 4 + 3] = al;
  }
  return { w, h, data: out };
}
/** The box around everything that is not clear. */
export function box({ w, h, data }) { let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 40) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } return [x0, y0, x1, y1]; }

/** The colour most of these pixels have. */
function main(img, test, y0, y1, x0 = 0, x1 = img.w, step = 2) {
  const { w, data } = img, bins = new Map();
  for (let y = max(0, floor(y0)); y < min(img.h, y1); y += step) for (let x = max(0, floor(x0)); x < min(w, x1); x += step) { const i = (y * w + x) * 4; if (data[i + 3] < 200) continue; const p = [data[i], data[i + 1], data[i + 2]]; if (!test(p, x, y)) continue; const [a, b] = tint(...p), l = p[0] + p[1] + p[2], k = `${round(a * 26)},${round(b * 26)},${round(l / 120)}`, q = bins.get(k) ?? { n: 0, s: [0, 0, 0] }; q.n++; for (let c = 0; c < 3; c++) q.s[c] += p[c]; bins.set(k, q); }
  const best = [...bins.values()].sort((a, b) => b.n - a.n)[0]; return best && best.n > 20 ? best.s.map((v) => round(v / best.n)) : null;
}
const runs = (img, y, x0 = 0, x1 = img.w, least = 4) => { const out = []; let from = -1; y = round(max(0, min(img.h - 1, y))); for (let x = x0; x <= x1; x++) { const on = x < x1 && img.data[(y * img.w + x) * 4 + 3] > 110; if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from >= least) out.push([from, x - 1]); from = -1; } } return out; };

/** Eyes, eyebrows and mouth: the parts of the face that are not skin. */
export function findFace(img, chinY, headBox) {
  const { w, data } = img, [hx0, hy0, hx1] = headBox, hw = hx1 - hx0, cx = (hx0 + hx1) / 2, hh = chinY - hy0;
  const skin = main(img, () => true, hy0 + hh * 0.42, chinY - hh * 0.06, cx - hw * 0.28, cx + hw * 0.28); if (!skin) return null;
  const st = tint(...skin), sl = skin[0] + skin[1] + skin[2], X0 = floor(hx0), Y0 = floor(hy0), W = hx1 - X0 + 1, H = floor(chinY) - Y0 + 1, off = new Uint8Array(W * H), id = new Int32Array(W * H), list = [];
  // Each point is compared with the skin around it, because a round cheek is lighter on one side than the other.
  const S = W + 1, sums = [0, 1, 2, 3].map(() => new Float64Array(S * (H + 1))), R = max(6, round(hw * 0.13));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y + Y0) * w + x + X0) * 4, [a, b] = tint(data[i], data[i + 1], data[i + 2]), l = data[i] + data[i + 1] + data[i + 2], like = data[i + 3] >= 200 && abs(a - st[0]) + abs(b - st[1]) < 0.1 && l > sl * 0.4; [1, a, b, l].forEach((v, k) => { const q = sums[k], o = (y + 1) * S + x + 1; q[o] = (like ? v : 0) + q[o - 1] + q[o - S] - q[o - S - 1]; }); }
  const around = (k, x, y) => { const x0 = max(0, x - R), x1 = min(W, x + R + 1), y0 = max(0, y - R), y1 = min(H, y + R + 1), q = sums[k]; return q[y1 * S + x1] - q[y0 * S + x1] - q[y1 * S + x0] + q[y0 * S + x0]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y + Y0) * w + x + X0) * 4; if (data[i + 3] < 200) continue; const [a, b] = tint(data[i], data[i + 1], data[i + 2]), l = data[i] + data[i + 1] + data[i + 2], m = around(0, x, y), few = m < R * R * 0.4, ref = few ? [...st, sl] : [1, 2, 3].map((k) => around(k, x, y) / m); if (abs(a - ref[0]) + abs(b - ref[1]) > 0.048 || l < ref[2] * 0.58) off[y * W + x] = 1; }
  for (let s = 0; s < W * H; s++) if (off[s] && !id[s]) { const go = [s]; id[s] = list.length + 1; const c = { id0: list.length + 1, n: 0, x0: W, x1: 0, y0: H, y1: 0, rgb: [0, 0, 0] }; while (go.length) { const i = go.pop(), x = i % W, y = (i / W) | 0, p = ((y + Y0) * w + x + X0) * 4; c.n++; c.x0 = min(c.x0, x); c.x1 = max(c.x1, x); c.y0 = min(c.y0, y); c.y1 = max(c.y1, y); for (let k = 0; k < 3; k++) c.rgb[k] += data[p + k]; for (const o of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (o >= 0 && o < W * H && off[o] && !id[o]) { id[o] = c.id = list.length + 1; go.push(o); } } list.push(c); }
  const all = list.filter((c) => c.n > hw * hw * 0.0006).map((c) => ({ n: c.n, x: X0 + (c.x0 + c.x1) / 2, y: Y0 + (c.y0 + c.y1) / 2, w: c.x1 - c.x0 + 1, h: c.y1 - c.y0 + 1, rgb: c.rgb.map((v) => v / c.n), id: c.id0 })).filter((c) => c.w < hw * 0.62 && c.h < hh * 0.4);
  let pair = null, best = 0;
  for (const a of all) for (const b of all) { if (a.x >= b.x) continue; const gap = b.x - a.x, size = min(a.n, b.n) / max(a.n, b.n), level = abs(a.y - b.y) / gap, off2 = abs((a.x + b.x) / 2 - cx) / hw, tall = (a.h / a.w + b.h / b.w) / 2; if (gap < hw * 0.14 || gap > hw * 0.75 || level > 0.25 || size < 0.4 || off2 > 0.2 || tall < 0.42 || (a.y - hy0) / hh > 0.78 || a.w > hw * 0.3 || b.w > hw * 0.3 || a.x - a.w / 2 < hx0 + hw * 0.03 || b.x + b.w / 2 > hx1 - hw * 0.03) continue; const score = size * (1 - level * 2) * (1 - off2 * 2) * Math.sqrt(a.n + b.n) * min(1, tall * 1.3) * ((a.y - hy0) / hh > 0.25 ? 1 : 0.3); if (score > best) { best = score; pair = [a, b]; } }
  const gap = pair ? pair[1].x - pair[0].x : hw * 0.4, ey = pair ? (pair[0].y + pair[1].y) / 2 : hy0 + hh * 0.56, ex = pair ? (pair[0].x + pair[1].x) / 2 : cx, eyes = pair ? pair.map(({ x, y, w: a, h: b }) => ({ x, y, w: a, h: b })) : [-1, 1].map((k) => ({ x: ex + (k * gap) / 2, y: ey, w: hw * 0.16, h: hw * 0.16 }));
  const eh = (eyes[0].h + eyes[1].h) / 2, brow = (k) => { const e = eyes[k], c = all.filter((q) => q.y < e.y - eh * 0.45 && q.y > e.y - eh * 0.5 - gap * 0.75 && abs(q.x - e.x) < gap * 0.35 && q.w > q.h * 1.3 && q.w < gap * 0.95).sort((a, b) => b.n - a.n)[0]; return c ? { x: c.x, y: c.y, w: c.w, h: c.h, found: true } : { x: e.x, y: e.y - eh * 0.5 - gap * 0.2, w: gap * 0.45, h: gap * 0.08 }; };
  const under = all.filter((q) => q.y > ey + eh * 0.5 + gap * 0.12 && q.y < chinY - hh * 0.03 && abs(q.x - ex) < gap * 0.4 && q.w > gap * 0.22 && q.w > q.h * 1.1), red = (q) => q.rgb[0] - (q.rgb[1] + q.rgb[2]) / 2, white = (q) => q.rgb[0] + q.rgb[1] + q.rgb[2] > sl * 1.12 && red(q) < 40, lips = under.sort((a, b) => white(a) - white(b) || (red(b) > 30 ? 1 : 0) - (red(a) > 30 ? 1 : 0) || b.w - a.w)[0]; // a white moustache is not a mouth
  // A lip in two colours is found in pieces: those side by side are one mouth.
  if (lips) { const more = under.filter((q) => abs(q.y - lips.y) < gap * 0.13 && !white(q)).concat(all.filter((q) => q !== lips && !under.includes(q) && abs(q.y - lips.y) < gap * 0.13 && abs(q.x - lips.x) < gap * 0.55 && !white(q) && q.n > lips.n * 0.12)); const x0 = min(...more.map((q) => q.x - q.w / 2)), x1 = max(...more.map((q) => q.x + q.w / 2)), y0 = min(...more.map((q) => q.y - q.h / 2)), y1 = max(...more.map((q) => q.y + q.h / 2)); Object.assign(lips, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, ids: more.map((q) => q.id) });
    // How much the closed lips curve: the middle against the corners
    const row = [[], []]; for (let y = floor(y0 - Y0); y <= y1 - Y0; y++) for (let x = floor(x0 - X0); x <= x1 - X0; x++) if (lips.ids.includes(id[y * W + x])) { const u = abs(x + X0 - lips.x) / (lips.w / 2); if (u < 0.2) row[0].push(y + Y0); else if (u > 0.75) row[1].push(y + Y0); }
    if (row[0].length && row[1].length) { const m = row.map((r) => r.reduce((a, b) => a + b, 0) / r.length); lips.thick = max(...row[0]) - min(...row[0]) + 1; if (lips.thick <= lips.w * 0.15) lips.y = m[0]; lips.curve = max(-0.4, min(0.4, (m[0] - m[1]) / lips.w / 0.78)) * lips.w; } }
  const mouth = lips ? { x: lips.x, y: lips.y, w: max(lips.w, gap * 0.42), h: lips.h, curve: lips.curve ?? 0, thick: lips.thick ?? 0 } : { x: ex, y: ey + (chinY - ey) * 0.58, w: gap * 0.6, h: gap * 0.1 };
  const darkest = main(img, (p) => p[0] + p[1] + p[2] < min(230, sl * 0.45), eyes[0].y - eh, eyes[0].y + eh, eyes[0].x - eyes[0].w, eyes[0].x + eyes[0].w, 1);
  return { skin, eyes, brows: [brow(0), brow(1)], mouth, dark: (darkest ?? skin).map((v) => round(v * (darkest ? 0.8 : 0.3))), sure: { eyes: Boolean(pair), mouth: Boolean(lips) } };
}

/** Everything the puppet needs. img is cut out, with the figure touching all four edges. */
export function study(img) {
  const { w, h } = img, sum = (r) => r.reduce((n, [a, b]) => n + b - a + 1, 0), notes = [];
  // The middle of the body is the middle of the head.
  const headTop = runs(img, h * 0.12), cx0 = headTop.length ? (min(...headTop.map((r) => r[0])) + max(...headTop.map((r) => r[1]))) / 2 : w / 2;
  const central = (y) => { const r = runs(img, y); return r.find(([a, b]) => a <= cx0 && b >= cx0) ?? r.sort((a, b) => b[1] - b[0] - a[1] + a[0])[0] ?? [cx0, cx0]; };
  // Neck: where the skin of the face gets narrow. Hair may hide it from the outline.
  const skin = main(img, () => true, h * 0.13, h * 0.3, cx0 - w * 0.09, cx0 + w * 0.09) ?? [200, 150, 120], st = tint(...skin), sl = skin[0] + skin[1] + skin[2];
  const face = (y, dark = 0.38) => { const [a, b] = central(y); let x0 = -1, x1 = -1, n = 0; for (let x = a; x <= b; x++) { const i = (round(y) * w + x) * 4, p = [img.data[i], img.data[i + 1], img.data[i + 2]], q = tint(...p); const l = (p[0] + p[1] + p[2]) / sl, off = abs(q[0] - st[0]) + abs(q[1] - st[1]); if (l > dark && (off < 0.075 || (dark < 0.3 && q[0] > st[0] - 0.02 && off < 0.075 + 0.14 * (1 - l)))) { if (x0 < 0) x0 = x; x1 = x; n++; } } return n > 3 && n > (x1 - x0) * 0.3 ? x1 - x0 + 1 : 0; };
  const outline = (y) => { const [a, b] = central(y); return b - a + 1; };
  let chin = 0, neck = 0;
  const wide = { w: 0, y: 0 }; for (let y = h * 0.08; y < h * 0.62; y += 2) { const f = face(y); if (f > wide.w) { wide.w = f; wide.y = y; } if (wide.w > w * 0.1 && f < wide.w * 0.55 && y > wide.y + 6) { neck = y; break; } }
  if (!neck) { let least = 1e9; for (let y = h * 0.16; y < h * 0.6; y += 2) { const o = outline(y); if (o < least * 0.98) { least = o; neck = y; } } notes.push('neck'); }
  // The outline of a big-headed figure is narrowest at the neck, which is surer than the skin.
  { let least = outline(neck), at = neck; for (let y = neck - h * 0.05; y < neck + h * 0.07; y += 2) if (outline(y) < least * 0.9) { least = outline(y); at = y; } if (least < wide.w * 0.75) neck = at; }
  // A chin in shadow still gets narrower below: go on until it is as narrow as the neck.
  { const w0 = face(neck, 0.17); if (w0) { let y = neck, at = neck, least = w0; while ((y += 2) < neck + h * 0.075) { const f = face(y, 0.17); if (!f || f > least * 1.15) break; if (f < least * 0.97) { least = f; at = y; } } neck = at; } }
  chin = neck - h * 0.004; let base = neck; for (let y = neck; y < neck + h * 0.09; y += 2) { base = y; if (outline(y) > outline(neck) * 1.5 && !face(y)) break; }
  if (base >= neck + h * 0.085) base = neck + h * 0.03;
  const hb = [w, 0, 0, neck]; for (let y = h * 0.02; y < neck - h * 0.02; y += 3) for (const [a, b] of runs(img, y)) { hb[0] = min(hb[0], a); hb[2] = max(hb[2], b); }
  const found = findFace(img, chin, [max(0, hb[0]), 0, min(w - 1, hb[2])]), cx = found?.sure.eyes ? (found.eyes[0].x + found.eyes[1].x) / 2 : cx0;
  // Legs, from the floor up: the highest row where they are still apart
    let crotch = 0; for (let y = h * 0.95; y > base + (h - base) * 0.38; y -= 2) { const r = runs(img, y, 0, w, w * 0.02), l = r.filter(([a, b]) => (a + b) / 2 < cx0), q = r.filter(([a, b]) => (a + b) / 2 >= cx0), at = r.find(([a, b]) => a < cx0 - 2 && b > cx0 + 2); if (l.length && q.length && !at) crotch = y; else if (crotch && crotch - y > h * 0.015) break; }
  if (!crotch) { crotch = base + (h - base) * 0.62; notes.push('legs'); }
  const legsAt = (y) => { const r = runs(img, y, 0, w, w * 0.02), l = r.filter(([a, b]) => (a + b) / 2 < cx0).at(-1), q = r.filter(([a, b]) => (a + b) / 2 >= cx0)[0]; return l && q && l !== q ? [l, q] : null; };
  const top = legsAt(crotch + h * 0.012) ?? [[cx0 - w * 0.12, cx0 - 2], [cx0 + 2, cx0 + w * 0.12]], above = central(crotch - h * 0.02), legW = (top[0][1] - top[0][0] + top[1][1] - top[1][0]) / 2, long = h - base;
  const tone = (x, y) => { const i = (round(min(h - 1, y)) * w + round(x)) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
  // Trousers have one colour above and below the split. A skirt or a long shirt ends there.
  const change = mid([0, 1].flatMap((k) => [0.3, 0.5, 0.7].map((f) => { const x = top[k][0] + (top[k][1] - top[k][0]) * f, a = tone(x, crotch - h * 0.025), b = tone(x, crotch + h * 0.035); return abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]); })));
  const hem = change > 70 || above[1] - above[0] > (top[1][1] - top[0][0]) * 1.25 ? crotch : 0;
  const hipY = hem ? base + long * 0.46 : crotch - legW * 0.35, footY = h * 0.955, foot = (legsAt(h * 0.93) ?? top).map(([a, b]) => [(a + b) / 2, footY]), hipX = [top[0], top[1]].map(([a, b]) => (a + b) / 2);
  const hip = hipX.map((x, k) => [hem ? x + (cx0 - x) * 0.12 : x, hipY]), knee = hip.map((p, k) => { const y = (p[1] + footY) / 2, r = legsAt(y); return [r && !hem ? (r[k][0] + r[k][1]) / 2 : (p[0] + foot[k][0]) / 2, y]; });
  // Arms: a gap between arm and body shows where the armpit is
  const shoulderBand = base + long * 0.03, bodyW = (() => { const l = []; for (let y = base + long * 0.2; y < base + long * 0.42; y += 3) l.push(outline(y)); return mid(l); })();
  const shoulder = [], elbow = [], hand = [], radii = [], lost = [false, false], out = [false, false];
  for (const k of [0, 1]) {
    const q = k ? 1 : -1, trunk = (y) => { if (y < crotch - h * 0.02) return central(y); const l = legsAt(y); return l ? [l[0][0], l[1][1]] : [top[0][0], top[1][1]]; }, side = (y) => { const r = runs(img, y, 0, w, 3), c = trunk(y), o = r.filter(([a, b]) => (k ? a > c[1] : b < c[0])); return o.length ? (k ? o.reduce((x, v) => (v[0] < x[0] ? v : x)) : o.reduce((x, v) => (v[1] > x[1] ? v : x))) : null; };
    let pit = 0, end = 0, miss = 0; for (let y = base + long * 0.05; y < h * 0.9; y += 1) { if (side(y)) { if (!pit) pit = y; end = y; miss = 0; } else if (pit && ++miss > h * 0.012) { if (end - pit > long * 0.08) break; pit = 0; } }
    const spread = (() => { for (let y = base; y < base + long * 0.22; y += 2) { const c = central(y); if ((k ? c[1] - cx0 : cx0 - c[0]) > bodyW * 0.95) return c[k]; } return 0; })();
    if (spread && !(pit && end - pit > long * 0.12)) { // arms out to the side, or up
      const cols = (x) => { let a = -1, b = -1; for (let y = 0; y < h * 0.8; y++) if (img.data[(y * w + round(x)) * 4 + 3] > 110) { if (a < 0) a = y; b = y; } return (a + b) / 2; }, tip = k ? max(...runs(img, shoulderBand).map((r) => r[1]), spread) : min(...runs(img, shoulderBand).map((r) => r[0]), spread), S = [cx0 + q * bodyW * 0.42, shoulderBand + long * 0.03], D = [tip - q * w * 0.03, cols(tip - q * w * 0.03)];
      out[k] = true; shoulder[k] = S; hand[k] = D; elbow[k] = [(S[0] + D[0]) / 2, cols((S[0] + D[0]) / 2)]; radii.push(long * 0.045);
    } else if (pit && end - pit > long * 0.08) {
      const mids = []; for (let y = pit; y <= end; y += 2) { const r = side(y); if (r) mids.push([(r[0] + r[1]) / 2, y, r[1] - r[0] + 1]); }
      const r = mid(mids.slice(floor(mids.length * 0.15), floor(mids.length * 0.6) + 1).map((m) => m[2])) / 2, a = mids[floor(mids.length * 0.08)], b = mids[floor(mids.length * 0.4)], slope = (b[0] - a[0]) / max(1, b[1] - a[1]);
      let y = pit; while (y > base + r * 0.7 && img.data[(round(y - r * 1.1) * w + round(max(0, min(w - 1, a[0] - slope * (a[1] - y))))) * 4 + 3] > 110) y -= 2;
      const S = [a[0] - slope * (a[1] - y) - q * r * 0.15, y + r * 0.1], D = [mid(mids.slice(-max(3, floor(mids.length * 0.12))).map((m) => m[0])), end - r * 0.7], ey = (S[1] + D[1]) / 2, e = mids.reduce((x, m) => (abs(m[1] - ey) < abs(x[1] - ey) ? m : x));
      shoulder[k] = S; hand[k] = D; elbow[k] = e[1] - ey > r ? [(S[0] + e[0]) / 2, ey] : [e[0], ey]; radii.push(r);
    } else { notes.push('arms'); lost[k] = true; const r = long * 0.05, x = cx0 + q * (bodyW / 2 - r); shoulder[k] = [cx0 + q * (bodyW / 2 - r * 1.1), base + long * 0.09]; elbow[k] = [x, base + long * 0.26]; hand[k] = [x, base + long * 0.42]; radii.push(r); }
  }
  // One arm that could not be read is taken to mirror the other.
  if (notes.filter((x) => x === 'arms').length === 1) { const good = lost[0] ? 1 : 0, flip = ([x, y]) => [2 * cx0 - x, y]; for (const l of [shoulder, elbow, hand]) l[1 - good] = flip(l[good]); }
  // Two hanging arms are the same length: the one that was read better helps the other.
  if (!notes.includes('arms') && !out[0] && !out[1]) {
    const y = (shoulder[0][1] + shoulder[1][1]) / 2; if (abs(shoulder[0][1] - shoulder[1][1]) < long * 0.09) for (const k of [0, 1]) shoulder[k][1] = y;
    const k = hand[0][1] < hand[1][1] ? 0 : 1, gap = hand[1 - k][1] - hand[k][1], flip = ([x, y2]) => [2 * cx0 - x, y2], to = flip(hand[1 - k]), solid = ([x, y2]) => x >= 0 && x < w && img.data[(round(y2) * w + round(x)) * 4 + 3] > 110;
    if (gap > long * 0.02 && gap < long * 0.16 && abs(to[0] - hand[k][0]) < w * 0.09 && solid(to)) { hand[k] = to; elbow[k] = flip(elbow[1 - k]); }
  }
  const armR = max(6, mid(radii)), legR = max(8, legW / 2), joints = { chin: [cx, chin], neck: [cx, (chin + base) / 2], shoulder, elbow, hand, hip, knee, foot };
  const body = [cx0 - bodyW * 0.32, cx0 + bodyW * 0.32], notSkin = (p) => { const q = tint(...p); return !(abs(q[0] - st[0]) + abs(q[1] - st[1]) < 0.035 && p[0] + p[1] + p[2] > sl * 0.4); };
  const topC = main(img, notSkin, base + long * 0.06, base + long * 0.36, ...body) ?? main(img, () => true, base + long * 0.06, base + long * 0.36, ...body), onLeg = (p, x) => notSkin(p) && top.some(([a, b]) => x >= a && x <= b);
  // Where the top ends and the trousers or skirt begin
  const isTop = (p) => { const a = tint(...p), b = tint(...topC); return abs(a[0] - b[0]) + abs(a[1] - b[1]) < 0.05 && abs(p[0] + p[1] + p[2] - topC[0] - topC[1] - topC[2]) < 260; };
  let waist = 0; for (let y = base + long * 0.25; y < h * 0.95; y += 2) { const i = (round(y) * w + round(cx0 - bodyW * 0.18)) * 4, i2 = (round(y) * w + round(cx0 + bodyW * 0.18)) * 4, t = [i, i2].filter((o) => img.data[o + 3] > 200); if (t.length && t.every((o) => !isTop([img.data[o], img.data[o + 1], img.data[o + 2]]))) { waist = y; break; } }
  waist ||= hem || crotch;
  const bottomC = main(img, notSkin, waist + h * 0.015, max(hem, waist) + (h * 0.9 - max(hem, waist)) * 0.7, cx0 - bodyW, cx0 + bodyW) ?? topC;
  return { w, h, floor: h - 2, joints, armR, legR, hem, hemWidth: hem ? above[1] - above[0] : 0, waist, head: hb.slice(0, 3).concat(chin), face: found, clothes: { top: topC, bottom: bottomC }, notes };
}
export { hex };
