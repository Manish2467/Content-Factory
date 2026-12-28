// Small helpers to draw everyday things: circle, oval, box, line, bottle, fruit, legs.
export const c = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
export const e = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0z`;
export const r = (x, y, w, h, q = 6) => `M${x + q} ${y}h${w - 2 * q}q${q} 0 ${q} ${q}v${h - 2 * q}q0 ${q} ${-q} ${q}h${-(w - 2 * q)}q${-q} 0 ${-q} ${-q}v${-(h - 2 * q)}q0 ${-q} ${q} ${-q}z`;
export const l = (...p) => `M${p.map((x) => x.join(' ')).join('L')}`;
export const LEAF = '#3E9A4F', INK = '#28304A', SHINE = 'rgba(255,255,255,.38)';
export const bowl = (inside, top, color = '#E9EDF5', rim = '#C9D3E2') => [[e(0, 0, 90, 26), rim], [e(0, 0, 80, 20), inside], ...top, ['M-90 2 Q-84 78 -30 84 H30 Q84 78 90 2 Q60 28 0 28 T-90 2z', color], ['M-66 40 Q-56 64 -34 72', SHINE, 8]];
export const steam = ['M-30 -40 q-14 -16 0 -30 t0 -28 M4 -40 q-14 -16 0 -30 t0 -28 M38 -40 q-14 -16 0 -30 t0 -28', 'rgba(255,255,255,.75)', 8];
export const fruit = (color, dark, more = []) => [[c(0, 12, 74), color], ['M-52 44 Q0 98 52 44 Q30 86 0 86 T-52 44z', dark], [e(-30, -16, 15, 23), SHINE], ...more];
export const stalk = [['M0 -56 Q2 -80 12 -92', '#7A5230', 9], ['M6 -72 Q36 -104 66 -84 Q46 -56 6 -72z', LEAF]];
export const face = (y, gap = 22, s = 7) => [[c(-gap, y, s), INK], [c(gap, y, s), INK]];
export const bottle = (color, label, cap = '#E4453A') => [[r(-18, -96, 36, 26, 6), cap], ['M-16 -72 H16 V-50 Q46 -36 46 -8 V78 Q46 94 30 94 H-30 Q-46 94 -46 78 V-8 Q-46 -36 -16 -50z', color], [r(-46, 6, 92, 54, 2), label], ['M-30 -14 V-2', SHINE, 9]];
export const legs = (color, xs, y = 40, h = 50) => xs.map((x) => [r(x, y, 17, h, 7), color]);
