import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { places, pythonIn, slash, moveFile, plainEnv } from '../src/platform.js';
import { readCall } from '../src/voicematch.js';
import { startupFile } from '../src/autostart.js';
import { PARTS } from '../src/windows-copy.js';

const root = fileURLToPath(new URL('..', import.meta.url)), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('programs are looked for the Windows way on Windows', () => {
  assert.deepEqual(places('whisper-cli', { p: 'win32', PATH: 'C:\\Tools;"D:\\My Apps";' }), ['C:\\Tools\\whisper-cli.exe', 'D:\\My Apps\\whisper-cli.exe']);
  assert.equal(places('whisper-cli', { p: 'darwin', PATH: '/a:/b' })[1], '/b/whisper-cli');
  assert.equal(pythonIn('C:\\cf\\env', 'win32'), 'C:\\cf\\env\\Scripts\\python.exe'); assert.equal(pythonIn('/cf/env', 'darwin'), '/cf/env/bin/python');
  assert.equal(slash('broll\\मोमो.jpg'), 'broll/मोमो.jpg');
});
test('a file held for a moment is moved a little later, and other errors are not hidden', () => {
  let n = 0; const busy = Object.assign(new Error('held'), { code: 'EPERM' }), pause = () => {};
  moveFile('a', 'b', { pause, rename: () => { if (++n < 4) throw busy; } }); assert.equal(n, 4);
  assert.throws(() => moveFile('a', 'b', { pause, rename: () => { throw busy; } }), /held/);
  assert.throws(() => moveFile('a', 'b', { pause: () => assert.fail(), rename: () => { throw Object.assign(new Error('gone'), { code: 'ENOENT' }); } }), /gone/);
});
test('helper programs get what Windows needs and no keys', () => {
  const e = plainEnv({ Path: 'C:\\x', SystemRoot: 'C:\\Windows', OPENAI_API_KEY: 'k' }, 'win32');
  assert.equal(e.PATH, 'C:\\x'); assert.equal(e.SYSTEMROOT, 'C:\\Windows'); assert.equal(e.PYTHONUTF8, '1'); assert.ok(!JSON.stringify(e).includes('KEY') && !e.TMPDIR);
});
test('the Windows voice is asked for the language and gets every sentence with its place', () => {
  const [cmd, args, { input }] = readCall('powershell', ['Lekha', 'hi-IN'], 'C:\\a b\\v.caf', [[0, 'नमस्ते।'], [8, 'हो।']], 'win32');
  assert.equal(cmd, 'powershell'); assert.deepEqual(args.slice(-2), ['hi-IN', 'C:\\a b\\v.caf']); assert.deepEqual(JSON.parse(input).items[1], { at: 8, text: 'हो।' });
  assert.deepEqual(readCall('/bin/x', ['Lekha', 'hi-IN'], 'v.caf', [[0, 'a']], 'darwin')[1], ['Lekha', 'hi-IN', 'v.caf']);
});
test('the startup file survives spaces and percent signs, and ends when it is removed', () => {
  const f = startupFile('C:\\My 100% folder', 'C:\\Program Files\\nodejs\\node.exe');
  assert.match(f, /cd \/d "C:\\My 100%% folder"\r\n/); assert.match(f, /"C:\\Program Files\\nodejs\\node\.exe" "src\\cli\.js" start/); assert.match(f, /if exist "%~f0" goto again/);
  assert.ok(!/[^\r]\n/.test(f));
});
test('Windows files keep Windows line ends and plain letters, and every goto has its label', () => {
  for (const f of [...fs.readdirSync(path.join(root, 'windows')).map((x) => `windows/${x}`), 'tools/speech-times.ps1']) {
    const s = read(f); assert.ok(!/(?<!\r)\n/.test(s), f); assert.ok(/^[\x00-\x7f]*$/.test(s), f);
    if (f.endsWith('.cmd')) for (const [, l] of s.matchAll(/goto (\w+)/g)) assert.ok(s.includes(`\r\n:${l}\r\n`), `${f}: ${l}`);
  }
});
test('saved picture paths use / on every computer', () => {
  for (const f of fs.readdirSync(path.join(root, 'src'))) assert.ok(!/(?<!posix)\.join\('broll'/.test(read(`src/${f}`)), f);
});
test('the copy for Windows has no keys, videos, pictures or state', () => {
  for (const p of ['.env', 'secrets', '.state', '.cache', 'output', 'pictures', 'node_modules', 'voice demo', 'previous videos']) assert.ok(!PARTS.includes(p), p);
});
test('pictures, a silent voice and captions work with the Windows code paths', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-win-')), file = path.join(tmp, 'run.mjs');
  fs.writeFileSync(file, `Object.defineProperty(process, 'platform', { value: 'win32' });
import assert from 'node:assert/strict'; import fs from 'node:fs';
const src = ${JSON.stringify(new URL('../src/', import.meta.url).href)}, load = (f) => import(src + f);
const { run, readJSON } = await load('util.js'), pics = await load('pictures.js'), jobs = await load('jobs.js');
fs.mkdirSync(pics.picturesDir() + '/पसल', { recursive: true });
await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=400x700', '-frames:v', '1', pics.picturesDir() + '/पसल/momo.jpg']);
await pics.sortPictures(); const [p] = pics.listPictures(); assert.equal(p.file, 'पसल/momo.jpg'); assert.ok(pics.namedAfter()('मोमो'));
const job = jobs.createJob({ question: 'Windows test', own: true, style: 'animation' }); fs.writeFileSync(jobs.jobFile(job.id, 'own.txt'), 'हाम्रो पसलको मोमो धेरै मिठो छ। आज नै खान आउनुहोस्।');
await (await load('own.js')).makeOwnScript(job); const s = readJSON(jobs.jobFile(job.id, 'script.json'));
for (const mode of ['silent', 'mac']) { const v = await (await load('tts.js')).makeVoice(job, s, { mode, force: true }); assert.ok(v.kind === 'silent' || (mode === 'mac' && v.kind === 'mac'), v.kind); /* a Windows computer with a Hindi voice speaks */ assert.ok((await load('timeline.js')).buildTimeline(job, s, v).captions.length); }
`);
  try { execFileSync(process.execPath, [file], { env: { ...process.env, CF_NO_DOTENV: '1', CF_STATE_DIR: path.join(tmp, 's'), CF_OUTPUT_DIR: path.join(tmp, 'o') }, stdio: 'pipe' }); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('a voice pack brings the model and your voices, and keeps the ones already on that computer', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-pack-')), put = (f, x) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), x); }, get = (f) => fs.readFileSync(path.join(tmp, f), 'utf8');
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const voice = (id, name, clip) => ({ id, name, trained: true, clips: { normal: { clip, text: 'नमस्ते' } } }), A = 'a'.repeat(16), B = 'b'.repeat(16);
  for (const f of ['model/podvoices_ema.pt', 'model/vocab.txt', 'src/swar/pipeline/clone.py', 'hf/hub/refs/main']) put(`mac/${f}`, f);
  put('mac-state/voices.json', JSON.stringify([voice('11111111', 'My voice', A)])); put('mac-state/voices/11111111.pt', 'trained'); put(`mac-state/voices/${A}.wav`, 'sound'); put('mac-state/voices/99999999.pt', 'left over');
  put('pc-state/voices.json', JSON.stringify([voice('22222222', 'my voice', B)])); put(`pc-state/voices/${B}.wav`, 'other');
  const go = (side, code) => execFileSync(process.execPath, ['--input-type=module', '-e', `const p = await import(${JSON.stringify(new URL('../src/voice-pack.js', import.meta.url).href)}); ${code}`], { env: { ...process.env, CF_NO_DOTENV: '1', VOICE_DIR: path.join(tmp, side), CF_STATE_DIR: path.join(tmp, `${side}-state`) }, encoding: 'utf8' });
  if (process.platform === 'win32') { // the pack is made on the Mac; here its folder is laid out by hand
    fs.cpSync(path.join(tmp, 'mac'), path.join(tmp, 'x/voice-pack/voice'), { recursive: true }); fs.cpSync(path.join(tmp, 'mac-state/voices'), path.join(tmp, 'x/voice-pack/mine'), { recursive: true }); put('x/voice-pack/mine/voices.json', get('mac-state/voices.json'));
  } else {
    go('mac', `await p.makeVoicePack(${JSON.stringify(path.join(tmp, 'pack.zip'))});`); execFileSync('unzip', ['-q', path.join(tmp, 'pack.zip'), '-d', path.join(tmp, 'x')]);
    assert.ok(!fs.existsSync(path.join(tmp, 'x/voice-pack/mine/99999999.pt')), 'only saved voices go in');
  }
  go('pc', `p.takeVoicePack(${JSON.stringify(path.join(tmp, 'x/voice-pack'))});`);
  assert.equal(get('pc/model/podvoices_ema.pt'), 'model/podvoices_ema.pt'); assert.equal(get('pc-state/voices/11111111.pt'), 'trained'); assert.equal(get(`pc-state/voices/${A}.wav`), 'sound'); assert.equal(get(`pc-state/voices/${B}.wav`), 'other');
  assert.deepEqual(JSON.parse(get('pc-state/voices.json')).map((v) => [v.id, v.name]), [['22222222', 'my voice'], ['11111111', 'My voice 2']]);
  assert.ok(!PARTS.some((p) => p.includes('Voices')), 'the private file is never in the copy that is sent');
});

test('on Windows a voice is only offered when every speaking part is installed', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-half-')); t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  for (const f of ['model/podvoices_ema.pt', 'model/vocab.txt', 'src/swar/pipeline/clone.py', 'hf/x']) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), 'x'); }
  const code = `import fs from 'node:fs'; import path from 'node:path'; Object.defineProperty(process, 'platform', { value: 'win32' }); const s = await import(${JSON.stringify(new URL('../src/speech.js', import.meta.url).href)});
const py = s.voiceProgram().python; fs.mkdirSync(path.dirname(py), { recursive: true }); fs.writeFileSync(py, 'x'); fs.mkdirSync(path.dirname(s.voiceReady()), { recursive: true });
const half = s.canSpeak(); fs.writeFileSync(s.voiceReady(), 'x'); console.log(half, s.canSpeak());`;
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, CF_NO_DOTENV: '1', VOICE_DIR: tmp }, cwd: tmp, encoding: 'utf8' }).trim(), 'false true');
});
