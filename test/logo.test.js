import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../src/util.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-logo-'));
process.env.CF_NO_DOTENV = '1'; process.env.CF_STATE_DIR = path.join(dir, 'state'); process.env.CF_OUTPUT_DIR = path.join(dir, 'out');
const { receiveLogo, logoFile, logoOn, logoPaper, turned } = await import('../src/profiles.js');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

/** A 100x80 see-through picture with one block of colour, 40x20, away from the edges. */
const picture = async (name, colour) => { const f = path.join(dir, name); await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=black@0:s=100x80,format=rgba', '-f', 'lavfi', '-i', `color=${colour}:s=40x20,format=rgba`, '-filter_complex', '[0][1]overlay=30:30:format=auto,format=rgba', '-frames:v', '1', '-update', '1', f]); return f; };
const pixels = async (f) => { const out = `${f}.raw`; await run('ffmpeg', ['-v', 'error', '-y', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgba', out]); return fs.readFileSync(out); };

test('a see-through logo stays see-through and loses its empty edge', async () => {
  const { logo } = await receiveLogo(await picture('black.png', 'black')), { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,pix_fmt', '-of', 'csv=p=0', logoFile(logo)]);
  assert.equal(stdout.trim(), '40,20,rgba');
});
test('black letters get a white copy for dark pictures, white letters a black one for light pictures', async () => {
  const black = (await receiveLogo(await picture('b.png', 'black'))).logo, white = (await receiveLogo(await picture('w.png', 'white'))).logo;
  assert.equal(logoPaper(black), 'light'); assert.equal(logoPaper(white), 'dark');
  assert.ok((await pixels(logoOn(black, 'dark')))[0] > 240); assert.ok((await pixels(logoOn(white, 'light')))[0] < 15);
  assert.equal(logoOn(black, 'light'), logoFile(black));
});
test('colours in a logo are never changed', () => {
  const px = Buffer.from([0, 0, 0, 255, 240, 110, 30, 255, 20, 140, 140, 255]), r = turned(px);
  assert.equal(r.on, 'dark'); assert.deepEqual([...r.px.subarray(4)], [...px.subarray(4)]); assert.deepEqual([...r.px.subarray(0, 4)], [255, 255, 255, 255]);
  assert.equal(turned(px.subarray(4)), null);
});
