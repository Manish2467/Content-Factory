// "Make a voice" on a Windows computer. The Mac packs the voice model and your own voices into one private zip;
// windows\Voice.cmd puts them in place there and installs the programs that speak.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { at, stateDir } from './config.js';
import { duration, readJSON, run, writeJSON } from './util.js';
import { findProgram, moveFile, windows } from './platform.js';
import { canSpeak, listVoices, say, voiceProgram, voiceReady } from './speech.js';

export const PACK = 'Content-Factory-Voices-PRIVATE.zip';
const NEEDED = ['model/podvoices_ema.pt', 'model/vocab.txt', 'src/swar', 'hf/hub'];
const voicesFile = () => path.join(stateDir(), 'voices.json');
const goodId = (x) => /^[a-f0-9]{8}$/.test(x ?? ''), goodClip = (x) => /^[a-f0-9]{16}$/.test(x ?? '');

/** Links voice/ to the model and mine/ to your voices, so the zip can be made without copying gigabytes. */
export async function makeVoicePack(out = at(PACK)) {
  const { root } = voiceProgram(), missing = NEEDED.filter((f) => !fs.existsSync(path.join(root, f)));
  if (missing.length) throw new Error('The free voice is not installed on this computer, so there is nothing to pack');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-voices-')), top = path.join(tmp, 'voice-pack'), mine = path.join(top, 'mine');
  try {
    fs.mkdirSync(path.join(top, 'voice/src'), { recursive: true }); fs.mkdirSync(mine);
    for (const f of ['model', 'src/swar', 'hf']) fs.symlinkSync(path.join(root, f), path.join(top, 'voice', f));
    const voices = readJSON(voicesFile(), []); writeJSON(path.join(mine, 'voices.json'), voices);
    for (const v of voices) for (const f of [`${v.id}.pt`, ...Object.values(v.clips).map((c) => `${c.clip}.wav`)]) { const from = path.join(stateDir(), 'voices', f); if (fs.existsSync(from)) fs.symlinkSync(from, path.join(mine, f)); }
    fs.rmSync(out, { force: true });
    // Sound models do not get smaller, so they are only stored. zip follows the links.
    await run('zip', ['-r', '-q', '-X', '-0', out, 'voice-pack', '-x', '*/blobs/*', '*/.locks/*', '*/xet/*', '*.lock', '*/__pycache__/*', '*.DS_Store'], { cwd: tmp });
    return { out, voices: voices.map((v) => v.name), bytes: fs.statSync(out).size };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function moveInto(from, to) {
  if (!fs.statSync(from).isDirectory()) { fs.mkdirSync(path.dirname(to), { recursive: true }); return moveFile(from, to); }
  for (const f of fs.readdirSync(from)) moveInto(path.join(from, f), path.join(to, f));
}
/** Puts an unpacked voice-pack folder in place. Voices already made on this computer stay. */
export function takeVoicePack(top) {
  const { root } = voiceProgram(), mine = path.join(top, 'mine');
  if (NEEDED.some((f) => !fs.existsSync(path.join(top, 'voice', f)))) throw new Error('The voice pack is not complete. Copy it from the Mac again.');
  const come = readJSON(path.join(mine, 'voices.json'), []).filter((v) => goodId(v.id) && Object.values(v.clips ?? {}).every((c) => goodClip(c.clip))), here = readJSON(voicesFile(), []);
  moveInto(path.join(top, 'voice'), root);
  const stay = here.filter((v) => !come.some((x) => x.id === v.id)), all = [...stay];
  for (const v of come) {
    for (const f of [`${v.id}.pt`, ...Object.values(v.clips).map((c) => `${c.clip}.wav`)]) if (fs.existsSync(path.join(mine, f))) moveInto(path.join(mine, f), path.join(stateDir(), 'voices', f));
    let name = v.name; for (let n = 2; all.some((x) => x.name.toLowerCase() === name.toLowerCase()); n++) name = `${v.name.slice(0, 26)} ${n}`;
    all.push({ ...v, name });
  }
  writeJSON(voicesFile(), all);
  return come.map((v) => v.name);
}

/** Runs a program and shows what it writes. */
const show = (cmd, args) => new Promise((ok, no) => { const c = spawn(cmd, args, { stdio: 'inherit' }); c.on('error', no); c.on('close', (code) => (code === 0 ? ok() : no(new Error(`${path.basename(cmd)} stopped (${code})`)))); });
const works = (cmd, args) => run(cmd, args, { timeout: 60_000 }).then((r) => r.stdout, () => null);
/** The usual 64-bit Python 3.12: the parts do not exist for other kinds. */
async function python312() {
  const own = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Python', 'Python312', 'python.exe'), ask = 'import sys, sysconfig; print(sys.version_info[:2] == (3, 12) and sysconfig.get_platform() == "win-amd64", sys.executable)';
  for (const [cmd, ...args] of [[own], ['py', '-3.12'], ['python']]) { const [good, ...exe] = ((await works(cmd, [...args, '-c', ask])) ?? '').trim().split(' '); if (good === 'True') return exe.join(' '); }
  return null;
}
export async function setUpVoice({ log = console.log } = {}) {
  if (!windows()) throw new Error('This is only for Windows');
  const { root, python } = voiceProgram(), zip = at(PACK), have = () => NEEDED.every((f) => fs.existsSync(path.join(root, f)));
  if (fs.existsSync(zip)) {
    log('1/4 Putting your voices in place');
    const tmp = at('.cache', 'voice-pack-new'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    try { await run(path.join(process.env.SYSTEMROOT ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', tmp], { timeout: 1_800_000 }); log(`    ${takeVoicePack(path.join(tmp, 'voice-pack')).join(', ') || 'The voice model'}`); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  } else if (!have()) throw new Error(`Copy ${PACK} from the Mac into ${at()} first, without unzipping it`);
  log('2/4 Python 3.12');
  let py = await python312();
  if (!py) { await show('winget', ['install', '--id', 'Python.Python.3.12', '-e', '--architecture', 'x64', '--scope', 'user']); py = await python312(); }
  if (!py) throw new Error('Python 3.12 (64-bit) was not found. Install it from python.org, then open Voice.cmd again.');
  const card = await works('nvidia-smi', ['-L']);
  log(`3/4 The parts that speak${card ? `, for your graphics card (${card.trim().split('\n')[0].slice(0, 60)})` : ''}`);
  fs.rmSync(voiceReady(), { force: true });
  if (!fs.existsSync(python)) await show(py, ['-m', 'venv', path.join(root, 'env')]);
  const pip = (...a) => show(python, ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-deps', ...a]);
  // The name with +cu132 matters: without it, pip keeps an ordinary torch that is already there and the card stays unused.
  await pip(...(card ? ['torch==2.16.0+cu132', '--index-url', 'https://download.pytorch.org/whl/cu132'] : ['torch==2.16.0']));
  await pip('-r', at('windows', 'voice-parts.txt'));
  await run(python, ['-c', 'import librosa, soundfile, torch, f5_tts'], { timeout: 600_000 });
  fs.writeFileSync(voiceReady(), 'Every part behind Make a voice is installed.\n');
  log('4/4 A first sentence');
  if (!canSpeak()) throw new Error('Something is still missing. Open Voice.cmd again.');
  return tryVoice(log);
}
/** Says one sentence with the newest voice and tells how fast this computer is. */
export async function tryVoice(log = console.log) {
  const { planSpeech, voiceOf } = await import('./speech.js'), last = listVoices().at(-1), wav = path.join(os.tmpdir(), `cf-voice-${process.pid}.wav`);
  if (!last) throw new Error('There is no voice yet. Open the app, press Make a voice and add one.');
  try {
    const began = Date.now(); let chip = 'cpu'; await say(planSpeech('नमस्ते साथीहरू, यो मेरो आवाजको परीक्षण हो।', voiceOf(last.id)).parts, wav, { onChip: (x) => (chip = x) });
    const seconds = await duration(wav), took = (Date.now() - began) / 1000;
    log(`OK  ${last.name}: ${seconds.toFixed(1)} seconds of speech, made in ${took.toFixed(0)} seconds on ${chip === 'cpu' ? 'the processor' : chip}`);
    return { name: last.name, seconds, took, chip };
  } finally { fs.rmSync(wav, { force: true }); }
}
