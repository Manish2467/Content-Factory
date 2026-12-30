#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import { ROOT, at, env, num } from './config.js';
import { readJSON, run } from './util.js';
import { createJob, getJob, jobFile, updateJob, has, jobDir } from './jobs.js';
import { STYLES } from './styles.js';
import * as pipeline from './pipeline.js';

const { positionals: [cmd, ...rest], values: o } = parseArgs({
  allowPositionals: true,
  options: {
    question: { type: 'string' }, take: { type: 'string' }, name: { type: 'string' }, note: { type: 'string' }, file: { type: 'string' }, audio: { type: 'string' }, 'mac-voice': { type: 'boolean' }, 'match-visuals': { type: 'boolean' }, language: { type: 'string' }, style: { type: 'string' }, 'max-chars': { type: 'string' },
    revoice: { type: 'boolean' }, reclips: { type: 'boolean' }, 'no-voice': { type: 'boolean' },
    preview: { type: 'boolean' }, 'cover-only': { type: 'boolean' }, still: { type: 'string' }, scene: { type: 'string' },
  },
});
/** Started with Node itself: Windows cannot start npx directly. */
const remotionCli = () => { const file = createRequire(import.meta.url).resolve('@remotion/cli/package.json'), { bin } = readJSON(file); return path.join(path.dirname(file), typeof bin === 'string' ? bin : bin.remotion); };
const idFrom = (arg) => { if (!arg) throw new Error('Say which reel, for example: output/r_2026_12_23_example'); return path.basename(path.resolve(arg)); };
const checkStyle = () => { if (o.style && !Object.hasOwn(STYLES, o.style)) throw new Error(`--style is one of: ${Object.keys(STYLES).join(', ')}`); };
const showProgress = () => {
  let last = '';
  const t = setInterval(() => { const now = [...pipeline.progress.values()][0]; if (now && now !== last) console.log((last = now)); }, 400);
  return () => clearInterval(t);
};
async function finish(id) {
  const stop = showProgress();
  await pipeline.idle(); stop();
  const j = getJob(id);
  if (j.status === 'failed') throw new Error(j.error);
  return j;
}
const printQc = (r) => { for (const c of r.checks) console.log(`${{ pass: 'OK     ', warn: 'LOOK   ', fail: 'PROBLEM' }[c.level]} ${c.name}: ${c.detail}`); };
const report = (id) => { printQc(readJSON(jobFile(id, 'qc.json'))); console.log(`\nVideo: ${path.relative(process.cwd(), jobFile(id, 'reel.mp4'))}\nCover: ${path.relative(process.cwd(), jobFile(id, 'cover.png'))}`); };

async function timelineFor(id) {
  const { buildTimeline } = await import('./timeline.js');
  if (!has(id, 'voice.json')) throw new Error('This reel has no voice yet. Run: npm run reel -- ' + id);
  return buildTimeline(getJob(id), readJSON(jobFile(id, 'script.json')), readJSON(jobFile(id, 'voice.json')), readJSON(jobFile(id, 'broll.json'), {}));
}

async function openDashboard() {
  pipeline.recover();
  (await import('./pipeline.js')).options.preview = true;
  const s = await (await import('./dashboard.js')).startDashboard(num('DASHBOARD_PORT', 4173));
  console.log(`Dashboard: http://localhost:${s.address().port}`);
}
const COMMANDS = {
  async demo() {
    const job = pipeline.start({ question: readJSON(at('samples/demo-script.json')).question, demo: true });
    await finish(job.id); pipeline.act(job.id, 'approve_script'); await finish(job.id); report(job.id);
  },
  async script() {
    const q = o.question ?? rest.join(' ');
    checkStyle();
    const job = o.file ? pipeline.startOwn({ title: q, text: fs.readFileSync(o.file, 'utf8'), style: o.style, brand: o.name, audio: o.audio && (await (await import('./own.js')).receiveAudio(path.resolve(o.audio))).audio }) : pipeline.start({ question: q, take: o.take, language: o.language, style: o.style, brand: o.name });
    if (o['max-chars']) updateJob(job.id, { maxChars: Number(o['max-chars']) });
    await finish(job.id);
    console.log(fs.readFileSync(jobFile(job.id, 'script.md'), 'utf8'), `\nNext: npm run reel -- output/${job.id}`);
  },
  async reel() {
    const id = idFrom(rest[0]), job = getJob(id);
    if (job.status === 'failed') updateJob(id, { status: 'script_review' });
    checkStyle();
    if (job.status === 'final_review') pipeline.act(id, 'back_to_script');
    if (o.style) pipeline.act(id, 'style', { style: o.style });
    pipeline.act(id, 'approve_script', { revoice: o.revoice, reclips: o.reclips, visuals: o['match-visuals'], noVoice: Boolean(o['no-voice']), macVoice: Boolean(o['mac-voice']) });
    await finish(id); report(id);
  },
  async render() {
    const id = idFrom(rest[0]), r = await import('./render.js'), t = await timelineFor(id);
    if (o.still) return console.log((await r.renderStills(id, t, o.still.split(',').map(Number))).join('\n'));
    if (o['cover-only']) { await r.renderCover(id, t); return console.log('Cover updated'); }
    console.log(await r.renderReel(id, t, { preview: o.preview, onProgress: (p) => p % 10 === 0 && console.log(`${p}%`) }));
    if (!o.preview) printQc(await (await import('./qc.js')).qualityCheck(getJob(id)));
  },
  async photos() {
    const { CONCEPTS, queryFor } = await import('./lexicon.js'), { buildLibrary } = await import('./photos.js');
    const every = [...new Set(CONCEPTS.flatMap((c) => [queryFor(c, true), c.query]))];
    await buildLibrary(every.filter((q) => !rest.length || rest.some((w) => q.toLowerCase().includes(w.toLowerCase()))), (n, of, text) => console.log(`${n}/${of} ${text}`), new Set(every));
  },
  async broll() { const id = idFrom(rest[0]); pipeline.act(id, 'swap', { scene: o.scene }); await finish(id); report(id); },
  async qc() { printQc(await (await import('./qc.js')).qualityCheck(getJob(idFrom(rest[0])))); },
  async pack() { console.log((await import('./pack.js')).buildPack(getJob(idFrom(rest[0])))); },
  async validate() {
    const { validateScript, narrationLength } = await import('./script.js');
    let bad = 0;
    for (const f of rest) { const s = readJSON(f), p = validateScript(s); if (p.length) bad++; console.log(`${p.length ? 'BAD' : 'OK '} ${f}${p.length ? '\n  ' + p.join('\n  ') : ` (${narrationLength(s)} characters)`}`); }
    if (bad) process.exitCode = 1;
  },
  async doctor() {
    const { canListen } = await import('./listen.js'), { canSpeak } = await import('./speech.js'), { canRead } = await import('./voicematch.js'), win = process.platform === 'win32';
    const line = (ok, name, info = '', must = false) => console.log(`${ok ? 'OK      ' : must ? 'MISSING ' : 'not set '} ${name}${info ? `: ${info}` : ''}`);
    const there = (t, a) => run(t, [a]).then(() => true, () => false);
    console.log('Needed to make videos');
    for (const t of ['ffmpeg', 'ffprobe']) { const ok = await there(t, '-version'); line(ok, t, ok ? '' : win ? 'open windows\\Setup.cmd' : 'install ffmpeg', true); if (!ok) process.exitCode = 1; }
    console.log('\nFree extras on this computer');
    const [ne, en] = [await canRead('ne'), await canRead('en')];
    line(ne, 'Exact Nepali captions', ne ? '' : win ? 'add a Hindi voice in Windows Settings; until then captions follow the pauses' : 'captions follow the pauses');
    line(en, 'Exact English captions', en ? '' : 'captions follow the pauses');
    line(canListen(), 'Speech to text', canListen() ? '' : 'paste the words yourself, or see the guide');
    line(process.platform === 'darwin', 'Recognising pictures', process.platform === 'darwin' ? '' : 'pictures are matched by file and folder name');
    line(canSpeak(), 'Make a voice', canSpeak() ? '' : win ? 'open windows\\Voice.cmd' : 'not installed');
    if (win) await this.graphics();
    console.log('\nOnly for AI topics, ElevenLabs and posting');
    line(await there('cloudflared', '--version'), 'cloudflared', 'Instagram posting');
    for (const [k, why] of [['GEMINI_API_KEY', 'script writing'], ['OPENAI_API_KEY', 'second review'], ['ANTHROPIC_API_KEY', env('CLAUDE_PROVIDER') === 'claude-code' ? 'not needed, using Claude Code' : 'research'], ['ELEVENLABS_VOICE_ID', 'voice'], ['PIXABAY_API_KEY', 'stock clips'], ['TELEGRAM_BOT_TOKEN', 'phone control']]) line(env(k), k, why);
    if (env('ELEVENLABS_API_KEY')) await (await import('./tts.js')).voiceCredits().then((c) => line(true, 'ElevenLabs credits', `${(c.limit - c.used).toLocaleString()} of ${c.limit.toLocaleString()} left`), (e) => line(false, 'ElevenLabs', e.message));
    else line(false, 'ELEVENLABS_API_KEY', 'voice');
  },
  /** Windows: which graphics card there is and what it does. Also lets a laptop with two cards use the strong one. */
  async graphics() {
    const { allowed, cards, preferStrongCard, savesVideo } = await import('./graphics.js'), { canSpeak, voiceProgram } = await import('./speech.js');
    const all = await cards(), nvidia = all.some((x) => /nvidia/i.test(x)), say = (ok, name, info) => console.log(`${ok ? 'OK      ' : 'not set '} ${name}: ${info}`);
    console.log('\nGraphics card');
    if (!all.length) return say(false, 'Graphics card', allowed() ? 'none found, so the processor does everything' : 'switched off in .env');
    say(true, 'Draws the videos', all.join(' + '));
    const saves = await savesVideo(); say(saves, 'Saves the videos', saves ? 'NVIDIA' : nvidia ? 'the processor. Updating the NVIDIA driver may help' : 'the processor (this needs an NVIDIA card)');
    if (canSpeak()) {
      const voice = nvidia && await run(voiceProgram().python, ['-c', 'import sys, torch; sys.path.insert(0, "speech"); from device import pick; print(pick(torch))'], { cwd: at(), timeout: 120_000 }).then((r) => /cuda/.test(r.stdout), () => false);
      say(voice, 'Makes voices', voice ? 'NVIDIA' : nvidia ? 'the processor. Open windows\\Voice.cmd again to use the card' : 'the processor (this needs an NVIDIA card)');
    }
    const browser = all.length > 1 && process.platform === 'win32' ? await import('@remotion/renderer').then((r) => r.ensureBrowser({ logLevel: 'error' })).then((b) => b?.path, () => null) : null;
    if (browser && await preferStrongCard(browser)) console.log('         Two cards: Windows is set to draw the videos on the stronger one (Settings > Display > Graphics).');
  },
  /** Makes two very short silent videos in a temporary folder, to show that this computer can. */
  async check() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'content-factory-')); process.env.CF_OUTPUT_DIR = tmp;
    try {
      const { makeOwnScript } = await import('./own.js'), { makeVoice } = await import('./tts.js'), { buildTimeline } = await import('./timeline.js'), { renderReel } = await import('./render.js'), { duration } = await import('./util.js');
      console.log(`${process.platform} ${process.arch}, Node ${process.versions.node}`);
      for (const [style, name] of [['animation', 'Animated video'], ['3d', '3D cartoon video']]) {
        const began = Date.now();
        try {
          const job = createJob({ question: `Check ${style}`, own: true, style, language: 'ne' });
          fs.writeFileSync(jobFile(job.id, 'own.txt'), 'नमस्ते साथीहरू, यो एउटा परीक्षण हो।');
          await makeOwnScript(job);
          const script = readJSON(jobFile(job.id, 'script.json'));
          await renderReel(job.id, buildTimeline(job, script, await makeVoice(job, script, { mode: 'silent' })));
          const long = await duration(jobFile(job.id, 'reel.mp4'));
          if (!(long > 1)) throw new Error('the video came out empty');
          console.log(`OK       ${name}: ${long.toFixed(1)} s long, made in ${Math.round((Date.now() - began) / 1000)} s`);
        } catch (e) { console.log(`PROBLEM  ${name}: ${e.stack ?? e.message}`); process.exitCode = 1; }
      }
      const { drawn } = await import('./graphics.js'); if (drawn.by) console.log(`3D was drawn by ${drawn.by}`);
    } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  },
  async 'for-windows'() { console.log(`Made ${await (await import('./windows-copy.js')).windowsCopy()}\nSend this file. On Windows: unzip it, then open windows\\Setup.cmd.`); },
  async 'voices-for-windows'() { const r = await (await import('./voice-pack.js')).makeVoicePack(); console.log(`Made ${r.out} (${(r.bytes / 1e9).toFixed(1)} GB)\nVoices: ${r.voices.join(', ') || 'none of your own yet'}\nThis file can speak in your voice: keep it private. Copy it into the project folder on Windows without unzipping it, then open windows\\Voice.cmd.`); },
  async names() { const l = await (await import('./names-build.js')).buildNames({ max: process.argv[3] ? Number(process.argv[3]) : Infinity }); const n = {}; for (const e of l) n[e.kind] = (n[e.kind] ?? 0) + 1; console.log(`${l.length} names:`, n); },
  async 'setup-voice'() { await (await import('./voice-pack.js')).setUpVoice(); },
  async dashboard() { await openDashboard(); if (env('TELEGRAM_BOT_TOKEN')) (await import('./bot.js')).startBot().catch((e) => console.error(`Telegram: ${e.message}`)); },
  async bot() { pipeline.recover(); await (await import('./bot.js')).startBot(); },
  async start() {
    if (process.platform === 'darwin') spawn('caffeinate', ['-s', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {}); // awake while plugged in
    await openDashboard();
    const bot = env('TELEGRAM_BOT_TOKEN') ? await import('./bot.js') : null;
    const phone = bot && env('TELEGRAM_CHAT_ID');
    (await import('./schedule.js')).startSchedule(phone ? { onIdeas: bot.offerIdeas, onPack: bot.sendPack, onNote: bot.notify } : {});
    if (bot) await bot.startBot(); else console.log('Telegram is not set up; use the dashboard.');
  },
  async autostart() { console.log(await (await import('./autostart.js')).autostart(rest[0])); },
  async studio() {
    const id = idFrom(rest[0]); const timeline = await timelineFor(id);
    fs.writeFileSync(jobFile(id, '.props.json'), JSON.stringify({ timeline }));
    spawn(process.execPath, [remotionCli(), 'studio', 'render/index.jsx', `--public-dir=${path.join(jobDir(id), '.public')}`, `--props=${jobFile(id, '.props.json')}`], { stdio: 'inherit', cwd: ROOT });
  },
};
try {
  if (!Object.hasOwn(COMMANDS, cmd ?? '')) throw new Error(`Commands: ${Object.keys(COMMANDS).join(', ')}`);
  await COMMANDS[cmd]();
} catch (e) { console.error(e.message); process.exitCode = 1; }
