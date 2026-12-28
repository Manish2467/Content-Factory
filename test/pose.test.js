import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, pose } from '../render/pose.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const frames = Array.from({ length: 30 * 24 }, (_, i) => i / 30);

for (const act of Object.keys(ACTS)) {
  test(`${act}: arms move smoothly and like real arms`, () => {
    let last;
    for (const t of frames) {
      const p = pose(act, t, { breathe: Math.sin(t * 2.2) * 3 });
      for (const [side, key] of [[-1, 'L'], [1, 'R']]) {
        const { from, mid, end } = p[key], where = `${act} ${key} at ${t.toFixed(2)} s`;
        assert.ok([...mid, ...end].every(Number.isFinite), where);
        assert.ok(dist(from, mid) < 112, `${where}: upper arm ${dist(from, mid)}`);
        assert.ok(dist(mid, end) > 40 && dist(mid, end) < 126, `${where}: forearm ${dist(mid, end)}`);
        // Elbows stay beside the body, never in front of the face or chest.
        assert.ok(mid[0] * side > 45, `${where}: elbow over the body, ${mid[0]}`);
        const hit = Array.from({ length: 11 }, (_, i) => [mid[0] + (end[0] - mid[0]) * i / 14, mid[1] + (end[1] - mid[1]) * i / 14]).some(([x, y]) => Math.hypot(x / 62, (y + 580) / 70) < 0.85);
        assert.ok(!hit, `${where}: arm across the face`);
        if (last) {
          assert.ok(dist(end, last[key].end) < 24, `${where}: hand jumps ${dist(end, last[key].end)}`);
          assert.ok(dist(mid, last[key].mid) < 20, `${where}: elbow jumps ${dist(mid, last[key].mid)}`);
        }
      }
      last = p;
    }
  });
}

test('a new act is eased into, not jumped to', () => {
  for (const list of [[['haul', 0], ['wave', 1.5]], [['climb', 0], ['cheer', 2.9]], [['idle', 0], ['walk', 0.9], ['idle', 3.1]]]) {
    let last;
    for (const t of frames.slice(0, 180)) {
      const p = pose(list, t + 1.3, { clock: t, dir: 1 });
      if (last) for (const k of ['L', 'R']) assert.ok(dist(p[k].end, last[k].end) < 40 && dist(p[k].mid, last[k].mid) < 40, `${list} at ${t.toFixed(2)}`);
      last = p;
    }
  }
});
