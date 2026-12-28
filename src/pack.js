// The posting pack: video, cover, captions, subtitles and sources in one folder.
import fs from 'node:fs';
import { channel } from './config.js';
import { readJSON, writeFile, writeJSON, run, duration } from './util.js';
import { jobFile } from './jobs.js';
import { credit, needsCredit } from './photos.js';
import { makePosts, postInfo } from './posttext.js';
import { refsPost } from './refs.js';
import { detectLanguage } from './normalize.js';

const stamp = (sec) => {
  const ms = Math.max(0, Math.round(sec * 1000));
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3.6e6))}:${p(Math.floor(ms / 6e4) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
export const srt = (t) => t.captions.map((c, i) => `${i + 1}\n${stamp(c.from / t.fps)} --> ${stamp(c.to / t.fps)}\n${c.words.map((w) => w.text).join(' ')}\n`).join('\n');

/** @param info from postInfo(): the finished timeline, fixes, name and any text the owner saved */
export function captionFor(platform, script, clips = {}, info = {}) {
  const { body, tags } = makePosts(script, info)[platform];
  const sources = [...new Set(script.facts.map((f) => f.source).filter((s) => /^https?:/.test(s)))];
  // CC BY photos must be credited wherever the video is posted.
  const owed = [...new Map(Object.values(clips).filter(needsCredit).map((c) => [c.id, c])).values()];
  const long = platform === 'youtube' ? owed.map((c) => `${credit(c)} ${c.page}`).join('\n') : [...new Set(owed.map(credit))].join(', ');
  const thanks = owed.length ? `\n\nPhotos (Wikimedia Commons, cropped): ${platform === 'youtube' ? '\n' : ''}${long}`.slice(0, 1500) : '';
  const max = platform === 'youtube' || platform === 'facebook' ? 4900 : 2200;
  const mine = info.saved?.[platform], named = info.refs?.length ? `\n\n${refsPost(info.refs, script.language ?? detectLanguage(script.scenes[0].narration))}` : '';
  if (mine) { // the owner's own text, with any source or credit it lost
    const lost = (info.refs?.every((r) => mine.includes(r.url || r.name)) ?? true ? '' : named) + (owed.every((c) => mine.includes(credit(c))) ? '' : thanks);
    return lost ? `${mine.slice(0, max - lost.length)}${lost}` : mine;
  }
  const extra = named + (platform === 'youtube' && sources.length ? `\n\nSources:\n${sources.join('\n')}` : '');
  return `${body.slice(0, max - tags.length - extra.length - thanks.length - 2)}${extra}${thanks}\n\n${tags}`;
}
export const youtubeTitle = (script, info = {}) => info.saved?.youtube_title || makePosts(script, info).youtube_title;

/** Keeps the owner's own text for a platform. Empty text goes back to the suggested one. */
export function savePostText(id, platform, text) {
  if (platform !== 'youtube_title' && !channel().platforms.includes(platform)) throw new Error('Unknown platform');
  const value = String(text ?? '').replace(/\r\n?/g, '\n').trim(), max = platform === 'youtube_title' ? 100 : ['youtube', 'facebook'].includes(platform) ? 5000 : 2200;
  if (value.length > max) throw new Error(`That is ${value.length} characters. The limit is ${max}.`);
  const saved = readJSON(jobFile(id, 'post.json'), {});
  if (value) saved[platform] = value; else delete saved[platform];
  writeJSON(jobFile(id, 'post.json'), saved);
}

export function sourcesMarkdown(job, script, clips) {
  const out = [`# Sources: ${script.question}`, ''];
  if (job.refs?.length) out.push('## Named by you', '', ...job.refs.map((r) => `- ${r.name}${r.url ? `\n  ${r.url}` : ''}`), '');
  out.push('## Facts', '');
  for (const f of script.facts) out.push(`- ${f.claim} (${f.confidence})${f.source ? `\n  ${f.source}` : ''}`);
  const photos = Object.values(clips).filter((c) => c.photo && !c.own && !c.mine);
  if (photos.length) out.push('', '## Photos (Wikimedia Commons, cropped)', '', 'Free to use when the maker is named, for example in the description. SA in the licence means: whoever reworks the picture shares it in the same way.', '', ...photos.map((c) => `- ${c.title}, by ${c.by}, ${c.license}: ${c.page}`));
  const brands = [...new Map(Object.values(clips).filter((c) => c.app && c.page).map((c) => [c.page, c])).values()];
  if (brands.length) out.push('', '## Logos and app screenshots (they belong to their owners)', '', ...brands.map((c) => `- ${c.title}, by ${c.by}: ${c.page}`));
  const used = Object.values(clips).filter((c) => c.page && !c.photo && !c.app);
  if (used.length) out.push('', '## Stock clips (Pixabay)', '', ...used.map((c) => `- ${c.by}: ${c.page}`));
  return out.join('\n') + '\n';
}

export function buildPack(job) {
  const script = readJSON(jobFile(job.id, 'script.json')), timeline = readJSON(jobFile(job.id, 'timeline.json'));
  const dir = (...p) => jobFile(job.id, 'pack', ...p);
  fs.mkdirSync(dir(), { recursive: true });
  for (const f of ['reel.mp4', 'cover.png', 'cover.jpg']) fs.copyFileSync(jobFile(job.id, f), dir(f));
  writeFile(dir('youtube-title.txt'), youtubeTitle(script, postInfo(job.id)) + '\n');
  for (const p of channel().platforms) writeFile(dir(`caption-${p}.txt`), captionFor(p, script, readJSON(jobFile(job.id, 'broll.json'), {}), postInfo(job.id)) + '\n');
  writeFile(dir('subtitles.srt'), srt(timeline));
  writeFile(dir('sources.md'), sourcesMarkdown(job, script, readJSON(jobFile(job.id, 'broll.json'), {})));
  return dir();
}

/** Telegram bots can send 50 MB at most. Returns the original when it fits, else a smaller copy. */
export async function phoneCopy(id) {
  const full = jobFile(id, 'reel.mp4');
  if (fs.statSync(full).size < 48e6) return { file: full, reduced: false };
  const small = jobFile(id, 'reel-phone.mp4');
  if (!fs.existsSync(small) || fs.statSync(small).mtimeMs < fs.statSync(full).mtimeMs) {
    const kbps = Math.floor((44e6 * 8) / 1000 / (await duration(full))) - 160;
    await run('ffmpeg', ['-v', 'error', '-y', '-i', full, '-c:v', 'libx264', '-preset', 'medium', '-b:v', `${kbps}k`, '-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`, '-c:a', 'copy', '-movflags', '+faststart', small]);
  }
  return { file: small, reduced: true };
}
