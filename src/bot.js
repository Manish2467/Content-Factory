// Telegram control panel. Polls, so it needs no server or public address.
import fs from 'node:fs';
import path from 'node:path';
import { channel, env, need, stateDir } from './config.js';
import { http, readJSON, writeJSON, sleep } from './util.js';
import { getJob, listJobs, jobFile, has, ID } from './jobs.js';
import { CAPTION_LOOKS, captionLook } from './captionlooks.js';
import { STYLES, styleOf } from './styles.js';
import { act, bus, start, startOwn, progress, busy } from './pipeline.js';
import { ideas, find, bankCounts } from './bank.js';
import { displayText, loadTerms, pronunciationFile } from './normalize.js';
import { narrationLength, wants } from './script.js';
import { captionFor, phoneCopy, youtubeTitle } from './pack.js';
import { postInfo } from './posttext.js';
import { summary } from './usage.js';
import { connect, account } from './instagram.js';
import { writerReady } from './llm.js';
import { canSpeak, checkSpeech, listVoices, STYLES as MANNERS } from './speech.js';
import { listProfiles } from './profiles.js';
import { isHealth } from './refs.js';
import { randomBytes } from 'node:crypto';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const btn = (text, data) => ({ text, callback_data: data });
const LABEL = { scripting: '✍️ writing', script_review: '📝 script waiting for you', producing: '🎬 producing', final_review: '👀 video waiting for you', ready_to_post: '📦 ready to post', posting: '📤 posting', posted: '✅ posted', rejected: '❌ rejected', failed: '⚠️ failed' };
const stateFile = () => path.join(stateDir(), 'bot.json');

async function api(method, body) {
  const form = body instanceof FormData;
  const res = await http(`https://api.telegram.org/bot${need('TELEGRAM_BOT_TOKEN', 'the Telegram bot')}/${method}`, {
    method: 'POST', label: 'Telegram', retries: method === 'getUpdates' ? 0 : 2, timeout: form ? 600_000 : 60_000,
    ...(form ? { body } : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  return (await res.json()).result;
}
const chat = () => env('TELEGRAM_CHAT_ID');
/** Only the owner's private chat may control anything. */
export const allowed = (chatId, owner = chat()) => Boolean(owner) && String(chatId) === String(owner);

export function split(text, max = 3900) {
  const out = [''];
  for (const line of text.split('\n')) {
    if (out.at(-1).length + line.length + 1 > max) out.push('');
    out[out.length - 1] += (out.at(-1) ? '\n' : '') + line.slice(0, max);
  }
  return out;
}
async function send(text, keyboard) {
  const parts = split(text);
  for (const [i, part] of parts.entries()) {
    await api('sendMessage', { chat_id: chat(), text: part, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(keyboard && i === parts.length - 1 && { reply_markup: { inline_keyboard: keyboard } }) });
  }
}
async function sendFile(method, field, file, extra = {}) {
  const form = new FormData();
  form.set('chat_id', chat());
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  form.set(field, await fs.openAsBlob(file), path.basename(file));
  await api(method, form);
}

const STYLE_ICON = { photos: '🖼', animation: '🎬', '3d': '🧊', mix: '🔀', zach: '🧍', minecraft: '⛏', roblox: '🧱', lowpoly: '🔺', sims: '💎', ps2: '🎮', stick: '✏️', vox: '📰', kurzgesagt: '🪐', board: '🖍', line: '⚪️', papercut: '✂️', chalk: '🧑‍🏫', crayon: '🎨', redpaper: '🏮', shadow: '🎭', pixel: '👾', clay: '🏺', combine: '🌀' };
const styleRows = (job) => { const all = Object.keys(STYLES).filter((s) => s !== styleOf(job.style)).map((s) => btn(`${STYLE_ICON[s]} ${STYLES[s]}`, `style_${s}:${job.id}`)); return Array.from({ length: Math.ceil(all.length / 3) }, (_, i) => all.slice(i * 3, i * 3 + 3)); };
async function showScript(job) {
  const s = readJSON(jobFile(job.id, 'script.json')), r = readJSON(jobFile(job.id, 'review.json'), {});
  const lines = [`<b>${esc(s.title)}</b>`, `<i>${esc(job.question)}</i>`, ''];
  s.scenes.forEach((x, i) => lines.push(`<b>${i + 1}. ${esc(x.on_screen)}</b>`, esc(displayText(x.narration)), ''));
  lines.push(`${narrationLength(s)} characters`, r.skipped ? `⚠️ Not reviewed: ${esc(r.skipped)}` : `Review ${r.score}/10 (${Object.entries(r.scores ?? {}).map(([k, v]) => `${k} ${v}`).join(', ')})`);
  for (const p of r.problems ?? []) lines.push(`• ${esc(p)}`);
  lines.push('', '<b>Facts</b>');
  for (const f of s.facts) lines.push(`• [${f.confidence}] ${esc(f.claim)} ${esc(f.source)}`);
  await send(lines.join('\n'), [
    [btn('✅ Approve', `approve_script:${job.id}`), ...(job.own || job.demo ? [] : [btn('✏️ Rewrite', `ask_rewrite:${job.id}`)])],
    ...(job.demo ? [] : styleRows(job)),
    [btn('🔀 Different topic', `different:${job.id}`), btn('❌ Reject', `reject:${job.id}`)],
  ]);
}

// --- a video from a message: the owner sends a script, picks a style, and gets the finished video ---------------
const inRows = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const remember = (x) => writeJSON(stateFile(), { ...readJSON(stateFile(), {}), ...x });
/** Several sentences, several lines or a [direction]: the owner's own words, not a question to write about. */
export const isScript = (t) => t.trim().length >= 100 || /\n|\[[^\]]+\]/.test(t.trim()) || (t.match(/[।॥?!.](?=\s|$)/g) ?? []).length > 1;
function newDraft(message) {
  if (!canSpeak()) return send('The free voice is not installed on the computer, so I cannot speak a script. Use Upload audio + script in the app.');
  const refs = [], text = message.split('\n').filter((l) => { const m = /^\s*(?:sources?|references?|स्रोत)\s*[:：]\s*(.+)$/iu.exec(l); if (m) refs.push(m[1].trim()); return !m; }).join('\n').trim();
  if (text.replace(/\[[^[\]]*\]/g, '').trim().length < 15) return send('That is too short for a video. Send the whole script in one message.');
  const last = readJSON(stateFile(), {}).phone ?? {}, voices = listVoices(), all = listProfiles();
  const d = { id: randomBytes(3).toString('hex'), text, refs, biz: all.find((p) => p.id === last.biz)?.id ?? (all.length === 1 ? all[0].id : null), voice: (voices.find((v) => v.id === last.voice) ?? voices.findLast((v) => v.kind === 'trained') ?? voices[0]).id, manner: Object.hasOwn(MANNERS, last.manner ?? '') ? last.manner : 'plain', words: captionLook(last.words) ?? 'own' };
  checkSpeech({ text, voice: d.voice, style: d.manner }); // says now what is wrong, not after the wait
  remember({ draft: d }); return showDraft(d);
}
/** One message that changes as the owner taps. A business is asked for first, so the video lands in the right folder. */
function showDraft(d, menu = d.biz ? 'style' : 'biz', messageId) {
  const all = listProfiles(), voices = listVoices(), key = (x) => `d:${d.id}:${x}`, back = [btn('⬅️ Back', key('show'))], { notes, seconds } = checkSpeech({ text: d.text, voice: d.voice, style: d.manner });
  const rows = menu === 'biz' ? inRows(all.map((p) => btn(p.name.slice(0, 40), key(`biz=${p.id}`))), 2) : menu === 'voice' ? [...inRows(voices.map((v) => btn(`${v.id === d.voice ? '✓ ' : ''}${v.name}`, key(`voice=${v.id}`))), 2), back] : menu === 'words' ? [...inRows(Object.entries(CAPTION_LOOKS).map(([k, name]) => btn(`${k === (d.words ?? 'own') ? '✓ ' : ''}${name}`, key(`words=${k}`))), 2), back] : menu === 'manner' ? [...inRows(Object.entries(MANNERS).map(([k, m]) => btn(`${k === d.manner ? '✓ ' : ''}${m.name}`, key(`manner=${k}`))), 2), back]
    : [...inRows(Object.entries(STYLES).map(([k, name]) => btn(`${STYLE_ICON[k]} ${name}`, key(`style=${k}`))), 2), [btn('🎙 Change voice', key('voice')), btn('🎚 How it speaks', key('manner'))], [btn('💬 How the words look', key('words')), ...(all.length > 1 ? [btn('🏢 Change business', key('biz'))] : []), btn('❌ Cancel', key('cancel'))]];
  const ask = { biz: 'Which business is this video for?', voice: 'Which voice should read it?', manner: 'How should it speak?', words: 'How should the words on the screen look?', style: 'Which style do you want? Tap one and I start.' }[menu];
  return edit([`📝 <b>Got your script</b>, about ${seconds} seconds of speech.`, ...(d.biz ? [`Business: <b>${esc(all.find((p) => p.id === d.biz)?.name)}</b>`] : []), `Voice: <b>${esc(voices.find((v) => v.id === d.voice)?.name)}</b>, ${MANNERS[d.manner].name.toLowerCase()}`, ...(captionLook(d.words) ? [`Words on the screen: <b>${CAPTION_LOOKS[d.words]}</b>`] : []), ...notes.map((n) => `🎭 ${esc(n)}`),
    ...(d.refs.length ? [`Sources: ${d.refs.length}`] : isHealth(d.text) ? ['ℹ️ This looks like a health video. To show sources in it, send the script again with a last line such as: Source: WHO'] : []), '', `<b>${ask}</b>`].join('\n'), rows, messageId);
}
async function edit(text, keyboard = [], messageId) {
  if (!messageId) return send(text, keyboard.length ? keyboard : undefined);
  await api('editMessageText', { chat_id: chat(), message_id: messageId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: keyboard } }).catch((e) => { if (!/not modified/i.test(e.message)) throw e; });
}
function onDraft(data, messageId) {
  const [, id, what = '', value = ''] = /^d:(\w+):(\w+)(?:=(.*))?$/.exec(data) ?? [], d = readJSON(stateFile(), {}).draft;
  if (!d || d.id !== id) return send('That script was used already, or a newer one came after it. Send it again to make another video.');
  if (what === 'cancel') { remember({ draft: null }); return edit('Cancelled. Send a script any time.', [], messageId); }
  if (['biz', 'voice', 'manner', 'words'].includes(what) && !value) return showDraft(d, what, messageId);
  const ok = { biz: () => listProfiles().some((p) => p.id === value), voice: () => listVoices().some((v) => v.id === value), manner: () => Object.hasOwn(MANNERS, value), words: () => Object.hasOwn(CAPTION_LOOKS, value), style: () => Object.hasOwn(STYLES, value) }[what];
  if (!ok) return showDraft(d, undefined, messageId);
  if (!ok()) return send('That choice is no longer there. Send the script again.');
  if (what !== 'style') { const next = { ...d, [what]: value }; remember({ draft: next, phone: { ...readJSON(stateFile(), {}).phone, [what]: value } }); return showDraft(next, undefined, messageId); }
  if (!d.biz) return showDraft(d, 'biz', messageId);
  remember({ draft: null }); // first, so a double tap makes one video
  let job; try { job = startOwn({ text: d.text, refs: d.refs.join('\n'), profile: d.biz, style: value, speak: d.voice, manner: d.manner, captionLook: d.words, phone: true, auto: true }); } catch (e) { remember({ draft: d }); throw e; }
  return watch(job.id, `🎬 <b>${esc(job.question)}</b>\n${STYLES[value]}`, messageId);
}
/** Keeps one message up to date while the video is made. The finished video comes as a new message, so the phone rings. */
const watched = new Map();
async function watch(id, head, messageId) {
  clearInterval(watched.get(id)); let said = '';
  const tell = async () => {
    const job = getJob(id), done = !['scripting', 'producing'].includes(job.status), now = done ? (job.status === 'failed' ? '⚠️ It stopped.' : '✅ Done.') : progress.get(id) ?? 'Starting';
    if (done) { clearInterval(watched.get(id)); watched.delete(id); }
    if (now !== said) { said = now; await edit(`${head}\n\n${esc(now)}${done ? '' : '\n<i>I will send the video here when it is ready. You can close Telegram.</i>'}`, [], messageId); }
  };
  if (!messageId) { const m = await api('sendMessage', { chat_id: chat(), text: `${head}\n\nStarting`, parse_mode: 'HTML' }); messageId = m?.message_id; if (!messageId) return; }
  const t = setInterval(() => tell().catch(() => {}), 8000); t.unref?.(); watched.set(id, t); await tell();
}
async function showFinished(job) {
  const s = readJSON(jobFile(job.id, 'script.json')), qc = readJSON(jobFile(job.id, 'qc.json'), { checks: [] }), { file, reduced } = await phoneCopy(job.id), bad = qc.checks.filter((c) => c.level === 'fail');
  const caption = [`✅ ${s.title}`, `${STYLES[styleOf(job.style)]}${job.kit?.name ? ` · ${job.kit.name}` : ''}`, ...bad.map((c) => `⛔ ${c.name}: ${c.detail}`), ...(reduced ? ['Smaller copy for Telegram. The full-quality file is on the computer.'] : [])].join('\n').slice(0, 1000);
  await sendFile('sendVideo', 'video', file, { supports_streaming: 'true', width: '1080', height: '1920', caption, reply_markup: JSON.stringify({ inline_keyboard: [
    [btn('✅ Good, give me the captions', `${bad.length ? 'approve_force' : 'approve_video'}:${job.id}`)], [btn('🎨 Try another style', `styles:${job.id}`), btn('💬 Other words look', `wordlooks:${job.id}`)],
    [...(wants(s).length ? [btn('🔁 Swap a picture', `ask_swap:${job.id}`)] : []), btn('❌ Reject', `reject:${job.id}`)]] }) });
}

async function showVideo(job) {
  if (job.phone) return showFinished(job);
  const s = readJSON(jobFile(job.id, 'script.json')), qc = readJSON(jobFile(job.id, 'qc.json'), { checks: [] });
  await sendFile('sendPhoto', 'photo', jobFile(job.id, 'cover.jpg'));
  const { file, reduced } = await phoneCopy(job.id);
  await sendFile('sendVideo', 'video', file, { supports_streaming: 'true', width: '1080', height: '1920', ...(reduced && { caption: 'Smaller copy for Telegram. The full-quality file is on the computer.' }) });
  const mark = { pass: '✅', warn: '⚠️', fail: '⛔' };
  const cost = summary(job.id).total;
  const pictures = wants(s).length > 0;
  await send([`<b>${esc(s.title)}</b>`, '', ...qc.checks.map((c) => `${mark[c.level]} ${c.name}: ${esc(c.detail)}`), '', `Estimated cost $${cost.toFixed(2)}`].join('\n'), [
    [qc.result === 'fail' ? btn('⛔ Approve anyway', `approve_force:${job.id}`) : btn('✅ Approve', `approve_video:${job.id}`), btn('❌ Reject', `reject:${job.id}`)],
    ...(pictures ? [[btn('🔁 Swap a picture', `ask_swap:${job.id}`), btn('🔎 Find new pictures', `reclips:${job.id}`)]] : []),
    ...(job.demo ? [] : styleRows(job)),
    [btn('🎙️ Re-voice', `revoice:${job.id}`), btn('🔄 Re-render', `rerender:${job.id}`), btn('💬 Words look', `wordlooks:${job.id}`)],
    [btn('🖼 Cover text', `ask_cover:${job.id}`), btn('🎨 Cover style', `cover_style:${job.id}`), btn('🧑 Cover photo', `cover_photo:${job.id}`)],
    [btn('📝 Back to script', `back_to_script:${job.id}`), btn('📤 I posted it', `posted:${job.id}`)],
  ]);
}

export async function sendPack(job) {
  const s = readJSON(jobFile(job.id, 'script.json'));
  await sendFile('sendDocument', 'document', jobFile(job.id, 'cover.png'));
  const { file, reduced } = await phoneCopy(job.id);
  await sendFile('sendDocument', 'document', file, reduced ? { caption: 'Smaller copy: Telegram allows bots 50 MB. The full-quality file is in the pack folder on the computer.' } : {});
  if (has(job.id, 'pack/subtitles.srt')) await sendFile('sendDocument', 'document', jobFile(job.id, 'pack/subtitles.srt'));
  await send(`<b>YouTube title</b>\n<code>${esc(youtubeTitle(s, postInfo(job.id)))}</code>`);
  for (const p of channel().platforms) await send(`<b>${p}</b>\n<code>${esc(captionFor(p, s, readJSON(jobFile(job.id, 'broll.json'), {}), postInfo(job.id)))}</code>`);
  await send('Everything above is ready to post.', [[...(account() && !job.demo ? [btn('📸 Post to Instagram', `post_instagram:${job.id}`)] : []), btn('📤 I posted it', `posted:${job.id}`)], [btn('↩️ Reopen', `reopen:${job.id}`)]]);
}

async function onJob(job) {
  if (job.status === 'script_review') return showScript(job);
  if (job.status === 'final_review') return showVideo(job);
  if (job.status === 'ready_to_post' && job.phone && !job.error) return sendPack(job);
  if (job.status === 'ready_to_post') return job.error ? send(`⚠️ ${esc(job.error)}`) : send(`📦 <b>${esc(job.question)}</b> is ready. ${env('POST_AT') ? `I'll send the pack at ${env('POST_AT')}, or tap below.` : ''}`, [[btn('Send the pack now', `pack:${job.id}`)]]);
  if (job.status === 'posted' && job.posts?.instagram?.state === 'posted' && job.views === null) return send(`✅ Posted to Instagram: ${esc(job.question)}`);
  if (job.status === 'failed') return send(`⚠️ <b>${esc(job.question)}</b>\n${esc(job.error)}`, [[btn('🔄 Try again', `retry:${job.id}`), btn('❌ Reject', `reject:${job.id}`)]]);
}

let offered = [];
export async function offerIdeas(list) {
  offered = list;
  if (!list.length) return send('No matching unused topics. Type any question to use it.');
  await send(list.map((t, i) => `${i + 1}. ${esc(t.question)}\n<i>${esc(t.pillar)}</i>`).join('\n\n'), [list.map((_, i) => btn(String(i + 1), `idea:${i}`)), [btn('Show others', 'more')]]);
}

const HELP = `Send me a script and I make the video: I ask for the style, read it in your voice, and send the finished video here.
On its own line at the top you can say how to speak: [Curious, energetic tone. Start with a strong hook.]
For sources, add a line such as Source: WHO

/today make a reel now
/ideas pick from three topics
/find words find a topic
/myscript your text use your own script, word for word
/script anything waiting for you
/pack resend the oldest finished reel
/say word = how to say it
/instagram token connect Instagram
/stats record views
/cost /status /bank
/restart after the current task, /restart now
Or type one short question to make a reel about it (needs an AI key).`;

const awaiting = () => readJSON(stateFile(), {}).awaiting ?? null;
const await_ = (awaiting) => writeJSON(stateFile(), { ...readJSON(stateFile(), {}), awaiting });

function restart(now) {
  if (!process.env.CF_LAUNCHD) return send('Automatic restart only works after "npm run autostart -- install". Otherwise stop and start it in the terminal.');
  if (now || !busy()) { setTimeout(() => process.exit(0), 500); return send('Restarting.'); }
  const t = setInterval(() => { if (!busy()) { clearInterval(t); process.exit(0); } }, 1000);
  return send('I will restart after the current task.');
}

async function onText(text, messageId) {
  const wait = awaiting();
  if (wait && !text.startsWith('/')) {
    await_(null);
    if (wait.kind === 'rewrite') { act(wait.id, 'rewrite', { note: text }); return send('Rewriting.'); }
    if (wait.kind === 'cover') { act(wait.id, 'cover', { title: text }); return send('Making the new cover.'); }
    if (wait.kind === 'views') { act(wait.id, 'views', { views: text }); return send('Saved. Themes that do well come up more often.'); }
  }
  await_(null);
  const [, cmd, rest = ''] = /^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/.exec(text) ?? [null, null, text];
  if (!cmd) {
    if (isScript(text) || (!writerReady() && /[\u0900-\u097f]/.test(text))) return newDraft(text);
    if (!writerReady()) return send('Send me the script for your video, in Nepali or English. I will ask which style you want and send back the finished video.');
    if (text.trim().length < 5) return send('Type a full question, or /help.');
    return start({ question: text }) && send('On it. I will send the script soon.');
  }
  switch (cmd) {
    case 'today': { const [t] = ideas(1); if (!t) return send('The Curiosity Bank is empty.'); start(t); return send(`Working on: <b>${esc(t.question)}</b>`); }
    case 'ideas': return offerIdeas(ideas(3));
    case 'find': return offerIdeas(find(rest, 5));
    case 'myscript': return rest.trim() ? newDraft(rest) : send('Just send the script as a message.');
    case 'script': {
      const open = listJobs().filter((j) => ['script_review', 'final_review', 'ready_to_post', 'failed'].includes(j.status)).slice(0, 5);
      if (!open.length) return send('Nothing is waiting for you.');
      return send('Waiting for you:', open.map((j) => [btn(`${LABEL[j.status].split(' ')[0]} ${j.question}`.slice(0, 60), `show:${j.id}`)]));
    }
    case 'pack': { const j = listJobs().filter((x) => x.status === 'ready_to_post').at(-1); return j ? sendPack(j) : send('No finished reel is waiting.'); }
    case 'say': {
      const m = /^(.{1,60}?)\s*=\s*(.{1,120})$/.exec(rest.trim());
      if (!m) return send('Use: /say Khalti = खल्ती');
      writeJSON(pronunciationFile, { ...loadTerms(), [m[1].trim()]: m[2].trim() });
      return send(`Saved. "${esc(m[1].trim())}" is now read as "${esc(m[2].trim())}". Use Re-voice to apply it to a finished reel.`);
    }
    case 'instagram': {
      if (!rest.trim()) return send(account() ? `Connected as @${esc(account().username)}` : 'Use: /instagram your-token');
      await api('deleteMessage', { chat_id: chat(), message_id: messageId }).catch(() => {}); // keep the token out of the chat
      return send(`Connected as @${esc(await connect(rest.trim()))}. I tried to delete your message with the token.`);
    }
    case 'stats': { const js = listJobs().filter((j) => j.status === 'posted').slice(0, 8); return js.length ? send('Pick a reel, then send its total views:', js.map((j) => [btn(`${j.views ?? '?'} · ${j.question}`.slice(0, 60), `ask_views:${j.id}`)])) : send('No posted reels yet.'); }
    case 'cost': { const u = summary(); return send([`<b>${u.month}</b>: $${u.total.toFixed(2)} of $${u.budget.toFixed(2)} (estimate)`, ...Object.entries(u.by).map(([k, v]) => `${k}: $${v.toFixed(2)}`)].join('\n')); }
    case 'status': return send(listJobs().slice(0, 8).map((j) => `${LABEL[j.status]} · ${esc(j.question)}${progress.get(j.id) ? `\n   ${progress.get(j.id)}` : ''}`).join('\n') || 'No reels yet.');
    case 'bank': { const b = bankCounts(); return send([`${b.unused} of ${b.total} questions left`, ...Object.entries(b.pillars).map(([k, v]) => `${k}: ${v}`)].join('\n')); }
    case 'restart': return restart(rest.trim() === 'now');
    default: return send(esc(HELP));
  }
}

async function onButton(data, messageId) {
  if (data.startsWith('d:')) return onDraft(data, messageId);
  if (data === 'more') return offerIdeas(ideas(12).sort(() => Math.random() - 0.5).slice(0, 3));
  const cut = data.indexOf(':'), name = data.slice(0, cut), id = data.slice(cut + 1);
  if (name === 'idea') { const t = offered[Number(id)]; if (!t) return send('That list is old. Send /ideas again.'); offered = []; start(t); return send(`Working on: <b>${esc(t.question)}</b>`); }
  if (!ID.test(id)) return;
  const job = getJob(id);
  switch (name.startsWith('style_') ? 'style' : name.startsWith('words_') ? 'words' : name) {
    case 'wordlooks': return send('How should the words on the screen look?', inRows(Object.entries(CAPTION_LOOKS).filter(([k]) => k !== (captionLook(job.captionLook) ?? 'own')).map(([k, name]) => btn(name, `words_${k}:${id}`)), 3));
    case 'words': {
      const look = name.slice(6), j = act(id, 'captions', { look });
      if (j.phone && j.status === 'producing') return watch(id, `🎬 <b>${esc(j.question)}</b>\nWords: ${CAPTION_LOOKS[look]}`);
      return send(`Words: ${CAPTION_LOOKS[look]}. ${j.status === 'producing' ? 'Remaking the video.' : 'Saved for this video.'}`);
    }
    case 'show': return onJob(job);
    case 'pack': return sendPack(job);
    case 'ask_rewrite': await_({ kind: 'rewrite', id }); return send('What should change? Send one message.');
    case 'ask_cover': await_({ kind: 'cover', id }); return send('Send the new cover title (40 characters at most).');
    case 'ask_views': await_({ kind: 'views', id }); return send(`Total views for "${esc(job.question)}"?`);
    case 'ask_swap': { const s = readJSON(jobFile(id, 'script.json')); return send('Which picture?', wants(s).slice(0, 40).map((w) => [btn(`${w.scene + 1}. ${(w.label || w.query.split(';')[0]).slice(0, 40)}`, `sw${w.key.replaceAll('.', '_')}:${id}`)])); }
    case 'styles': return send('Which style? The voice stays the same.', styleRows(job));
    case 'style': {
      const j = act(id, 'style', { style: name.slice(6) });
      if (j.phone && j.status === 'producing') return watch(id, `🎬 <b>${esc(j.question)}</b>\n${STYLES[name.slice(6)]}`);
      return send(`${STYLES[name.slice(6)]}: ${j.status === 'producing' ? 'remaking the video.' : 'saved for this script.'}`);
    }
    case 'different': act(id, 'reject'); return offerIdeas(ideas(3));
    case 'cover_style': act(id, 'cover', { style: 'next' }); return send('Trying the next cover style.');
    case 'cover_photo': act(id, 'cover', { photo: 'next' }); return send('Trying the next cover photo.');
    case 'approve_force': act(id, 'approve_video', { force: true }); return;
    default: {
      const swap = /^sw(\d+(?:_\d+){0,2})$/.exec(name);
      const after = act(id, swap ? 'swap' : name, swap ? { key: swap[1].replaceAll('_', '.') } : {});
      if (['producing', 'scripting', 'posting'].includes(after.status)) return send('Working on it.');
      if (['rejected', 'posted'].includes(after.status)) return send('Done.');
    }
  }
}

export async function handle(update) {
  const from = update.message?.chat ?? update.callback_query?.message?.chat;
  if (!from) return;
  if (!allowed(from.id)) {
    // Setup help only; a stranger learns nothing but their own chat ID.
    if (!chat() && update.message?.text?.startsWith('/start')) await api('sendMessage', { chat_id: from.id, text: `Your chat ID is ${from.id}. Put it in .env as TELEGRAM_CHAT_ID and restart.` });
    return;
  }
  try {
    if (update.callback_query) {
      await api('answerCallbackQuery', { callback_query_id: update.callback_query.id }).catch(() => {});
      await onButton(update.callback_query.data ?? '', update.callback_query.message?.message_id);
    } else if (update.message?.text) await onText(update.message.text, update.message.message_id);
  } catch (e) { await send(`⚠️ ${esc(e.message)}`).catch(() => {}); }
}

export async function startBot() {
  let me; while (!me) try { me = await api('getMe', {}); } catch (e) { console.error(`Telegram did not answer: ${e.message}. Trying again in 30 seconds.`); await sleep(30_000); }
  console.log(`Telegram bot: @${me.username}${chat() ? '' : ' (send it /start to learn your chat ID)'}`);
  bus.on('job', (job) => { if (chat()) onJob(job).catch((e) => console.error(`Telegram: ${e.message}`)); });
  let offset = readJSON(stateFile(), {}).offset ?? 0;
  for (;;) {
    try {
      for (const u of await api('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query'] })) {
        offset = u.update_id + 1;
        writeJSON(stateFile(), { ...readJSON(stateFile(), {}), offset }); // saved first, so a crash cannot repeat a button
        await handle(u);
      }
    } catch (e) { console.error(e.message); await sleep(5000); }
  }
}
export const notify = (text) => (env('TELEGRAM_BOT_TOKEN') && chat() ? send(esc(text)) : console.log(text));
