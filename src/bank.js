// The Curiosity Bank: picks the next question, avoiding recent themes and favouring what gets views.
import { at } from './config.js';
import { readJSON } from './util.js';
import { listJobs } from './jobs.js';

export const loadBank = () => readJSON(at('brand/curiosity-bank.json'));
const norm = (q) => q.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** Pillar -> multiplier from 0.7 to 1.4, based on views compared with the channel average. */
export function pillarWeights(jobs) {
  const seen = jobs.filter((j) => Number.isFinite(j.views) && !j.demo);
  if (seen.length < 3) return {};
  const mean = seen.reduce((n, j) => n + j.views, 0) / seen.length || 1;
  const by = Object.groupBy(seen, (j) => j.pillar);
  return Object.fromEntries(Object.entries(by).map(([p, js]) => {
    const ratio = js.reduce((n, j) => n + j.views, 0) / js.length / mean;
    return [p, Math.min(1.4, Math.max(0.7, 1 + (ratio - 1) * 0.3))];
  }));
}

export function rank({ bank = loadBank(), jobs = listJobs(), now = new Date() } = {}) {
  const real = jobs.filter((j) => !j.demo);
  const used = new Set(real.map((j) => norm(j.question)));
  const recent = real.slice(0, 3).map((j) => j.pillar);
  const weekAgo = new Date(now - 7 * 864e5).toISOString();
  const careerDone = real.some((j) => j.pillar === 'career' && j.createdAt > weekAgo);
  const weights = pillarWeights(real);
  return bank.filter((t) => !used.has(norm(t.question)) && !(careerDone && t.pillar === 'career'))
    .map((t) => ({ ...t, score: (t.curiosity + t.evergreen + t.visual + t.nepal) * (weights[t.pillar] ?? 1) * (recent.includes(t.pillar) ? 0.6 : 1) }))
    .sort((a, b) => b.score - a.score);
}

/** The best topics, each from a different pillar. */
export function ideas(n = 3, opts) {
  const out = [];
  for (const t of rank(opts)) if (!out.some((o) => o.pillar === t.pillar)) { out.push(t); if (out.length === n) break; }
  return out;
}
export function find(words, n = 5, opts) {
  const want = norm(words).split(' ').filter((w) => w.length > 1);
  return rank(opts).map((t) => ({ ...t, hits: want.filter((w) => norm(t.question + ' ' + t.pillar).includes(w)).length }))
    .filter((t) => t.hits).sort((a, b) => b.hits - a.hits || b.score - a.score).slice(0, n);
}
export function bankCounts() {
  const left = rank();
  return { total: loadBank().length, unused: left.length, pillars: Object.fromEntries(Object.entries(Object.groupBy(left, (t) => t.pillar)).map(([k, v]) => [k, v.length])) };
}
