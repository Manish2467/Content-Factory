import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { at } from '../src/config.js';
import { plainEnv, pythonIn } from '../src/platform.js';
import { run } from '../src/util.js';

const python = pythonIn(path.join(at('.cache/voice'), 'env'));
// A made-up voice (a buzz that glides) is bent and must stay as even as it was: uneven pulses are heard as vibration.
const CHECK = `
import sys; sys.path.insert(0, sys.argv[1])
import numpy as np
from lively import lively, melody, repitch
sr = 24000; t = np.arange(sr * 2) / sr; f = 220 + 30 * np.sin(2 * np.pi * 0.7 * t); ph = 2 * np.pi * np.cumsum(f) / sr
w = (sum(np.sin(k * ph) / k for k in range(1, 12)) * 0.2).astype(np.float32)
def shake(x):
    f0 = melody(x, sr); v = 12 * np.log2(f0[f0 > 0]); return float(np.abs(np.diff(v, 2)).mean())
same = repitch(w, sr, melody(w, sr), np.ones(400)); e = lively(w, sr, 1.95, 0.3)
# the same shape everywhere; it may sit a fraction of a millisecond earlier or later
alike = min(max(np.corrcoef(w[a:a + 1200], same[a + d:a + d + 1200])[0, 1] for d in range(-24, 25)) for a in range(3000, 44000, 3000))
rng = lambda x: float(np.ptp(np.log2((g := melody(x, sr))[g > 0])))
print(len(e) == len(w), alike > 0.98, rng(e) > 1.5 * rng(w), shake(e) < 0.12)
`;
test('a livelier voice moves more, keeps its length and does not vibrate', { skip: !fs.existsSync(python) && 'the free voice is not installed' }, async () => {
  const { stdout } = await run(python, ['-c', CHECK, at('speech')], { env: plainEnv() });
  assert.equal(stdout.trim().split('\n').at(-1), 'True True True True');
});
