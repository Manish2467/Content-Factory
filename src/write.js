// Research -> write -> second-vendor review -> revise. Every intermediate result is saved.
import fs from 'node:fs';
import { at, channel, env, flag } from './config.js';
import { readJSON, writeFile, writeJSON } from './util.js';
import { jobFile, has } from './jobs.js';
import { ask, parseJSON } from './llm.js';
import { BudgetError } from './usage.js';
import { schema, validateScript, sanitizeScript, weakFacts, scriptMarkdown } from './script.js';

const prompt = (name, extra = {}) => {
  const values = { ...channel(), ...(extra.lang === 'en' && { language: 'English' }), ...extra, spoken: extra.lang === 'en' ? 'English' : 'Nepali',
    languageRules: fs.readFileSync(at('prompts', `language-${extra.lang === 'en' ? 'en' : 'ne'}.md`), 'utf8').trim() };
  return fs.readFileSync(at('prompts', `${name}.md`), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in values ? String(values[k]) : m));
};

export async function research(job) {
  if (has(job.id, 'research.md')) return fs.readFileSync(jobFile(job.id, 'research.md'), 'utf8');
  if (!flag('RESEARCH', true)) return '';
  const { text } = await ask('research', { system: prompt('research', { lang: job.language }), user: `Question: ${job.question}\nToday: ${new Date().toDateString()}`, search: true }, job.id);
  writeFile(jobFile(job.id, 'research.md'), text + '\n');
  return text;
}

async function write(job, user, use) {
  const system = prompt('writer', { lang: job.language, maxChars: job.maxChars ?? 900, target: Math.round((job.maxChars ?? 900) * 0.87), schema: JSON.stringify(schema) });
  let feedback = '', problems = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const { text, by } = await ask('write', { system, user: user + feedback, json: true, use }, job.id);
    try {
      const s = sanitizeScript(parseJSON(text));
      s.question = job.question;
      s.language = job.language ?? 'ne';
      if (job.maxChars) s.max_chars = job.maxChars;
      problems = validateScript(s);
      if (!problems.length) return { script: s, by };
    } catch (e) { problems = [e.message]; }
    feedback = `\n\nYour previous answer was rejected:\n- ${problems.join('\n- ')}\nPrevious answer:\n${text}\n\nReturn the full corrected JSON.`;
  }
  throw new Error(`The writer could not produce a valid script: ${problems.join('; ')}`);
}

async function writeWithFallback(job, user) {
  try { return await write(job, user); }
  catch (e) {
    const backup = env('CLAUDE_PROVIDER') === 'claude-code' ? 'claude-code' : env('ANTHROPIC_API_KEY') ? 'claude' : null;
    if (e instanceof BudgetError || !backup || env('SCRIPT_PROVIDER', 'gemini').startsWith('claude')) throw e;
    console.warn(`Writer failed (${e.message}). Trying Claude.`);
    return write(job, user, { provider: backup, model: env('CLAUDE_WRITER_MODEL', 'claude-opus-5-6') });
  }
}

async function review(job, facts, script) {
  if (!env('OPENAI_API_KEY')) return { skipped: 'OPENAI_API_KEY is not set' };
  const { text, by } = await ask('review', {
    system: prompt('reviewer', { lang: job.language }), json: true,
    user: `<fact_sheet>\n${facts || 'No fact sheet. Judge accuracy from your own knowledge and flag anything uncertain.'}\n</fact_sheet>\n<script>\n${JSON.stringify(script)}\n</script>`,
  }, job.id);
  const r = parseJSON(text);
  const scores = r.scores ?? {};
  const values = Object.values(scores).filter(Number.isFinite);
  if (!values.length || !Array.isArray(r.problems)) throw new Error('The reviewer answer was incomplete');
  return {
    by, scores, score: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1),
    mustFix: r.problems.filter((p) => p.severity === 'must_fix').length,
    problems: r.problems.map((p) => `${p.severity === 'must_fix' ? 'Must fix' : 'Could improve'}, scene ${p.scene ?? '?'}: ${p.issue}`),
  };
}

export function saveScript(id, script, reviewed) {
  writeJSON(jobFile(id, 'script.json'), script);
  writeJSON(jobFile(id, 'review.json'), reviewed);
  writeFile(jobFile(id, 'script.md'), scriptMarkdown(script, reviewed));
}

/** Writes (or rewrites, when note is given) the script for a job. */
export async function makeScript(job, { note = '' } = {}) {
  const facts = await research(job);
  const base = `Question: ${job.question}\nPoint of view: ${job.take || 'choose a clear one'}\n\n<fact_sheet>\n${facts || 'No research was done. Use only widely established facts, mark confidence honestly, and leave sources empty.'}\n</fact_sheet>`;
  const previous = readJSON(jobFile(job.id, 'script.json'), null);
  const revise = (s, why) => writeWithFallback(job, `${base}\n\nCurrent script:\n${JSON.stringify(s)}\n\n${why}\n\nReturn the full revised JSON. Keep what already works.`);

  let { script, by } = note && previous ? await revise(previous, `<note>\n${note}\n</note>`) : await writeWithFallback(job, base + (note ? `\n\n<note>\n${note}\n</note>` : ''));
  let verdict = await review(job, facts, script);
  for (let round = 0; round < 2; round++) {
    const weak = weakFacts(script).map((f) => `Remove this low-confidence claim from the narration and facts: ${f.claim}`);
    const fixes = [...(verdict.mustFix || verdict.score < 7.5 ? verdict.problems : []), ...weak];
    if (!fixes.length) break;
    ({ script, by } = await revise(script, `<review>\n- ${fixes.join('\n- ')}\n</review>`));
    verdict = await review(job, facts, script);
  }
  if (flag('POLISH')) {
    ({ script, by } = await revise(script, 'Polish the Nepali only: smoother rhythm, more natural spoken wording. Keep every fact and visual.'));
    verdict = await review(job, facts, script);
  }
  // Whatever is still open is shown to the owner instead of being hidden.
  verdict.problems = [...(verdict.problems ?? []), ...weakFacts(script).map((f) => `Low-confidence claim still present: ${f.claim}`)];
  if (!facts) verdict.problems.unshift('No web research was done, so the facts have no checked sources');
  saveScript(job.id, script, { ...verdict, writer: by });
  return script;
}
