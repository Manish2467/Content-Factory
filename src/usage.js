// Estimated spend, per reel and per month, with a hard monthly cap.
import path from 'node:path';
import { num, env, stateDir } from './config.js';
import { readJSON, writeJSON, today } from './util.js';

// USD per million tokens [input, output]. Checked 2026-12-23. Unknown models use the fallback.
const PRICES = {
  'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-6': [4, 20], 'claude-sonnet-5-6': [2, 10],
  'gpt-6-luna': [0.1, 0.5], 'gpt-6.1-terra': [1, 5], 'gpt-6.2-sol': [2, 10],
  'gemini-3.8-flash': [1.5, 7.5], 'gemini-3.5-flash-lite': [0.3, 2.5],
};
const FALLBACK = [5, 25];

export const tokenCost = (model, input = 0, output = 0) => {
  const [i, o] = PRICES[model] ?? FALLBACK;
  return (input * i + output * o) / 1e6;
};
export const voiceCost = (chars) => (chars / 1000) * num('ELEVENLABS_USD_PER_1K', 0.2);

const file = (month) => path.join(stateDir(), 'usage', `${month}.json`);
export const month = (d = new Date()) => today(d).slice(0, 7);
export const entries = (m = month()) => readJSON(file(m), []);
export const spent = (m = month()) => entries(m).reduce((n, e) => n + e.usd, 0);
export const budget = () => num('MONTHLY_BUDGET_USD', 20);

export function record(jobId, service, usd, detail = '') {
  writeJSON(file(month()), [...entries(), { at: new Date().toISOString(), jobId, service, usd: +usd.toFixed(6), detail }]);
}

export class BudgetError extends Error {}
export function assertBudget(estimate, what) {
  const used = spent();
  if (used + estimate > budget()) {
    throw new BudgetError(`Monthly cap reached: ${what} needs about $${estimate.toFixed(2)}, $${used.toFixed(2)} of $${budget().toFixed(2)} is used. Raise MONTHLY_BUDGET_USD in .env to continue.`);
  }
}

export function summary(jobId) {
  const all = entries();
  const by = {};
  for (const e of all.filter((e) => !jobId || e.jobId === jobId)) by[e.service] = (by[e.service] ?? 0) + e.usd;
  return { month: month(), total: Object.values(by).reduce((a, b) => a + b, 0), by, budget: budget(), geminiTier: env('GEMINI_TIER', 'free') };
}
