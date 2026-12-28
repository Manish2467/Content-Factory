// The script contract: what the writer must return, and how it is checked and tidied.
import Ajv from 'ajv/dist/2020.js';
import { SCENES } from '../render/scene-names.js';
import { isScene } from './library.js';
import { PLACES } from '../render/stage-places.js';
import { ACTS, FEELINGS } from '../render/puppet.js';
import { displayText } from './normalize.js';

export const BEATS = ['hook', 'question', 'answer', 'example', 'deeper', 'takeaway', 'action'];
const str = (maxLength, minLength = 1) => ({ type: 'string', minLength, maxLength });
const list = (items, minItems, maxItems) => ({ type: 'array', items, minItems, maxItems });
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, required, properties });
const pct = { type: 'number', minimum: 0, maximum: 100 };

// A drawn scene with moving people. cast picks who is in it.
const sceneName = { type: 'string', maxLength: 80, pattern: '^[a-z0-9.-]+$', description: `one of: ${Object.keys(SCENES).join(' ')}` }, cast = { type: 'integer', minimum: 0, maximum: 20 };
const visual = {
  type: 'object',
  required: ['type'],
  oneOf: [
    obj({ type: { const: 'stock' }, query: str(100) }),
    obj({ type: { const: 'file' }, path: str(300) }),
    obj({
      type: { const: 'screen' }, path: str(300),
      focus: list(obj({ x: pct, y: pct, zoom: { type: 'number', minimum: 1, maximum: 4 } }), 0, 5),
      highlights: list(obj({ x: pct, y: pct, w: pct, h: pct, label: str(40, 0) }), 0, 5),
    }, ['type', 'path']),
    obj({ type: { const: 'diagram' }, style: { enum: ['stack', 'flow', 'steps'] }, items: list(str(28), 2, 5) }),
    obj({
      type: { const: 'diagram' }, style: { const: 'counter' }, from: { type: 'number' }, to: { type: 'number' },
      prefix: str(8, 0), suffix: str(12, 0), label: str(40, 0),
    }, ['type', 'style', 'from', 'to']),
    obj({ type: { const: 'photo' }, query: str(200), pick: { type: 'string', pattern: '^wc[0-9]+$' } }, ['type', 'query']),
    obj({ type: { const: 'photos' }, items: list(obj({ query: str(200), name: str(200), view: { type: 'integer', minimum: 0, maximum: 60 }, label: str(28, 0), on: str(80, 0) }, ['query']), 2, 4) }),
    obj({ type: { const: 'diagram' }, style: { enum: ['bars', 'line'] }, data: list(obj({ label: str(16), value: { type: 'number', minimum: 0 } }), 2, 6), unit: str(12, 0) }, ['type', 'style', 'data']),
    obj({ type: { const: 'diagram' }, style: { const: 'range' }, from: { type: 'number', minimum: 0 }, to: { type: 'number', minimum: 0 }, max: { type: 'number', minimum: 1 }, unit: str(16, 0) }, ['type', 'style', 'from', 'to', 'max']),
    obj({ type: { const: 'diagram' }, style: { const: 'levels' }, items: list(str(10), 2, 7), on: list({ type: 'integer', minimum: 0, maximum: 6 }, 1, 7) }),
    // The real logo and screenshots of an app or service named in the script.
    obj({ type: { const: 'app' }, name: str(120), view: { type: 'integer', minimum: 0, maximum: 60 } }, ['type', 'name']),
    obj({ type: { const: 'message' }, text: str(160), from: str(40, 0) }, ['type', 'text']),
    obj({ type: { const: 'scene' }, name: sceneName, cast, query: str(200) }, ['type', 'name']),
    obj({ type: { const: 'scenes' }, items: list(obj({ name: sceneName, cast, query: str(200), label: str(28, 0), on: str(80, 0) }, ['name']), 2, 4) }),
    obj({ type: { const: 'icons' }, names: list(str(40), 1, 4), labels: list(str(20), 1, 4) }, ['type', 'names']),
  ],
};

export const MAX_SHOTS = 14;
// Several visuals in one scene. Each starts when the words in "on" are spoken.
const shots = list(obj({ on: str(80, 0), label: str(40, 0), visual }, ['visual']), 1, MAX_SHOTS);

export const schema = obj({
  question: str(140, 5),
  take: str(300, 0),
  title: str(100, 5),
  max_chars: { type: 'integer', minimum: 600, maximum: 1800 },
  caption_style: { enum: ['normal', 'compact'] },
  look: { type: 'integer', minimum: 0, maximum: 5 },
  language: { enum: ['ne', 'en'] },
  scenes: list(obj({ beat: { enum: BEATS }, narration: str(500, 5), on_screen: str(40), visual, shots }, ['beat', 'narration', 'on_screen', 'visual']), 7, 7),
  cover: obj({ title: str(40, 2), subtitle: str(50, 0), icon: str(40), logo: str(300), hook: { type: 'boolean' } }, ['title', 'subtitle']),
  captions: obj({ youtube: str(4000), tiktok: str(2200), facebook: str(4000), instagram: str(2200) }),
  hashtags: list({ type: 'string', pattern: '^#[^\\s#]+$' }, 1, 12),
  facts: list(obj({ claim: str(400), confidence: { enum: ['high', 'medium', 'low'] }, source: str(500, 0) }), 0, 20),
}, ['question', 'take', 'title', 'scenes', 'cover', 'captions', 'hashtags', 'facts']);

// Scripts the owner wrote have any number of scenes and no fixed beats.
export const OWN_MAX_SCENES = 12;
const ownSchema = structuredClone(schema);
ownSchema.properties.source = { const: 'own' };
Object.assign(ownSchema.properties.scenes, { minItems: 1, maxItems: OWN_MAX_SCENES });
ownSchema.properties.scenes.items.properties.beat = { const: 'own' };
// A story: one scene for each spoken line, with the owner's characters on a stage.
const token = { type: 'string', pattern: '^[a-f0-9]{16}$' }, colour = { type: 'string', pattern: '^#[a-f0-9]{6}$' }, yes = { const: true };
const actor = obj({ who: { type: 'string', pattern: '^[a-f0-9]{8}$' }, spot: { type: 'integer', minimum: 0, maximum: 3 }, act: { enum: Object.keys(ACTS) }, feel: { enum: Object.keys(FEELINGS) }, wear: obj({ top: colour, bottom: colour }, []), look: token, say: yes, seat: yes, posed: yes, hold: yes, comes: yes, goes: yes }, ['who', 'spot', 'act', 'feel']);
const storySchema = structuredClone(ownSchema);
storySchema.properties.story = yes;
storySchema.properties.scenes = list(obj({ beat: { const: 'own' }, narration: str(500), on_screen: str(40), visual: obj({ type: { const: 'stage' }, place: { enum: Object.keys(PLACES) }, back: token, count: { type: 'integer', minimum: 1, maximum: 4 }, cam: { enum: ['wide', 'near'] }, same: yes, actors: list(actor, 0, 4) }, ['type', 'place', 'count', 'actors']) }), 1, 60);
const ajv = new Ajv({ allErrors: true, strict: false });
const checkAI = ajv.compile(schema), checkOwn = ajv.compile(ownSchema), checkStory = ajv.compile(storySchema);
export const isOwn = (s) => s?.source === 'own';

export const narrationLength = (s) => s.scenes.reduce((n, x) => n + displayText(x.narration).length, 0);

/** @returns {string[]} problems, empty when valid */
export function validateScript(s, { strictLength = true } = {}) {
  const check = isOwn(s) ? (s.story ? checkStory : checkOwn) : checkAI;
  if (!check(s)) {
    return [...new Set(check.errors.filter((e) => !['oneOf', 'const'].includes(e.keyword) || !e.instancePath.includes('/visual'))
      .map((e) => `${e.instancePath || 'script'} ${e.message}${e.params.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`))].slice(0, 12)
      .concat(check.errors.some((e) => e.keyword === 'oneOf') ? ['a scene visual does not match any allowed type'] : []);
  }
  const problems = s.scenes.flatMap((x) => [x.visual, ...(x.shots ?? []).map((y) => y.visual)]).flatMap((v) => (v.type === 'scene' ? [v.name] : v.type === 'scenes' ? v.items.map((t) => t.name) : [])).filter((n) => !isScene(n)).map((n) => `there is no animation called "${n}"`);
  if (!isOwn(s)) s.scenes.forEach((x, i) => { if (x.beat !== BEATS[i]) problems.push(`scene ${i + 1} must be "${BEATS[i]}", got "${x.beat}"`); });
  const n = narrationLength(s), max = s.max_chars ?? 900;
  if (strictLength && !isOwn(s) && (n < 600 || n > max)) problems.push(`narration is ${n} characters; it must be 600 to ${max}`);
  for (const [k, v] of Object.entries(s.captions)) if (/[<>]/.test(v) && k === 'youtube') problems.push('the YouTube caption cannot contain < or >');
  return problems;
}

/** Fixes small, mechanical slips in model output. */
export function sanitizeScript(raw) {
  const s = structuredClone(raw);
  const tidy = (t) => typeof t !== 'string' ? t : t
    .replace(/\u200b|\ufeff/g, '').replace(/[ \t]+/g, ' ')
    .replace(/([A-Za-z0-9)])\s*।/g, '$1.')      // English word ends with a full stop
    .replace(/([\u0900-\u0963\u0970-\u097f])\s*\.(?=\s|$)/g, (m, c, i, all) => /(?:रु|रू|डा|प्रा|लि)$/.test(all.slice(0, i + 1)) ? m : `${c}।`)
    .replace(/\s+([,!?।])/g, '$1').trim();
  for (const x of s.scenes ?? []) { if (!isOwn(s)) x.narration = tidy(x.narration); x.on_screen = tidy(x.on_screen); }
  if (Array.isArray(s.hashtags)) {
    s.hashtags = [...new Set(s.hashtags.map((h) => '#' + String(h).replace(/[#\s]/g, '')))].filter((h) => h.length > 1).slice(0, 12);
  }
  return s;
}

/** What a scene shows, in order. */
export const shotsOf = (scene) => scene.shots?.length ? scene.shots : [{ visual: scene.visual }];
/** Every picture or clip the script needs, with a stable key: scene, scene.shot or scene.shot.tile. */
export function wants(script) {
  return script.scenes.flatMap((s, i) => shotsOf(s).flatMap((x, k) => {
    const key = s.shots?.length ? `${i}.${k}` : `${i}`, v = x.visual;
    if (v.type === 'photos') return v.items.map((t, m) => ({ key: `${key}.${m}`, scene: i, kind: t.name ? 'app' : 'photo', query: t.name ?? t.query, label: t.label, ...(t.name && { view: t.view ?? 0, ...(t.on && { on: t.on }) }) }));
    if (v.type === 'app') return [{ key, scene: i, kind: 'app', query: v.name, view: v.view ?? 0, label: x.label || v.name, ...(x.on && { on: x.on }) }];
    return v.type === 'photo' || v.type === 'stock' ? [{ key, scene: i, kind: v.type, query: v.query, label: x.label, ...(v.pick && { pick: v.pick }) }] : [];
  }));
}

export const weakFacts = (s) => s.facts.filter((f) => f.confidence === 'low');

export function scriptMarkdown(s, review) {
  const out = [`# ${s.question}`, '', `**Title:** ${s.title}`, `**Point of view:** ${s.take || '-'}`, `**Length:** ${narrationLength(s)} characters`, ''];
  s.scenes.forEach((x, i) => out.push(`## ${i + 1}. ${isOwn(s) ? '' : `${x.beat} · `}${x.on_screen}`, '', displayText(x.narration), ''));
  out.push('## Facts', '');
  for (const f of s.facts) out.push(`- [${f.confidence}] ${f.claim}${f.source ? ` (${f.source})` : ''}`);
  if (review) out.push('', '## Review', '', review.skipped ? `Not reviewed: ${review.skipped}` : `Score ${review.score}/10`, ...(review.problems ?? []).map((p) => `- ${p}`));
  return out.join('\n') + '\n';
}
