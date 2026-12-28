// Ready-to-paste text for each platform, made from the words of the video. Nothing is claimed that is not said in it.
import { channel } from './config.js';
import { readJSON } from './util.js';
import { jobFile } from './jobs.js';
import { cut, sentences, tidyEnd } from './own.js';
import { conceptFor } from './lexicon.js';
import { reachLines, tagsFor, writeCaptions } from './caption.js';
import { hooksFor } from './hook.js';
import { detectLanguage, displayText } from './normalize.js';

const PLATFORMS = ['youtube', 'tiktok', 'facebook', 'instagram'];
const COMMON = new Set('the this that then there these those what when where which while with your you and but for from have has how who why will can are was were our their they she his her its not now new all any one two only also just like more most very into over than each every some here after before because about again always never many much make made get got let video follow subscribe comment share'.split(' '));
const DULL = /^(Time|Work|Phone|Video|Message|Company|Price|Success|Friends|Warning|Link|First step|App|Room|Future|Skills|Opportunity)$/;
const asTag = (t) => '#' + t.replace(/&/g, 'and').replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').split(/[ -]+/).map((w) => (/[A-Z]/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join('');

/** What the video is about, most often said first, as hashtags. */
export function topicTags(text, lang) {
  const count = new Map(), add = (tag, n, label) => { const k = tag.toLowerCase(); count.set(k, { tag: count.get(k)?.tag ?? tag, n: (count.get(k)?.n ?? 0) + n, label: count.get(k)?.label ?? label }); };
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}-]+/gu)) {
    const w = m[0], c = conceptFor(w);
    if (c && c.weight >= 2 && !DULL.test(c.en)) add(asTag(c.en), c.weight, c.ne);
    // A name in a Nepali text ("Ausbildung"), or a capital inside an English sentence.
    else if (/^(?=.*[A-Z])[A-Za-z][A-Za-z0-9-]{2,}$/.test(w) && !COMMON.has(w.toLowerCase()) && (lang === 'ne' || !/(?:^|[.?!…]["”]?\s+)$/.test(text.slice(0, m.index)))) add(asTag(w), 4);
  }
  return [...count.values()].sort((a, b) => b.n - a.n);
}

/** The words that are really in the video now: fixes changed or removed some. */
export function wordsNow(script, fixes = []) {
  return script.scenes.map((s) => fixes.reduce((t, x) => {
    if (!x.was || x.kind === 'picture' || (x.kind === 'caption' && !x.text)) return t; // hidden captions are still spoken
    const re = new RegExp(x.was.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^\\p{L}\\p{N}]*\\s[^\\p{L}\\p{N}]*'), 'u');
    return t.replace(re, () => x.text ?? '').replace(/\s+/g, ' ').trim();
  }, displayText(s.narration)));
}
const lines = (text) => sentences(text).reduce((out, s) => { if (out.length && /(?:\.{2,}|…)\s*$/.test(out.at(-1))) out[out.length - 1] += s; else out.push(s); return out; }, []).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
const short = (t, max) => { const c = cut(t, max); return c === t ? t : `${tidyEnd(c).replace(/[\s.…,;:–-]+$/u, '')}…`; };

const point = (text) => { const [a = text, b] = lines(text), t = a.length < 25 && b ? `${a} ${b}` : a; return short((t.match(/["“”]/g)?.length ?? 0) % 2 ? t.replace(/["“”]/g, '') : t, 70); };
/** What the video says, part by part, with the time each part starts. */
export function breakdown(script, timeline, fixes = []) {
  const texts = wordsNow(script, fixes);
  return texts.map((text, i) => ({ i, text, at: timeline ? timeline.scenes.find((s) => (s.n ?? timeline.scenes.indexOf(s)) === i)?.from / timeline.fps : NaN }))
    .filter((x) => x.text && (!timeline || Number.isFinite(x.at)))
    .map((x) => ({ at: timeline ? x.at : null, title: point(x.text), text: x.text }));
}

function title(script, parts, lang) {
  const typed = !displayText(script.scenes[0].narration).startsWith(script.title.slice(0, 20)); // the owner chose this title
  let t = script.title;
  if (script.source === 'own' && !typed) {
    const all = parts.slice(0, 3).flatMap((p) => lines(p.text));
    t = all.find((s) => s.length >= 20 && s.length <= 92 && /\?/.test(s)) ?? hooksFor({ texts: parts.map((p) => p.text), title: script.title, lang })[0]?.title ?? short(all[0] ?? t, 85);
  }
  t = t.replace(/^["“”\s]+(?=[^"“”]*$)/u, '');
  const topic = topicTags(parts.map((p) => p.text).join(' '), lang)[0];
  if (script.source === 'own' && topic) { const name = topic.label && lang === 'ne' ? topic.label : topic.tag.slice(1); if (!t.toLowerCase().includes(name.toLowerCase()) && t.length + name.length < 88) t += ` | ${name}`; }
  return `${short(t, 90)}${t.length <= 92 && !/#shorts/i.test(t) ? ' #Shorts' : ''}`;
}

/** @returns {{youtube_title, youtube, tiktok, facebook, instagram}} without photo credits, which pack.js adds */
export function makePosts(script, { timeline = null, fixes = [], brand, kit } = {}) {
  const lang = script.language ?? detectLanguage(script.scenes.map((s) => s.narration).join(' ')), ne = lang === 'ne';
  const parts = breakdown(script, timeline, fixes), handle = brand ?? channel().handle, say = (n, e) => (ne ? n : e);
  const topics = topicTags(parts.map((p) => p.text).join(' '), lang);
  const mine = handle ? [asTag(handle.replace(/^@/, ''))].filter((t) => t.length > 2) : [];
  const own = script.source === 'own', text = parts.map((p) => p.text).join(' '), reach = reachLines(kit, lang);
  const brandTags = [...mine, ...(kit?.tags ?? []).slice(0, 3)];
  const tags = (p) => tagsFor(p, { text, hook: parts[0]?.text ?? '', lang, brand: brandTags, topics: own ? topics.slice(0, 4).map((x) => x.tag) : script.hashtags });
  const made = writeCaptions({ texts: parts.length ? parts.map((p) => p.text) : [script.title], title: script.title, lang, handle, kit });
  // The AI writer makes a caption for each platform. Those are kept.
  const written = script.captions ?? {}, plain = own && new Set(Object.values(written)).size <= 1;
  const body = (p) => (plain || !written[p] ? made[p] : [written[p], p !== 'tiktok' ? reach : ''].filter(Boolean).join('\n\n'));
  return { youtube_title: title(script, parts, lang), ...Object.fromEntries(PLATFORMS.map((p) => [p, { body: body(p), tags: tags(p) }])) };
}

/** Everything captionFor needs besides the script and pictures. */
export function postInfo(id) {
  const read = (n, f) => readJSON(jobFile(id, n), f);
  const job = read('job.json', {});
  return { timeline: read('timeline.json', null), fixes: read('fixes.json', []), brand: job.brand, kit: job.kit, refs: job.refs ?? [], saved: read('post.json', {}) };
}
