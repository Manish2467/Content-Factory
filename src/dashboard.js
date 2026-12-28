// Local web dashboard. Listens on this computer only.
import { hooksOf, plainCover } from './hook.js';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import { randomBytes, randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { at, channel, env, num } from './config.js';
import { readJSON, run, sleep } from './util.js';
import { getJob, listJobs, jobFile, has, jobDir } from './jobs.js';
import { CAPTION_LOOKS } from './captionlooks.js';
import { act, actionsFor, folderChanged, progress, start, startOwn, startStory } from './pipeline.js';
import { adjust, characterState, lookFile, lookInfo, placeFile, receiveCharacter, receiveModel, receivePlace, removeCharacter, removePlace, saveCharacter } from './characters.js';
import { checkStory, storyText } from './stories.js';
import { PLACES } from '../render/stage-places.js';
import { ideas, find, bankCounts } from './bank.js';
import { summary } from './usage.js';
import { account } from './instagram.js';
import { receiveAudio, receiveClip, receiveImage, uploadFile } from './own.js';
import { SCENES, STYLES, STYLE_GROUPS } from './animations.js';
import { catalogue, findScenes, sceneTitle } from './library.js';
import { photoWords, readWish } from './wish.js';
import { choices, thumb } from './photos.js';
import { missingSetup, writerReady } from './llm.js';
import { captionFor, srt, youtubeTitle } from './pack.js';
import { breakdown, postInfo } from './posttext.js';
import { KINDS, clock, listFixes, tryFix } from './fixes.js';
import { displayText } from './normalize.js';
import { canListen, listen } from './listen.js';
import { deleteVideo, emptyOld, eraseVideo, findVideos, listDeleted, restoreVideo } from './shelf.js';
import { folderOf, listProfiles, logoFile, logoOn, logoPaper, outOfDate, receiveLogo, removeProfile, saveProfile } from './profiles.js';
import { windows } from './platform.js';
import { MOODS, SOUNDS, STYLES as MANNERS, canSpeak, listVoices, receiveSample, removeVoice, saveVoice, speechState, startSpeech, stopSpeech } from './speech.js';
import { HEALTH, isHealth, refsText } from './refs.js';
import { addPerson, dropLine, moreLines, removePerson, startTraining, stopTraining, takeRecording, trainingOf, trainingSound, trainings, useVoice } from './training.js';
import { editPicture, listPictures, pictureFile, picturesDir, progress as sorting, receivePicture, sortPictures } from './pictures.js';
import { readPreview } from './preview.js';
import { narrationLength } from './script.js';
import { startBatch, startStyles } from './batch.js';
import { coach } from './coach.js';
import { puzzled } from './director.js';
import { SKILLS, makeSkill, prepareSkill, previewFile, removeSkillClip, sceneFile, skillClip, skillClips, skillList } from './skills.js';
import { businessOf, forget, forgetBusiness, memory, remembered, results } from './learn.js';

const TYPES = { '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.js': 'text/javascript; charset=utf-8' };
const MEDIA = new Set(['reel.mp4', 'cover.png', 'cover.jpg', 'preview.mp3']);
const threeDir = path.join(path.dirname(createRequire(import.meta.url).resolve('three')), '..'); // the 3D library, for the character page
const fontDir = path.dirname(createRequire(import.meta.url).resolve('@fontsource/mukta/package.json'));

/** Blocks other websites (Origin) and DNS tricks (Host) from driving the dashboard. */
export function permitted({ method, headers }, port) {
  const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!hosts.includes(headers.host)) return false;
  if (method === 'GET' || method === 'HEAD') return headers['sec-fetch-site'] !== 'cross-site';
  return hosts.some((h) => headers.origin === `http://${h}`) && /^application\/(json|octet-stream)\b/.test(headers['content-type'] ?? '');
}

function sendFile(req, res, file) {
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  const { size, mtimeMs } = fs.statSync(file);
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let from = 0, to = size - 1;
  if (m && (m[1] || m[2])) { from = m[1] ? +m[1] : Math.max(0, size - +m[2]); to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1; }
  if (from > to) return res.writeHead(416, { 'content-range': `bytes */${size}` }).end();
  res.writeHead(m ? 206 : 200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-length': to - from + 1, 'accept-ranges': 'bytes', etag: `"${size}-${mtimeMs}"`, 'cache-control': 'no-cache', ...(m && { 'content-range': `bytes ${from}-${to}/${size}` }) });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
}
const json = (res, data, code = 200) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(data));
const MAX_UPLOAD = 200e6;
async function upload(req, receive) {
  const tmp = path.join(os.tmpdir(), `cf-upload-${randomBytes(8).toString('hex')}`);
  let size = 0;
  try {
    await pipeline(req, async function* (source) { for await (const c of source) { size += c.length; if (size > MAX_UPLOAD) throw new Error('The file is over 200 MB'); yield c; } }, fs.createWriteStream(tmp));
    return await receive(tmp);
  } finally { fs.rmSync(tmp, { force: true }); }
}
async function body(req, max = 300_000) {
  let text = '';
  for await (const c of req) { text += c; if (text.length > max) throw new Error('Request too large'); }
  return text ? JSON.parse(text) : {};
}

const setup = () => [
  ['Script writer', env('SCRIPT_PROVIDER', 'gemini'), { gemini: env('GEMINI_API_KEY'), openai: env('OPENAI_API_KEY'), claude: env('ANTHROPIC_API_KEY'), 'claude-code': 'yes' }[env('SCRIPT_PROVIDER', 'gemini')]],
  ['Research', 'Claude', env('ANTHROPIC_API_KEY') || env('CLAUDE_PROVIDER') === 'claude-code'],
  ['Second reviewer', 'OpenAI', env('OPENAI_API_KEY')],
  ['Voice', 'ElevenLabs', env('ELEVENLABS_API_KEY') && env('ELEVENLABS_VOICE_ID')],
  ['Stock video clips', 'Pixabay', env('PIXABAY_API_KEY')],
  ['Phone control', 'Telegram', env('TELEGRAM_BOT_TOKEN') && env('TELEGRAM_CHAT_ID')],
  ['Auto-posting', 'Instagram', account()],
].map(([name, service, ok]) => ({ name, service, ok: Boolean(ok) }));

/** Names to suggest: the channel's own, then those used before, newest first. */
const names = () => [...new Set([channel().handle, ...listProfiles().map((p) => p.name), ...listJobs().map((j) => j.brand)].filter(Boolean))].slice(0, 20);
const card = (j, all) => ({ ...j, biz: folderOf(j, all), progress: progress.get(j.id) ?? null, actions: actionsFor(j), cover: has(j.id, 'cover.jpg') });
function detail(id) {
  const job = getJob(id), read = (n) => readJSON(jobFile(id, n), null);
  const info = postInfo(id), script = read('script.json'), timeline = read('timeline.json'), clips = read('broll.json');
  return {
    job: card(job), script, clips, review: read('review.json'), qc: read('qc.json'), usage: summary(id),
    research: has(id, 'research.md') ? fs.readFileSync(jobFile(id, 'research.md'), 'utf8') : null,
    chars: script && narrationLength(script), shown: script?.scenes.map((s) => displayText(s.narration)),
    captions: script && Object.fromEntries(channel().platforms.map((p) => [p, captionFor(p, script, clips ?? {}, info)])),
    posts: script && { title: youtubeTitle(script, info), saved: Object.keys(info.saved), parts: breakdown(script, timeline, info.fixes).map((x) => ({ at: x.at, title: x.title })) },
    fixes: listFixes(id).map((x) => ({ when: `${clock(x.from)} to ${clock(x.to)}`, what: KINDS[x.kind], detail: x.kind === 'picture' ? x.visual.query ?? (x.visual.type === 'own' ? 'your image' : x.visual.type === 'scene' ? sceneTitle(x.visual.name) : x.visual.type === 'skill' ? SKILLS[x.visual.skill]?.name : x.visual.name) : x.kind === 'cut' ? x.was : x.text })),
    words: timeline?.captions.flatMap((c) => c.words.map((w) => [w.text, w.from / timeline.fps, w.to / timeline.fps])), seconds: timeline && (timeline.end?.from ?? timeline.frames) / timeline.fps,
    hooks: script && hooksOf(script), cover: timeline && { title: timeline.cover.title, subtitle: timeline.cover.subtitle ?? '', pic: job.cover?.pic ?? null, ...(plainCover(script) && !job.cover?.title && timeline.cover.mark === undefined && { ...hooksOf(script)[0], older: true }) },
    preview: script && readPreview(job, script), shots: timeline && shotList(timeline, clips),
    subtitles: timeline && srt(timeline), version: has(id, 'reel.mp4') ? fs.statSync(jobFile(id, 'reel.mp4')).mtimeMs : 0,
    coverVersion: has(id, 'cover.png') ? fs.statSync(jobFile(id, 'cover.png')).mtimeMs : 0,
    ...(job.own && script && ['script_review', 'final_review'].includes(job.status) && { puzzled: puzzled(script, memory(businessOf(job)).means) }), ...(job.own && script && { coach: coach(script.scenes.map((s) => s.narration).join('\n\n')) }),
    refs: refsText(job.refs), health: Boolean(script) && isHealth(script.scenes.map((s) => s.narration).join(' ')),
    ...(job.story && { story: storyText(id) }),
    dated: job.status === 'final_review' && !job.demo && outOfDate(job), folder: jobDir(id), instagram: Boolean(account()), voiceReady: Boolean(env('ELEVENLABS_API_KEY') && env('ELEVENLABS_VOICE_ID')),
  };
}

/** The pictures of the finished video, for the editor. */
const shotList = (t, clips) => t.shots.map((s) => {
  const v = s.visual, c = v.src ? clips?.[s.key] : null, what = v.type === 'scene' ? sceneTitle(v.name) : v.type === 'scenes' ? (v.tiles ?? v.items ?? []).map((x) => x.label || sceneTitle(x.scene?.name ?? x.name ?? '')).filter(Boolean).join(', ') : c?.title ?? v.name ?? s.title ?? '';
  return { from: s.from / t.fps, to: (s.from + s.frames) / t.fps, type: v.type, what: String(what).slice(0, 90) };
});
/** One moment of the finished video as a small picture, kept until the video is made again. */
async function still(id, time) {
  const at = Number(time), reel = jobFile(id, 'reel.mp4'); if (!(at >= 0 && at < 1e4)) throw new Error('No such time');
  const dir = jobFile(id, 'try'), out = path.join(dir, `f${Math.floor(fs.statSync(reel).mtimeMs / 1000)}-${Math.round(at * 100)}.jpg`);
  if (!fs.existsSync(out)) { fs.mkdirSync(dir, { recursive: true }); const tmp = `${out}.${randomUUID().slice(0, 8)}.jpg`; await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(at), '-i', reel, '-frames:v', '1', '-vf', 'scale=208:-2', '-update', '1', '-q:v', '4', tmp]); fs.renameSync(tmp, out); }
  return out;
}
/** What the owner wrote, read as changes to this video. */
function wish(id, b) {
  const job = getJob(id), t = readJSON(jobFile(id, 'timeline.json'), null); if (!t) throw new Error('Make the video first');
  const words = t.captions.flatMap((c) => c.words), said = (a, z) => words.filter((w) => { const m = (w.from + w.to) / 2 / t.fps; return m >= a && m < z; }).map((w) => w.text).join(' '), a = Number(b.from), z = Number(b.to);
  return { changes: readWish(b.text, z > a && a >= 0 ? [a, z] : null, { style: job.style ?? 'photos', said, seconds: (t.end?.from ?? t.frames) / t.fps, shotAt: (x) => { const s = t.shots.findLast((y) => y.from / t.fps <= x + 0.01); return s ? [s.from / t.fps, (s.from + s.frames) / t.fps] : [x, x + 3]; } }) };
}

export function startDashboard(port = num('DASHBOARD_PORT', 4173)) {
  try { emptyOld(); } catch (e) { console.error(`deleted videos: ${e.message}`); }
  // The page is read once, so that it always belongs to the program that is running, also while an update is being put in.
  const PAGES = Object.fromEntries(['index.html', 'train-voice.js', 'convert3d.js'].map((f) => [f, fs.readFileSync(at('dashboard', f))]));
  const sendPage = (req, res, f) => res.writeHead(200, { 'content-type': TYPES[path.extname(f)], 'content-length': PAGES[f].length, 'cache-control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : PAGES[f]);
  const server = http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; connect-src 'self' blob: data:; media-src 'self' blob:; img-src 'self' blob: data:; frame-ancestors 'none'");
    if (!permitted(req, server.address().port)) return json(res, { error: 'Not allowed' }, 403);
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (req.method === 'POST') {
        if (p[0] === 'api' && p[1] === 'audio' && p.length === 2) return json(res, await upload(req, receiveAudio));
        if (p[0] === 'api' && p[1] === 'listen' && p.length === 2) { const b = await body(req); return json(res, await listen(b.audio, { language: b.language })); }
        if (p[0] === 'api' && p[1] === 'character' && p.length === 2) return json(res, await upload(req, (f) => receiveCharacter(f, { madeUp: url.searchParams.get('madeup') === '1' })));
        if (p[0] === 'api' && p[1] === 'character3d' && p.length === 2) return json(res, await upload(req, receiveModel));
        if (p[0] === 'api' && p[1] === 'look' && p.length === 3) return json(res, { info: adjust(p[2], await body(req)) });
        if (p[0] === 'api' && p[1] === 'characters' && p.length === 2) return json(res, saveCharacter(await body(req)));
        if (p[0] === 'api' && p[1] === 'characters' && p.length === 4 && p[3] === 'remove') { await body(req); removeCharacter(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'places' && p.length === 2) return json(res, await upload(req, (f) => receivePlace(f, url.searchParams.get('name'))));
        if (p[0] === 'api' && p[1] === 'places' && p.length === 4 && p[3] === 'remove') { await body(req); removePlace(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'story' && p.length === 3 && p[2] === 'check') return json(res, checkStory(String((await body(req)).text ?? '').slice(0, 30_000)));
        if (p[0] === 'api' && p[1] === 'story' && p.length === 2) return json(res, startStory(await body(req)));
        if (p[0] === 'api' && p[1] === 'logo' && p.length === 2) return json(res, await upload(req, receiveLogo));
        if (p[0] === 'api' && p[1] === 'profiles' && p.length === 2) { const p = saveProfile(await body(req)); folderChanged(p.id); return json(res, p); }
        if (p[0] === 'api' && p[1] === 'profiles' && p.length === 4 && p[3] === 'remove') { await body(req); removeProfile(p[2]); forgetBusiness(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'speech' && p.length === 2) return json(res, startSpeech(await body(req)));
        if (p[0] === 'api' && p[1] === 'speech' && p.length === 4 && p[3] === 'stop') { await body(req); stopSpeech(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'sample' && p.length === 2) return json(res, await upload(req, (f) => receiveSample(f)));
        if (p[0] === 'api' && p[1] === 'voices' && p.length === 2) return json(res, await saveVoice(await body(req)));
        if (p[0] === 'api' && p[1] === 'voices' && p.length === 4 && p[3] === 'remove') { await body(req); removeVoice(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'training' && p.length === 2) return json(res, addPerson(await body(req)));
        if (p[0] === 'api' && p[1] === 'training' && p.length === 4) {
          if (p[3] === 'part') { trainingOf(p[2]); return json(res, await upload(req, (f) => takeRecording(p[2], f, { part: url.searchParams.get('part') }))); }
          if (p[3] === 'line') { trainingOf(p[2]); return json(res, await upload(req, (f) => takeRecording(p[2], f, { line: url.searchParams.get('line') ?? '', sure: url.searchParams.get('sure') === '1' }))); }
          const b = await body(req);
          if (p[3] === 'drop') return json(res, dropLine(p[2], b.line));
          if (p[3] === 'more') return json(res, moreLines(p[2]));
          if (p[3] === 'start') return json(res, startTraining(p[2]));
          if (p[3] === 'stop') return json(res, stopTraining(p[2]));
          if (p[3] === 'use') return json(res, useVoice(p[2], { trained: b.trained === true }));
          if (p[3] === 'remove') { removePerson(p[2]); return json(res, {}); }
        }
        if (p[0] === 'api' && p[1] === 'pictures' && p.length === 2) return json(res, await upload(req, (f) => receivePicture(f, url.searchParams.get('name'))));
        if (p[0] === 'api' && p[1] === 'pictures' && p.length === 3) { editPicture(p[2], await body(req)); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'clip' && p.length === 2) return json(res, await upload(req, receiveClip));
        if (p[0] === 'api' && p[1] === 'image' && p.length === 3) { const { id } = getJob(p[2]); return json(res, await upload(req, (file) => receiveImage(id, file))); }
        if (p[0] === 'api' && p[1] === 'jobs' && p.length === 2) { const { question, take, pillar, demo, language, style, brand, profile, captionLook } = await body(req); return json(res, start({ question, take, pillar, language, style, brand, profile, captionLook, demo: demo === true })); }
        if (p[0] === 'api' && p[1] === 'batch' && p.length === 2) return json(res, startBatch(await body(req, 1_000_000)));
        if (p[0] === 'api' && p[1] === 'coach' && p.length === 2) return json(res, coach(String((await body(req)).text ?? '').slice(0, 12_000)));
        if (p[0] === 'api' && p[1] === 'learned' && p.length === 3) { const b = await body(req); forget(p[2], b.kind, String(b.key)); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'own' && p.length === 2) { const { auto, batch, speak, manner, phone, set, setN, ...b } = await body(req); return json(res, b.styles ? startStyles(b) : startOwn(b)); }
        if (p[0] === 'api' && p[1] === 'skill' && p.length === 3 && p[2] === 'look') { const b = await body(req), { key, seconds } = prepareSkill(b.skill, b.values, b.hold, b.inside === true); return json(res, { key, seconds }); }
        if (p[0] === 'api' && p[1] === 'skill' && p.length === 3 && p[2] === 'make') { const b = await body(req), { key, seconds } = makeSkill(b.skill, b.values, b.hold); return json(res, { key, seconds }); }
        if (p[0] === 'api' && p[1] === 'skill' && p.length === 4 && p[3] === 'remove') { await body(req); removeSkillClip(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'jobs' && p.length === 4 && p[3] === 'delete') { await body(req); deleteVideo(p[2], progress.has(p[2])); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'deleted' && p.length === 4 && ['restore', 'erase'].includes(p[3])) { await body(req); (p[3] === 'restore' ? restoreVideo : eraseVideo)(p[2]); return json(res, {}); }
        if (p[0] === 'api' && p[1] === 'jobs' && p.length === 4 && p[3] === 'wish') return json(res, wish(p[2], await body(req)));
        if (p[0] === 'api' && p[1] === 'jobs' && p.length === 4 && p[3] === 'try') { const job = getJob(p[2]); return json(res, await tryFix(job, (await body(req)).change ?? {}, readJSON(jobFile(p[2], 'voice.json'), {}).key)); }
        if (p[0] === 'api' && p[1] === 'jobs' && p.length === 4) return json(res, act(p[2], p[3], await body(req)));
        return json(res, { error: 'Not found' }, 404);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, { error: 'Not allowed' }, 405);
      if (!p.length) return sendPage(req, res, 'index.html');
      if (p[0] === 'font' && /^mukta-(latin|devanagari)-(400|600|800)-normal\.woff2$/.test(p[1])) return sendFile(req, res, path.join(fontDir, 'files', p[1]));
      if (p[0] === 'media' && MEDIA.has(p[2])) return sendFile(req, res, jobFile(p[1], p[2]));
      if (p[0] === 'media' && p[2] === 'broll' && /^(?:wc\d+|app\d+-(?:\d+|icon)|(?:own|logo)[a-f0-9]+)\.jpg$/.test(p[3] ?? '')) return sendFile(req, res, jobFile(p[1], 'broll', p[3]));
      if (p[0] === 'media' && p[2] === 'stills' && /^[a-f0-9]{20}\.jpg$/.test(p[3] ?? '')) return sendFile(req, res, jobFile(p[1], 'stills', p[3]));
      if (p[0] === 'media' && p[2] === 'try' && /^[a-f0-9]{16}\.mp4$/.test(p[3] ?? '')) return sendFile(req, res, jobFile(p[1], 'try', p[3]));
      if (p[0] === 'api' && p[1] === 'skills' && p.length === 2) return json(res, { skills: skillList(), ...skillClips() });
      if (p[0] === 'style-preview' && p.length === 2 && /^[a-z0-9]+\.(?:mp4|jpg)$/.test(p[1])) return sendFile(req, res, at('dashboard/styles', p[1]));
      if (p[0] === 'caption-preview' && p.length === 2 && /^[a-z]+\.jpg$/.test(p[1])) return sendFile(req, res, at('dashboard/captions', p[1]));
      if (p[0] === 'skill-preview' && p.length === 2) return sendFile(req, res, previewFile(p[1]));
      if (p[0] === 'skill-clip' && p.length === 2) return sendFile(req, res, skillClip(p[1]));
      if (p[0] === 'skill-scene' && p.length > 2) { res.setHeader('content-security-policy', res.getHeader('content-security-policy').replace("frame-ancestors 'none'", "frame-ancestors 'self'")); return sendFile(req, res, sceneFile(p[1], p.slice(2))); }
      if (p[0] === 'still' && p.length === 3) { getJob(p[1]); return sendFile(req, res, await still(p[1], p[2])); }
      if (p[0] === 'photo' && p.length === 2) return sendFile(req, res, await thumb(p[1]));
      if (p[0] === 'api' && p[1] === 'photos' && p.length === 2) { const asked = String(url.searchParams.get('q') ?? '').slice(0, 100), query = photoWords(asked); if (!query) throw new Error('Write what the photo should show, in English'); return json(res, { query, list: await choices(query) }); }
      if (p[0] === 'api' && p[1] === 'animations' && p.length === 2) { const q = url.searchParams.get('q'); return json(res, q === null ? catalogue() : { list: findScenes(q.slice(0, 100), 30).map((x) => [x.name, x.title]) }); }
      if (['puppet.js', 'stage-paint.js', 'bones.js', 'figure3d.js'].includes(p[0]) && p.length === 1) return sendFile(req, res, at('render', p[0]));
      if (p[0] === 'api' && p[1] === 'training' && p.length <= 3) return json(res, p[2] ? trainingOf(p[2]) : trainings());
      if (p[0] === 'training-sound' && p.length === 3) return sendFile(req, res, trainingSound(p[1], p[2]));
      if (['convert3d.js', 'train-voice.js'].includes(p[0]) && p.length === 1) return sendPage(req, res, p[0]);
      if (p[0] === 'three' && p.length > 2 && p.slice(1).every((x) => /^[\w-][\w.-]*$/.test(x)) && /^(?:build\/three\.(?:module|core)\.js|examples\/jsm\/.+\.js)$/.test(p.slice(1).join('/'))) return sendFile(req, res, path.join(threeDir, ...p.slice(1)));
      if (p[0] === 'model' && p.length === 2) return sendFile(req, res, lookFile(p[1], 'glb'));
      if (p[0] === 'look' && p.length === 2) return sendFile(req, res, lookFile(p[1]));
      if (p[0] === 'place' && p.length === 2) return sendFile(req, res, Object.hasOwn(PLACES, p[1]) ? at('render/places', `${p[1]}.jpg`) : placeFile(p[1]));
      if (p[0] === 'api' && p[1] === 'look' && p.length === 3) return json(res, lookInfo(p[2]));
      if (p[0] === 'api' && p[1] === 'characters' && p.length === 2) return json(res, { ...characterState(), stages: Object.entries(PLACES).map(([id, x]) => ({ id, name: x.title })) });
      if (p[0] === 'logo' && (p.length === 2 || (p.length === 3 && ['dark', 'light'].includes(p[2])))) return sendFile(req, res, p[2] ? logoOn(p[1], p[2]) : logoFile(p[1]));
      if (p[0] === 'api' && p[1] === 'state') return json(res, { channel: channel(), names: names(), profiles: listProfiles().map((x) => ({ ...x, paper: logoPaper(x.logo), style: memory(x.id).style })), health: HEALTH, canListen: canListen(), canSpeak: canSpeak(), voiceSetup: windows() && !canSpeak(), voices: listVoices(), manners: Object.fromEntries(Object.entries(MANNERS).map(([k, v]) => [k, v.name])), moods: { ...MOODS, ...SOUNDS }, jobs: ((all) => listJobs().map((j) => card(j, all)))(listProfiles()), deleted: ((all) => listDeleted().map((j) => ({ id: j.id, question: j.question, deletedAt: j.deletedAt, biz: folderOf(j, all) })))(listProfiles()), usage: summary(), bank: bankCounts(), setup: setup(), missing: missingSetup(), writerReady: writerReady(), styles: STYLES, styleGroups: STYLE_GROUPS, captionLooks: CAPTION_LOOKS, scenes: SCENES });
      if (p[0] === 'api' && p[1] === 'pictures' && p.length === 2) { const work = sortPictures(); work.catch((e) => console.error(`pictures: ${e.message}`)); await Promise.race([work.catch(() => {}), sleep(300)]); return json(res, { folder: picturesDir(), sorting, list: listPictures().map(({ topic, tags, text, ...x }) => ({ ...x, topic: topic?.ne ?? null, sees: tags.slice(0, 5).map((t) => t[0].replaceAll('_', ' ')) })) }); }
      if (p[0] === 'api' && p[1] === 'find' && p.length === 2) return json(res, findVideos(new URL(req.url, 'http://x').searchParams.get('q')));
      if (p[0] === 'api' && p[1] === 'learned' && p.length === 3) return json(res, { list: remembered(p[2]), ...results(p[2]) });
      if (p[0] === 'picture' && p.length === 2) return sendFile(req, res, pictureFile(p[1]));
      if (p[0] === 'speech' && p.length === 2) return sendFile(req, res, uploadFile(p[1]));
      if (p[0] === 'api' && p[1] === 'speech' && p.length === 3) return json(res, speechState(p[2]));
      if (p[0] === 'api' && p[1] === 'ideas') { const q = url.searchParams.get('q'); return json(res, q ? find(q, 6) : ideas(6)); }
      if (p[0] === 'api' && p[1] === 'jobs' && p[2]) return json(res, detail(p[2]));
      return json(res, { error: 'Not found' }, 404);
    } catch (e) { if (!res.headersSent) json(res, { error: e.message, ...(e.ask && { ask: e.ask }) }, 400); }
  });
  return new Promise((resolve, reject) => {
    server.on('error', (e) => reject(e.code === 'EADDRINUSE' ? new Error(`Port ${port} is in use. Set DASHBOARD_PORT in .env, or stop the other copy.`) : e));
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
