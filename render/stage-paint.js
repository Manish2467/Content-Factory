// Draws the people of a story onto a canvas of 1080 by 1920. The video and the page's own preview both use this file.
import { draw } from './puppet.js';

const { min, max, sin, abs, PI } = Math;
const soft = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const FLOOR = 1236; // where feet are
/** Where everyone stands, left to right. */
export const spots = (n) => [[], [540], [318, 762], [208, 540, 872], [160, 412, 668, 920]][min(4, n)];
/** How tall a grown-up is drawn, by how many are there. */
export const tall = (n) => [0, 800, 745, 660, 560][min(4, n)];

function furniture(g, a, x, h, kind) {
  if (kind === 'sit') {
    g.fillStyle = '#8a5a34'; const w = h * 0.36, top = FLOOR - h * a.legs * 0.62;
    for (const q of [-1, 1]) g.fillRect(x + q * w * 0.4 - 9, top, 18, FLOOR - top);
    const s = g.createLinearGradient(0, top - 16, 0, top + 22); s.addColorStop(0, '#c98f58'); s.addColorStop(1, '#8f5d34'); g.fillStyle = s; g.beginPath(); g.roundRect(x - w / 2, top - 16, w, 38, 12); g.fill();
  } else {
    const w = h * 1.16, top = FLOOR - 120, s = g.createLinearGradient(0, top, 0, FLOOR);
    s.addColorStop(0, '#f6f3ec'); s.addColorStop(0.45, '#dcd6cb'); s.addColorStop(0.46, '#9a6a40'); s.addColorStop(1, '#6d4728'); g.fillStyle = s; g.beginPath(); g.roundRect(x - w / 2, top, w, 110, 18); g.fill();
    g.fillStyle = '#7a5030'; g.beginPath(); g.roundRect(x - w / 2 - 22, top - 130, 34, 250, 12); g.fill(); g.fillRect(x + w / 2 - 14, top - 30, 26, 150);
    const q = g.createLinearGradient(0, top - 60, 0, top + 20); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#cfd6df'); g.fillStyle = q; g.beginPath(); g.roundRect(x - w / 2 + 16, top - 48, h * 0.26, 62, 26); g.fill();
  }
}

/** Draws everyone at one moment. of: gives the ready character for an actor. fine: less than 1 draws them smaller first, which is quicker. */
export function paint(g, v, t, seconds, loud, still, of, fine = 1) {
  g.clearRect(0, 0, 1080, 1920);
  const list = v.actors, n = v.count ?? list.length, H = tall(n), places = spots(n);
  const abed = n > 1 && list.some((a) => a.act === 'sleep'), last = (a) => (a.act === 'sleep' ? -1 : a.say ? 1 : 0); let up1 = 0; // someone asleep is behind the others, who stand at the sides
  for (const [i, a] of [...list.entries()].sort((p, q) => last(p[1]) - last(q[1]))) {
    const c = of(a.puppet); if (!c) continue;
    const size = a.puppet.size ?? 1, h = H * size, k = h / c.h, at = a.spot ?? i, home = abed && a.act !== 'sleep' ? (up1++ % 2 ? 960 : 130) : places[min(at, places.length - 1)], side = home < 540 ? -1 : 1, near = n === 1 ? 1 : home < 540 ? 1 : 0;
    let x = home, act = a.act ?? 'idle', local = still ? 1.4 : a.hold ? t + 9 : t;
    const lying = act === 'sleep', span = min(1.3, seconds * 0.6);
    if (a.comes && !still && t < span) { x = home + side * (1 - soft(0, 1, t / span) * 0.5 - (t / span) * 0.5) * 560; act = 'walk'; } else if (a.comes && !still) local = t - span;
    if (a.goes && !still && t > seconds - span) { const u = (t - seconds + span) / span; x = home + side * u * 640; act = 'walk'; local = t - seconds + span; }
    const seat = a.seat && act !== 'walk', talk = a.say ? (loud === null ? 0.35 + 0.35 * abs(sin(t * 9)) : loud) : 0;
    const go = still || act !== 'walk' ? 0 : a.comes && t < span ? -side : a.goes ? side : 0, d = (c.draw ? (...x) => c.draw(...x) : (...x) => draw(c, ...x))({ act, seat, ...(go && { go }), feel: a.feel ?? 'neutral', t: local, clock: t + i * 1.7 + (v.clock ?? 0), talk, near, seed: i + (v.clock ?? 0) * 0.13, still: still || a.hold }, k * fine), pic = d.pic ?? document.createElement('canvas'), q1 = fine * (d.scale ?? 1);
    if (!d.pic) { pic.width = d.w; pic.height = d.h; pic.getContext('2d').putImageData(new ImageData(d.data, d.w, d.h), 0, 0); }
    const place = (X, Y) => g.drawImage(pic, X - d.x / q1, Y - d.y / q1, d.w / q1, d.h / q1);
    const legs = (c.info.floor - c.info.joints.hip[0][1]) / c.h;
    if (lying) x = 540;
    const up = -(d.pose.A.y ?? 0), lift = max(0, -up * h), wide = h * (lying ? 0.95 : 0.36) * (1 - min(0.4, lift / h));
    const shade = g.createRadialGradient(0, 0, 0, 0, 0, wide / 2); shade.addColorStop(0, 'rgba(10,10,30,.42)'); shade.addColorStop(0.55, 'rgba(10,10,30,.25)'); shade.addColorStop(1, 'rgba(10,10,30,0)');
    g.save(); g.translate(x, FLOOR + 4); g.scale(1, 0.17); g.fillStyle = shade; g.beginPath(); g.arc(0, 0, wide / 2, 0, PI * 2); g.fill(); g.restore();
    if (act === 'sit' || seat) furniture(g, { legs }, x, h, 'sit');
    if (lying) {
      furniture(g, {}, x, h, 'bed'); g.save(); g.translate(x + h * 0.47, FLOOR - 120 - c.info.armR * k * 1.7); g.rotate(-PI / 2); place(0, 0); g.restore();
      const top = FLOOR - 128, w = h * 0.62, q = g.createLinearGradient(0, top - h * 0.17, 0, FLOOR - 60); q.addColorStop(0, '#6fa3d8'); q.addColorStop(1, '#3c6fa8'); g.fillStyle = q; const br = sin((t + (v.clock ?? 0)) * 1.6) * 3; // a blanket that breathes
      g.beginPath(); g.moveTo(x - h * 0.1, top + 40); g.bezierCurveTo(x - h * 0.12, top - h * 0.2 - br, x + h * 0.02, top - h * 0.21 - br, x + w * 0.4, top - h * 0.13); g.quadraticCurveTo(x + w * 0.9, top - h * 0.12, x + w * 0.88, top + 46); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)'; for (let z = 0; z < 3; z++) { const u = ((still ? 0.8 : t * 0.4) + z / 3) % 1; g.globalAlpha = min(1, u * 5, (1 - u) * 4); g.font = `800 ${40 + u * 34}px Mukta, sans-serif`; g.fillText('Z', x - h * 0.4 + u * 90, FLOOR - 330 - u * 170); } g.globalAlpha = 1;
    } else place(x, FLOOR);
    if (d.pose.A.puff > 0.2) { const head = [x + (c.info.joints.chin[0] - c.w / 2) * k, FLOOR - (c.h - c.info.face?.mouth.y - 0 || c.h * 0.7) * k]; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; g.lineCap = 'round'; for (let z = 0; z < 3; z++) { const u = d.pose.A.puff * 40, an = (near ? 0 : PI) + (z - 1) * 0.42; g.beginPath(); g.moveTo(head[0] + Math.cos(an) * (h * 0.16 + u), head[1] + sin(an) * (h * 0.16 + u)); g.lineTo(head[0] + Math.cos(an) * (h * 0.21 + u), head[1] + sin(an) * (h * 0.21 + u)); g.stroke(); } }
  }
}

/** The camera: everyone, or closer to the one who speaks. It always moves a little. u: how far into the moment, 0 to 1. */
export function camera(v, u, still) {
  const n = v.count ?? v.actors.length, who = v.actors.findIndex((a) => a.say), a = v.actors[who], close = v.cam === 'near' && a && a.act !== 'sleep' && !still;
  const x = close ? spots(n)[min(a.spot ?? who, n - 1)] : 540, zoom = (close ? (n > 1 ? 1.34 : 1.24) : 1) + u * 0.05, eye = FLOOR - tall(n) * (a?.puppet.size ?? 1) * 0.62;
  // Close up, the face comes to the middle, but the picture never runs out at the sides.
  const cx = max(540 / zoom, min(1080 - 540 / zoom, x)), cy = close ? eye + 200 / zoom : 960;
  return { zoom, ox: 540 - cx * zoom, oy: close ? min(0, max(1920 - 1920 * zoom, 780 - cy * zoom + 120)) : 960 - 960 * zoom };
}
