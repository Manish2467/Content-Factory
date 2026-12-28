// An endless obstacle run seen from behind, for the lower half of a split screen.
import * as T from './things.js';
import { LOOKS as L } from './things.js';
import { lava } from './dress.js';

const { sin, PI, floor, max } = Math;
const STEP = 3.1, SPEED = 4.4, N = 12, RAIN = ['#e5484d', '#f58a2c', '#f7c62f', '#3fb765', '#2f8fea', '#8a5bd6'];
const back = (i, t) => { const all = N * STEP; return ((((i * STEP - SPEED * t) % all) + all) % all) - 2 * STEP; }; // how far ahead a step is
const kind = (i) => [0, 1, 0, 2, 0, 3][i % 6], side = (i) => [0, 0.55, -0.5, 0, 0.5, -0.4][i % 6];
/** Up in the air between two steps, down on each of them. */
const hopAt = (t) => { const k = ((SPEED * t) / STEP) % 1; return k > 0.24 && k < 0.76 ? max(0, sin(((k - 0.24) / 0.52) * PI)) * 0.95 : 0; };
export const RUN = { name: 'obstacle run', cam: { d: 7.4, fov: 50, at: 1.4 }, build(k) {
  for (let i = 0; i < N; i++) {
    k.sub(0, 0, 0, () => {
      const c = RAIN[i % 6], w = [2.1, 1.7, 2, 1.8, 2.2, 1.7][i % 6]; k.box(0, -0.5, 0, w, 0.5, 1.75, c, { r: 0.04 });
      if (kind(i) === 1) k.box(w / 2 - 0.2, 0, 0, 0.36, 0.55, 1.3, '#e02d2d', { r: 0.03 });
      if (kind(i) === 2) { k.cyl(-w / 2 + 0.16, 0, 0, 0.05, 0.05, 1.7, '#eef1f6').box(-w / 2 + 0.5, 1.2, 0, 0.62, 0.42, 0.04, '#ffd84a'); k.box(w / 2 - 0.16, 0, 0, 0.16, 0.9, 0.16, '#eef1f6'); }
      if (kind(i) === 3) for (const x of [-0.6, 0.6]) k.box(x, 0, 0, 0.3, 1.25, 0.3, '#ffffff', { r: 0.03 });
    }, (g, t) => { g.position.set(side(i), 0, -back(i, t)); g.visible = back(i, t) < N * STEP - 3 * STEP; });
    if (i % 2 === 0) k.sub(0, 0, 0, () => k.cyl(0, 0, -0.04, 0.26, 0.26, 0.08, '#ffcf33', { rx: PI / 2 }), (g, t) => { const z = back(i, t) + STEP / 2; g.position.set((side(i) + side((i + 1) % N)) / 2, 1.75 + sin(t * 3 + i) * 0.08, -z); g.rotation.y = t * 4; g.visible = z > 0.35; });
  }
  lava(k, (t) => SPEED * t);
  // Towers and floating islands far around, so the speed is felt.
  for (let i = 0; i < 10; i++) k.sub(0, 0, 0, () => k.box(0, -9, 0, 2.6, 8 + (i % 4) * 2.4, 2.6, ['#7cc7f5', '#f6a5c0', '#b8e27e', '#f9d56e'][i % 4]).box(0, -1 + (i % 4) * 2.4, 0, 3, 0.35, 3, '#ffffff'), (g, t) => { const all = 60, z = ((((i * 6 - SPEED * 0.6 * t) % all) + all) % all) - 6; g.position.set((i % 2 ? 1 : -1) * (6.5 + (i % 3) * 2), -2, -z); });
  k.person(L.school, 0, 0, { run: true, hopAt, lane: (t) => { const p = (SPEED * t) / STEP, i = (floor(p) + 2) % N, f = p - floor(p), s = f * f * (3 - 2 * f); return side(i) + (side((i + 1) % N) - side(i)) * s; } });
} };
