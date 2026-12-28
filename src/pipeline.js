// The one place that changes a reel's state. The bot, dashboard and command line all call act().
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { env, outputDir } from './config.js';
import { readJSON, sleep, writeJSON } from './util.js';
import { cleanBrand, createJob, getJob, updateJob, listJobs, jobFile, has } from './jobs.js';
import { makeScript, saveScript } from './write.js';
import { detectLanguage } from './normalize.js';
import { sanitizeScript, validateScript, wants } from './script.js';
import { makeVoice } from './tts.js';
import { fetchClips } from './broll.js';
import { buildTimeline, sceneSeconds } from './timeline.js';
import { renderReel, renderCover } from './render.js';
import { qualityCheck } from './qc.js';
import { buildPack } from './pack.js';
import { postReel } from './instagram.js';
import { assertSetup } from './llm.js';
import { direct } from './director.js';
import { captionLook, readLook } from './captionlooks.js';
import { hiddenEnglish } from './meaning.js';
import { restyle, STYLES, styleOf } from './animations.js';
import { tidyEnd, makeOwnScript, readOwn, saveOwn, splitScenes, titleFor, uploadFile } from './own.js';
import { at } from './config.js';
import { openingEnd, readUse, useSkill } from './skills.js';
import { setPicture } from './fixes.js';
import { applyFixes, dropTries, fetchFixPictures, listFixes, readFixes, saveFixes, undoFixes } from './fixes.js';
import { savePostText } from './pack.js';
import { dressUp, folderOf, refreshKit, useProfile } from './profiles.js';
import { makePreview } from './preview.js';
import { readRefs } from './refs.js';
import { moveFile } from './platform.js';
import { coverArt } from './hook.js';
import { applyShows, applyWords, businessOf, learnAvoid, learnOwn, learnScript, learnStyle, learnWords, memory, teach } from './learn.js';
import { speakStory, speakText } from './speech.js';
import { castFor, makeStory, mouths, saveStory } from './stories.js';

export const bus = new EventEmitter();      // 'job' (job) after each status change
export const progress = new Map();          // id -> what is happening now
/** Remembering must never stop the work itself. */
const remember = (job, fn) => { if (!job.demo) try { fn(businessOf(job)); } catch (e) { console.error(`[${job.id}] not remembered: ${e.message}`); } };
export const stages = { speakStory, speakText, makeScript, makeVoice, fetchClips, buildTimeline, renderReel, renderCover, qualityCheck, buildPack, postReel, makePreview };
export const options = { preview: false };  // the dashboard shows the pictures as soon as a script is ready

const set = (id, patch) => { const j = updateJob(id, patch); bus.emit('job', j); return j; };
const note = (id, text) => progress.set(id, text);

// --- one heavy task at a time, across every process ---------------------------------
const lockFile = () => path.join(outputDir(), '.lock');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export const lockOwner = () => { const pid = Number(fs.existsSync(lockFile()) && fs.readFileSync(lockFile(), 'utf8')); return pid && alive(pid) ? pid : null; };
async function withLock(fn) {
  fs.mkdirSync(outputDir(), { recursive: true });
  for (;;) {
    try { fs.writeFileSync(lockFile(), String(process.pid), { flag: 'wx' }); break; }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (!lockOwner()) fs.rmSync(lockFile(), { force: true }); else await sleep(1500);
    }
  }
  try { return await fn(); } finally { fs.rmSync(lockFile(), { force: true }); }
}
let tail = Promise.resolve();
let waiting = 0;
export const busy = () => waiting > 0;
export const idle = () => tail;
function enqueue(id, kind, fn) {
  waiting++;
  note(id, 'Waiting for its turn');
  const task = tail.then(() => withLock(fn)).catch((e) => {
    console.error(`[${id}] ${e.message}`);
    set(id, { status: 'failed', failedAt: kind, error: e.message });
  }).finally(() => { waiting--; progress.delete(id); });
  tail = task;
  return task;
}

// --- stages -------------------------------------------------------------------------
const script = (id) => readJSON(jobFile(id, 'script.json'));

async function doScript(id, args) {
  const job = getJob(id);
  if (job.demo) saveScript(id, readJSON(at('samples/demo-script.json')), { skipped: 'the demo script is built in' });
  else if (job.story) {
    note(id, 'Reading the story'); const { lines, script: s, notes } = makeStory(job);
    if (job.speak) {
      const said = JSON.stringify(lines.map((l) => [l.voice, l.text, l.pitch]));
      if (!has(id, 'own-audio.mp3') || readJSON(jobFile(id, 'said.json'), null) !== said) {
        note(id, 'Making the voices');
        const { audio, times } = await stages.speakStory(lines.map(({ voice, text, pitch }) => ({ voice, text, pitch })), (n, of) => note(id, `Making the voices, part ${Math.min(n + 1, of)} of ${of}`));
        fs.copyFileSync(uploadFile(audio), jobFile(id, 'own-audio.mp3')); fs.rmSync(jobFile(id, 'voice.json'), { force: true });
        if (times.every(Boolean)) writeJSON(jobFile(id, 'cues.json'), times.map(([from, to], i) => ({ text: s.scenes[i].narration, from, to, line: true }))); else fs.rmSync(jobFile(id, 'cues.json'), { force: true });
        writeJSON(jobFile(id, 'said.json'), said);
      }
    }
    saveScript(id, s, { skipped: 'you wrote this story yourself', problems: notes });
  }
  else if (job.own) {
    if (job.speak && !has(id, 'own-audio.mp3')) {
      note(id, 'Making the voice');
      const token = await stages.speakText({ text: fs.readFileSync(jobFile(id, 'speak.txt'), 'utf8'), voice: job.speak, style: job.manner }, (n, of) => note(id, `Making the voice, part ${Math.min(n + 1, of)} of ${of}`));
      fs.copyFileSync(uploadFile(token), jobFile(id, 'own-audio.mp3'));
    }
    note(id, 'Preparing your script'); await makeOwnScript(job); taught(id); updateJob(id, { matched: MATCHING });
  }
  else { note(id, args.note ? 'Rewriting the script' : 'Researching and writing'); await stages.makeScript(job, args); setStyle(id, job.style); }
  if (job.auto) return produceAgain(id, {}); // one of many: it goes straight on
  set(id, { status: 'script_review', error: null }); previewSoon(id);
}
/** Shows for a word what the owner chose for it before. */
function taught(id) {
  const job = getJob(id), { script: s, used } = applyShows(businessOf(job), script(id));
  if (!used.length) return;
  const styled = restyle(s, styleOf(job.style));
  if (validateScript(styled, { strictLength: false }).length) return;
  saveScript(id, styled, readJSON(jobFile(id, 'review.json'), null));
  updateJob(id, { learned: [...new Set([...(job.learned ?? []), ...used.map((w) => `your picture choice for ${w}`)])].slice(0, 20) });
}

/** Redraws a script's pictures in another style. The words, timing and graphs stay. */
function setStyle(id, style) {
  if (!has(id, 'script.json')) return;
  const old = script(id), s = restyle(old, styleOf(style));
  if (JSON.stringify(s) === JSON.stringify(old)) return;
  const bad = validateScript(s, { strictLength: false });
  if (bad.length) throw new Error(bad.join('; '));
  saveScript(id, s, readJSON(jobFile(id, 'review.json'), null));
}

// Raised when matching improves: a reel matched by an older version is matched again when its style changes.
export const MATCHING = 6;
async function doVisuals(id) {
  note(id, 'Matching visuals to your words');
  const s = await direct(script(id), { style: styleOf(getJob(id).style), means: memory(businessOf(getJob(id))).means, english: getJob(id).own ? await hiddenEnglish(getJob(id)) : [] });
  updateJob(id, { matched: MATCHING });
  s.cover.title = tidyEnd(s.cover.title.replace(/^["“”]+(?=[^"“”]*$)/u, ''));
  const bad = validateScript(s);
  if (bad.length) throw new Error(bad.join('; '));
  saveScript(id, s, readJSON(jobFile(id, 'review.json'), null)); taught(id);
}

/** The animation skill chosen as the opening takes the place of the first pictures. The voice and captions stay as they are. */
async function withOpening(job, t) {
  if (!job.opening || !t.shots?.length) return t;
  note(job.id, 'Making the opening clip');
  const clip = await useSkill(job.opening, jobFile(job.id, '.public'), 'opening.mp4', { onProgress: (p) => note(job.id, `Making the opening clip, ${p}%`) }), end = openingEnd(t.shots, Math.round(clip.seconds * t.fps), t.frames);
  setPicture(t, 0, end, { ...clip, part: end, offset: 0 });
  writeJSON(jobFile(job.id, 'timeline.json'), t);
  return t;
}
/** Videos of one recording in several styles share its timing, so the voice is listened to once and the captions are the same in all of them. */
function shareVoice(job) {
  if (!job.set || !job.audio || has(job.id, 'voice.json')) return;
  const from = listJobs().find((j) => j.set === job.set && j.id !== job.id && has(j.id, 'voice.json') && has(j.id, 'voice.mp3'));
  if (from) for (const f of ['voice.mp3', 'voice.json']) fs.copyFileSync(jobFile(from.id, f), jobFile(job.id, f));
}
async function doProduce(id, { revoice, reclips, swap = null, noVoice, macVoice, coverOnly, visuals } = {}) {
  if (visuals) await doVisuals(id);
  let job = coverOnly ? getJob(id) : refreshKit(id);
  if (noVoice !== undefined) job = updateJob(id, { noVoice });
  if (macVoice !== undefined) job = updateJob(id, { macVoice: macVoice === true });
  const s = script(id);
  const bad = validateScript(s, { strictLength: false });
  if (bad.length) throw new Error(`script.json is not valid: ${bad.join('; ')}`);
  note(id, 'Making the voice'); shareVoice(job);
  const voice = await stages.makeVoice(job, s, { mode: job.audio ? 'own' : job.demo || job.macVoice ? 'mac' : job.noVoice ? 'silent' : 'real', force: revoice });
  note(id, 'Finding pictures');
  const clips = await stages.fetchClips(job, s, sceneSeconds(voice), { fresh: reclips, only: swap, onProgress: (n, of) => note(id, `Finding pictures, ${n} of ${of}`) });
  const found = await fetchFixPictures(job, clips);
  const timeline = await mouths(job, dressUp(job, await applyFixes(job, await withOpening(job, stages.buildTimeline(job, s, voice, clips)), found, voice.key)));
  if (timeline.cover && timeline.shots) { coverArt(timeline, job.cover?.pic); writeJSON(jobFile(id, 'timeline.json'), timeline); }
  updateJob(id, { look: timeline.look, music: timeline.musicFile });
  if (!coverOnly) await stages.renderReel(id, timeline, { onProgress: (p) => note(id, `Rendering video ${p}%`) });
  dropTries(id);
  note(id, 'Making the cover');
  await stages.renderCover(id, timeline);
  note(id, 'Checking quality');
  const qc = await stages.qualityCheck(job);
  set(id, { status: 'final_review', error: null, ...(job.auto && { auto: false }), qc: qc.result, renders: (job.renders ?? 0) + 1 });
}

/** Finds the pictures and draws one small frame of each. Free: a paid voice is never made or replaced here. */
async function doPreview(id, { swap = null } = {}) {
  if (getJob(id).status !== 'script_review') return; // approved or rejected meanwhile
  const job = refreshKit(id);
  const s = script(id), paid = readJSON(jobFile(id, 'voice.json'), {}).kind === 'elevenlabs' && ['voice.json', 'voice.mp3'].filter((f) => has(id, f));
  if (paid) for (const f of paid) fs.copyFileSync(jobFile(id, f), jobFile(id, `.paid-${f}`));
  try {
    note(id, 'Matching the words to the voice');
    const voice = await stages.makeVoice(job, s, { mode: job.audio ? 'own' : 'mac' });
    fs.copyFileSync(jobFile(id, 'voice.mp3'), jobFile(id, 'preview.mp3'));
    note(id, 'Finding pictures');
    const clips = await stages.fetchClips(job, s, sceneSeconds(voice), { only: swap, onProgress: (n, of) => note(id, `Finding pictures, ${n} of ${of}`) });
    const t = await mouths(job, dressUp(job, await withOpening(job, stages.buildTimeline(job, s, voice, clips))));
    updateJob(id, { look: t.look, music: t.musicFile });
    note(id, 'Drawing the pictures');
    await stages.makePreview(getJob(id), s, t, clips, (n, of) => note(id, `Drawing the pictures, ${n} of ${of}`));
    updateJob(id, { previewError: null });
  } catch (e) { console.error(`[${id}] preview: ${e.message}`); updateJob(id, { previewError: e.message }); }
  finally { if (paid) for (const f of paid) moveFile(jobFile(id, `.paid-${f}`), jobFile(id, f)); }
}
const preview = (id, args) => { enqueue(id, 'preview', () => doPreview(id, args)); };
const previewSoon = (id) => { if (options.preview && getJob(id).status === 'script_review') preview(id); };

async function doPost(id) {
  note(id, 'Posting to Instagram');
  try { await stages.postReel(id); set(id, { status: 'posted', error: null }); }
  catch (e) {
    const unsure = getJob(id).posts.instagram?.state === 'publishing';
    set(id, { status: 'ready_to_post', error: unsure ? `Instagram did not confirm. Check the app before trying again. (${e.message})` : `Instagram: ${e.message}` });
  }
}

// --- actions ------------------------------------------------------------------------
/** A photo chosen by hand is let go when another picture takes its place. */
function unpick(id, key) {
  const s = script(id), [i, k] = String(key).split('.').map(Number), x = s.scenes[i], all = [x?.visual, x?.shots?.[k ?? 0]?.visual].filter((v) => v?.pick);
  if (all.length) { for (const v of all) delete v.pick; writeJSON(jobFile(id, 'script.json'), s); }
}
const produceAgain = (id, args) => { set(id, { status: 'producing', error: null }); enqueue(id, 'produce', () => doProduce(id, args)); };
const ACTIONS = {
  approve_script: { from: ['script_review'], run: produceAgain },
  preview: { from: ['script_review'], run: (id) => preview(id) },
  // The video takes the details of its folder, or of another one.
  profile: { from: ['script_review', 'final_review'], run: (id, { profile }) => {
    const kit = useProfile(id, profile ?? folderOf(getJob(id)));
    set(id, { kit, biz: kit.id, brand: kit.name });
    if (getJob(id).status === 'final_review') produceAgain(id, {}); else previewSoon(id);
  } },
  // To another folder. A finished video stays as it is until it is made again.
  move: { from: ['script_review', 'final_review', 'ready_to_post', 'posted', 'rejected', 'failed'], run: (id, { profile }) => {
    if (getJob(id).status === 'script_review') return ACTIONS.profile.run(id, { profile });
    if (folderOf({ biz: profile }) !== profile) throw new Error('Choose a business from the list');
    set(id, { biz: profile });
  } },
  rewrite: { from: ['script_review'], run: (id, { note: text = '' }) => {
    if (getJob(id).demo || getJob(id).own) throw new Error('AI does not rewrite this script. Edit it by hand instead.');
    if (!String(text).trim()) throw new Error('Say what to change');
    set(id, { status: 'scripting' }); enqueue(id, 'script', () => doScript(id, { note: String(text).slice(0, 1000) }));
  } },
  // The whole story is written again: the voices are only made again when what is said, or who says it, changed.
  story: { from: ['script_review', 'final_review'], run: (id, { text, title }) => {
    const job = getJob(id); if (!job.story) throw new Error('This video is not a story');
    castFor(id, String(text ?? '')); saveStory(id, String(text ?? ''));
    set(id, { status: 'scripting', error: null, ...(String(title ?? '').trim().length >= 5 && { question: String(title).trim().slice(0, 100) }) });
    enqueue(id, 'script', () => doScript(id, {}));
  } },
  edit_script: { from: ['script_review'], run: (id, { script: raw }) => {
    if (getJob(id).story) throw new Error('Change the story itself instead');
    const s = sanitizeScript(raw ?? {});
    for (const x of s.scenes ?? []) for (const [k, v] of (x.shots ?? []).entries()) if (v.visual?.query === '' || v.visual?.name === '' || v.visual?.text === '' || v.visual?.names?.length === 0 || v.visual?.data?.length < 2) throw new Error(`"${x.on_screen}", visual ${k + 1}: ${v.visual.data ? 'write the graph like this: 2020: 45, 2024: 80' : 'say what to show'}`);
    const bad = validateScript(s);
    if (bad.length) throw new Error(bad.join('; '));
    const review = readJSON(jobFile(id, 'review.json'), {}), before = script(id);
    remember(getJob(id), (biz) => learnScript(biz, before, s));
    saveScript(id, s, { ...review, edited: true });
    set(id, { edited: true, error: null }); previewSoon(id);
  } },
  // The owner says what a word is in English. It is remembered for the business, and the pictures are chosen again.
  means: { from: ['script_review', 'final_review'], run: (id, { words }) => {
    if (getJob(id).demo || !getJob(id).own) throw new Error('This works for your own scripts');
    const list = Object.entries(words ?? {}).filter(([, en]) => String(en ?? '').trim()).slice(0, 20); if (!list.length) throw new Error('Write what at least one word is in English');
    for (const [w, en] of list) teach(businessOf(getJob(id)), w, en);
    return ACTIONS.match_visuals.run(id);
  } },
  match_visuals: { from: ['script_review', 'final_review'], run: (id) => {
    if (getJob(id).status === 'final_review') return produceAgain(id, { visuals: true });
    set(id, { status: 'scripting', error: null });
    enqueue(id, 'visuals', async () => { await doVisuals(id); set(id, { status: 'script_review' }); previewSoon(id); });
  } },
  style: { from: ['script_review', 'final_review'], run: (id, { style }) => {
    if (!Object.hasOwn(STYLES, style)) throw new Error(`Choose ${Object.keys(STYLES).join(', ')}`);
    if (getJob(id).demo) throw new Error('The demo keeps its own look');
    remember(getJob(id), (biz) => learnStyle(biz, style));
    const old = getJob(id).own && getJob(id).matched !== MATCHING;
    if (old) { set(id, { style }); return ACTIONS.match_visuals.run(id); }
    setStyle(id, style); set(id, { style });
    if (getJob(id).status === 'final_review') produceAgain(id, {}); else previewSoon(id);
  } },
  captions: { from: ['script_review', 'final_review'], run: (id, { look }) => {
    const words = readLook(look);
    if ((words ?? null) === captionLook(getJob(id).captionLook)) return;
    set(id, { captionLook: words });
    if (getJob(id).status === 'final_review') produceAgain(id, {});
  } },
  brand: { from: ['script_review', 'final_review'], run: (id, { brand }) => {
    const name = cleanBrand(brand ?? '');
    if (name === getJob(id).brand) return;
    set(id, { brand: name });
    if (getJob(id).status === 'final_review') produceAgain(id, {}); else previewSoon(id);
  } },
  refs: { from: ['script_review', 'final_review', 'ready_to_post'], run: (id, { refs }) => {
    const list = readRefs(refs), job = getJob(id);
    if (JSON.stringify(list) === JSON.stringify(job.refs ?? [])) return;
    set(id, { refs: list });
    if (job.status === 'script_review') previewSoon(id); else produceAgain(id, {});
  } },
  fix: { from: ['final_review', 'ready_to_post', 'posted'], run: (id, { fixes }) => {
    const list = readFixes(id, fixes, readJSON(jobFile(id, 'voice.json'), {}).key);
    saveFixes(id, list);
    remember(getJob(id), (biz) => { for (const x of list) if (x.kind === 'caption' && x.text) learnWords(biz, x.was, x.text); });
    produceAgain(id, {});
  } },
  undo_fix: { from: ['final_review', 'ready_to_post', 'posted', 'failed'], run: (id) => { undoFixes(id); produceAgain(id, {}); } },
  post_text: { from: ['final_review', 'ready_to_post', 'posted'], run: (id, { platform, text }) => {
    savePostText(id, platform, text);
    if (getJob(id).status === 'ready_to_post') stages.buildPack(getJob(id));
  } },
  back_to_script: { from: ['final_review'], run: (id) => set(id, { status: 'script_review' }) },
  swap: { from: ['script_review', 'final_review'], run: (id, { scene, key }) => {
    const all = wants(script(id)), w = key !== undefined ? all.find((x) => x.key === String(key)) : all.find((x) => x.scene === Number(scene) - 1);
    if (!w) throw new Error('That scene has no photo or clip to swap');
    unpick(id, w.key);
    remember(getJob(id), (biz) => learnAvoid(biz, w.query, readJSON(jobFile(id, 'broll.json'), {})[w.key]?.id));
    if (getJob(id).status === 'script_review') preview(id, { swap: w.key }); else produceAgain(id, { swap: w.key });
  } },
  own_picture: { from: ['script_review', 'final_review'], run: (id, { key, image }) => {
    const w = wants(script(id)).find((x) => x.key === String(key)), file = `broll/own${image}.jpg`;
    if (!w || !/^[a-f0-9]{16}$/.test(image ?? '') || !has(id, file)) throw new Error('Choose the picture again');
    unpick(id, w.key);
    const clips = readJSON(jobFile(id, 'broll.json'), {});
    clips[w.key] = { id: `own${image}`, own: true, photo: true, thing: w.kind === 'app', query: w.query, file, ratio: 1.5, title: 'Your own image', by: 'you', license: '', page: '' };
    writeJSON(jobFile(id, 'broll.json'), clips);
    remember(getJob(id), (biz) => learnOwn(biz, w.query, jobFile(id, file), image));
    if (getJob(id).status === 'script_review') preview(id); else produceAgain(id, {});
  } },
  opening: { from: ['script_review', 'final_review'], run: (id, { opening }) => {
    set(id, { opening: readUse(opening) });
    if (getJob(id).status === 'script_review') preview(id); else produceAgain(id, {});
  } },
  revoice: { from: ['final_review'], run: (id) => getJob(id).audio ? (() => { throw new Error('This reel uses your own recording'); })() : produceAgain(id, { revoice: true }) },
  reclips: { from: ['final_review'], run: (id) => produceAgain(id, { reclips: true }) },
  rerender: { from: ['final_review'], run: (id) => produceAgain(id, {}) },
  cover: { from: ['final_review'], run: (id, { title, subtitle, style, photo, pic }) => {
    const cover = { ...getJob(id).cover };
    if (title !== undefined) { if (!String(title).trim() || title.length > 40) throw new Error('The cover title must be 1 to 40 characters'); cover.title = String(title).trim(); }
    if (subtitle !== undefined) cover.subtitle = String(subtitle).slice(0, 50);
    if (style === 'next') cover.style = ((cover.style ?? 0) + 1) % 3;
    if (Number.isFinite(pic) && pic >= 0 && pic < 3600) cover.pic = pic;
    if (photo === 'next') cover.photo = (cover.photo ?? 0) + 1;
    updateJob(id, { cover });
    produceAgain(id, { coverOnly: true });
  } },
  approve_video: { from: ['final_review'], run: (id, { force } = {}) => {
    if (getJob(id).qc === 'fail' && !force) throw new Error('The quality check failed. Fix it, or choose "Approve anyway".');
    stages.buildPack(getJob(id));
    set(id, { status: 'ready_to_post', readyAt: new Date().toISOString() });
  } },
  reopen: { from: ['ready_to_post'], run: (id) => set(id, { status: 'final_review' }) },
  post_instagram: { from: ['ready_to_post'], run: (id, { force } = {}) => {
    const job = getJob(id);
    if (job.demo || job.noVoice || job.macVoice) throw new Error('Demo, silent and stand-in voice reels cannot be posted automatically');
    if (job.posts.instagram && !force) throw new Error('This may already be on Instagram. Check the app first.');
    set(id, { status: 'posting', error: null }); enqueue(id, 'post', () => doPost(id));
  } },
  posted: { from: ['final_review', 'ready_to_post'], run: (id) => {
    if (getJob(id).demo) throw new Error('Demo reels cannot be marked as posted');
    set(id, { status: 'posted', postedAt: new Date().toISOString() });
  } },
  reject: { from: ['script_review', 'final_review', 'ready_to_post', 'failed'], run: (id) => set(id, { status: 'rejected' }) },
  retry: { from: ['failed'], run: (id) => {
    const job = getJob(id);
    if (job.failedAt === 'visuals') { set(id, { status: 'script_review', error: null }); return; }
    const produce = job.failedAt === 'produce' && has(id, 'script.json');
    if (!produce && !job.demo && !job.own) assertSetup();
    set(id, { status: produce ? 'producing' : 'scripting', error: null });
    enqueue(id, produce ? 'produce' : 'script', () => (produce ? doProduce(id) : doScript(id, {})));
  } },
  views: { from: ['posted'], run: (id, { views }) => {
    const n = Number(String(views).replace(/[,\s]/g, ''));
    if (!Number.isInteger(n) || n < 0) throw new Error('Views must be a whole number');
    set(id, { views: n });
  } },
};
// What only makes sense for videos made of found pictures.
const NOT_STORY = ['opening', 'rewrite', 'edit_script', 'means', 'match_visuals', 'style', 'swap', 'own_picture', 'reclips', 'revoice'];
export const actionsFor = (job) => Object.keys(ACTIONS).filter((a) => ACTIONS[a].from.includes(job.status) && !(job.story ? NOT_STORY.includes(a) : a === 'story') && !(a === 'revoice' && job.audio) && !(['match_visuals', 'means'].includes(a) && !job.own) && !(a === 'undo_fix' && !listFixes(job.id).length) && !(a === 'style' && job.demo) && !(a === 'rewrite' && (job.own || job.demo)));

/** Checks the state first, so a double tap or an old button does nothing twice. */
export function act(id, name, args = {}) {
  const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
  if (!action) throw new Error(`Unknown action "${name}"`);
  const job = getJob(id);
  if (job.story && NOT_STORY.includes(name)) throw new Error('A story is changed by writing it again');
  if (!action.from.includes(job.status)) throw new Error(`This reel is now "${job.status.replaceAll('_', ' ')}", so that no longer applies`);
  action.run(id, args ?? {});
  return getJob(id);
}

/** Gives a new video its business. A name typed by hand wins over the business's own. */
function kitted(job, { profile, brand }) {
  if (!profile) return job;
  const kit = useProfile(job.id, profile);
  return updateJob(job.id, { kit, biz: kit.id, brand: cleanBrand(brand) ?? kit.name });
}
/** After a folder's details change, the videos in it that are not made yet take them. */
export function folderChanged(biz) { for (const j of listJobs()) if (j.status === 'script_review' && j.kit && folderOf(j) === biz) set(j.id, refreshKit(j.id)); }

export function start(topic) {
  if (!topic.demo) assertSetup(); // say so now, not after the reel has failed
  const words = readLook(topic.captionLook), job = kitted(createJob(topic), topic);
  if (words) job.captionLook = updateJob(job.id, { captionLook: words }).captionLook;
  bus.emit('job', job);
  enqueue(job.id, 'script', () => doScript(job.id, {}));
  return job;
}

/** A reel from the owner's own words. Needs no AI; with dress, AI picks only visuals, titles and captions. */
export function startOwn({ title, text, dress = false, audio = null, style, brand, profile, refs, opening, captionLook: look, speak = null, manner, phone = false, batch, auto = false, set: together = null, setN = 0 }) {
  cleanBrand(brand);
  const sources = readRefs(refs), start = readUse(opening), words = readLook(look);
  const own = readOwn(text), known = own.cues ? { used: [] } : applyWords(profile || 'main', own.text);
  if (known.used.length) own.text = known.text;
  const question = titleFor(title, splitScenes(own.text));
  if (audio) uploadFile(audio);
  const job = createJob({ question: question.length < 5 ? `${question} video` : question, own: true, dress: dress === true, audio: Boolean(audio || speak), language: detectLanguage(own.text), style, brand });
  kitted(job, { profile, brand });
  updateJob(job.id, { ...(start && { opening: start }), ...(words && { captionLook: words }), ...(sources.length && { refs: sources }), ...(known.used.length && { learned: known.used.slice(0, 20) }), ...(speak && { speak }), ...(speak && manner && { manner }), ...(phone && { phone: true }), ...(auto && { auto: true, batch }), ...(together && { set: together, setN }) });
  if (speak) fs.writeFileSync(jobFile(job.id, 'speak.txt'), known.used.length ? applyWords(profile || 'main', String(text)).text : String(text));
  saveOwn(job.id, own, audio);
  bus.emit('job', job);
  enqueue(job.id, 'script', () => doScript(job.id, {}));
  return job;
}

/** A story with the owner's characters. voice: 'cast' (each has a voice) or an uploaded recording of the whole story. */
export function startStory({ title, text, audio = null, narrator, brand, profile, refs }) {
  cleanBrand(brand); const sources = readRefs(refs); if (audio) uploadFile(audio);
  const { first } = castFor(null, String(text ?? '')), name = titleFor(title, [first]);
  const job = createJob({ question: name.length < 5 ? `${name} story` : name, own: true, audio: true, language: detectLanguage(first), style: '3d', brand });
  kitted(job, { profile, brand });
  updateJob(job.id, { story: true, ...(audio ? {} : { speak: 'cast' }), ...(/^[a-z0-9]{1,16}$/.test(narrator ?? '') && { narrator }), ...(sources.length && { refs: sources }) });
  saveStory(job.id, String(text)); castFor(job.id, String(text));
  if (audio) fs.copyFileSync(uploadFile(audio), jobFile(job.id, 'own-audio.mp3'));
  bus.emit('job', getJob(job.id));
  enqueue(job.id, 'script', () => doScript(job.id, {}));
  return getJob(job.id);
}

/** One of many goes on by itself after a restart, but not for ever if it is what stops the app. */
function carryOn(j) {
  const produce = j.status === 'producing' && has(j.id, 'script.json');
  const job = set(j.id, { status: produce ? 'producing' : 'scripting', restarts: (j.restarts ?? 0) + 1 });
  enqueue(j.id, produce ? 'produce' : 'script', () => (produce ? doProduce(j.id) : doScript(j.id, {})));
  return job;
}
/** After a crash or restart: anything that was mid-task becomes a retryable failure. */
export function recover() {
  if (lockOwner()) return [];
  fs.rmSync(lockFile(), { force: true });
  return listJobs().filter((j) => ['scripting', 'producing', 'posting'].includes(j.status)).map((j) =>
    j.status === 'posting'
      ? set(j.id, { status: 'ready_to_post', posts: { ...j.posts, instagram: { state: 'unknown' } }, error: 'Stopped while posting. Check Instagram before trying again.' })
      : j.auto && (j.restarts ?? 0) < 2 ? carryOn(j)
      : set(j.id, { status: 'failed', failedAt: j.status === 'producing' ? 'produce' : 'script', error: 'Stopped before finishing' }));
}

export const waitingStock = () => listJobs().filter((j) => j.status === 'ready_to_post' && !j.demo).sort((a, b) => (a.readyAt ?? '').localeCompare(b.readyAt ?? ''));
