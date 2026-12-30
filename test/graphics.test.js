// The graphics card on Windows. The cards here are pretend; what really runs on one is shown by windows\Check.cmd.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
process.env.CF_NO_DOTENV = '1';
const { again, allowed, cards, drawn, onCard, preferStrongCard, readDrawnBy, realCards, voiceEnv } = await import('../src/graphics.js');
const { at } = await import('../src/config.js'), { voiceProgram } = await import('../src/speech.js');
const card = { ready: async () => ['NVIDIA GeForce RTX 4060'], canSave: async () => true, log: () => {} };

test('pretend cards of remote and virtual screens do not count', () => {
  assert.deepEqual(realCards('NVIDIA GeForce RTX 4060 Laptop GPU\r\nIntel(R) Iris(R) Xe Graphics\r\n'), ['NVIDIA GeForce RTX 4060 Laptop GPU', 'Intel(R) Iris(R) Xe Graphics']);
  for (const x of ['Microsoft Basic Display Adapter', 'Microsoft Remote Display Adapter', 'Red Hat VirtIO GPU DOD controller', 'Parallels Display Adapter (WDDM)', '', undefined]) assert.deepEqual(realCards(x), [], x);
  assert.deepEqual(realCards('AMD Radeon RX 7600'), ['AMD Radeon RX 7600']);
});
test('a card is used, and nothing changes without one', async () => {
  assert.deepEqual(await onCard(async (c) => c, card), { draw: true, save: true, failed: false });
  assert.deepEqual(await onCard(async (c) => c, { ...card, ready: async () => [] }), { draw: false, save: false, failed: false });
  if (process.platform !== 'win32') assert.deepEqual(await cards(), []);
});
test('when the card fails, one part after the other goes to the processor, and that is remembered', async () => {
  const seen = [], said = [], log = (x) => said.push(x), work = (bad) => async (c) => { seen.push(`${c.draw ? 'draw' : ''}${c.save ? '+save' : ''}`); if (bad(c)) throw new Error('driver lost\nmore'); return 'video'; };
  assert.equal(await onCard(work((c) => c.save), { ...card, log }), 'video'); assert.deepEqual(seen.splice(0), ['draw+save', 'draw']); assert.match(said[0], /could not save the video.*driver lost$/);
  assert.equal(await onCard(work((c) => c.draw), { ...card, log }), 'video'); assert.deepEqual(seen.splice(0), ['draw', '']); assert.match(said[1], /could not draw/);
  assert.deepEqual(await onCard(async (c) => c, card), { draw: false, save: false, failed: true }); again();
});
test('a fault that is not about the card is told, and the card stays in use', async () => {
  await assert.rejects(onCard(async () => { throw new Error('disk is full'); }, card), /disk is full/);
  assert.equal((await onCard(async (c) => c, card)).draw, true);
});
test('with two cards the app\'s own browser asks for the strong one, and a choice already made stays', async () => {
  const calls = [], reg = (known) => async (...a) => { calls.push(a); if (a[0] === 'query' && !known) throw new Error('not there'); };
  assert.equal(await preferStrongCard('C:\\x\\chrome.exe', { all: ['a'], reg: reg(false) }), false); assert.equal(calls.length, 0);
  assert.equal(await preferStrongCard('C:\\x\\chrome.exe', { all: ['a', 'b'], reg: reg(true) }), true); assert.deepEqual(calls.map((c) => c[0]), ['query']);
  await preferStrongCard('C:\\x\\chrome.exe', { all: ['a', 'b'], reg: reg(false) }); assert.equal(calls.at(-1)[0], 'add'); assert.ok(calls.at(-1).includes('C:\\x\\chrome.exe') && calls.at(-1).includes('GpuPreference=2;'));
});
test('GRAPHICS_CARD=off switches it off everywhere', () => {
  assert.ok(allowed()); assert.deepEqual(voiceEnv(), {}); process.env.GRAPHICS_CARD = 'off';
  try { assert.ok(!allowed()); assert.equal(voiceEnv().CUDA_VISIBLE_DEVICES, '-1'); } finally { delete process.env.GRAPHICS_CARD; }
});
test('what draws the 3D is read from the browser', () => {
  readDrawnBy({ text: 'something else' }); assert.equal(drawn.by, null); readDrawnBy({ text: 'drawn by ANGLE (NVIDIA)' }); assert.equal(drawn.by, 'ANGLE (NVIDIA)'); drawn.by = null;
});
const python = [voiceProgram().python, 'python3', 'python'].find((p) => spawnSync(p, ['--version']).status === 0);
test('a voice goes to a card that really works, else to the processor', { skip: !python }, () => {
  const code = `
import sys; sys.path.insert(0, ${JSON.stringify(at('speech'))})
from device import pick
class M:
    def __matmul__(s, o): return s
    def sum(s): return 1.0
    def abs(s): return s
def fake(there=True, free=8, broken=False, mps=False):
    class T:
        class backends:
            class mps_: pass
        class cuda:
            is_available = staticmethod(lambda: there)
            mem_get_info = staticmethod(lambda: (free * 1e9, 8e9))
        class fft: rfft = staticmethod(lambda a: a)
        @staticmethod
        def ones(*a, device):
            if broken: raise RuntimeError("no kernel image is available")
            return M()
    T.backends.mps = type("m", (), {"is_available": staticmethod(lambda: mps)})
    return T
print(pick(fake()), pick(fake(there=False)), pick(fake(free=1)), pick(fake(broken=True)), pick(fake(mps=True)))`;
  const r = spawnSync(python, ['-c', code], { encoding: 'utf8' }); assert.equal(r.stdout.trim(), 'cuda cpu cpu cpu mps', r.stderr); assert.match(r.stderr, /no kernel image/);
});
test('Voice.cmd asks for the torch made for the card', () => {
  const s = fs.readFileSync(path.join(at('src'), 'voice-pack.js'), 'utf8'); assert.match(s, /'torch==2\.16\.0\+cu132'/);
});
