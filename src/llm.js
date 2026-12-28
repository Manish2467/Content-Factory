// One door to every language model: Gemini, OpenAI, Claude API and Claude Code.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { env, flag, need } from './config.js';
import { http, run } from './util.js';
import { assertBudget, record, tokenCost } from './usage.js';

const SEARCH_USD = 0.01; // per web search
let client;
const claudeClient = () => (client ??= new Anthropic()); // ANTHROPIC_API_KEY, or an `ant auth login` profile

async function gemini({ model, system, user, json }) {
  const res = await http(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', label: 'Gemini', timeout: 180_000,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': need('GEMINI_API_KEY', 'script writing') },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      ...(json && { generationConfig: { responseMimeType: 'application/json' } }),
    }),
  });
  const r = await res.json();
  const c = r.candidates?.[0];
  const text = (c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  if (!text || (c.finishReason && c.finishReason !== 'STOP')) throw new Error(`Gemini gave no usable answer (${c?.finishReason ?? r.promptFeedback?.blockReason ?? 'empty'})`);
  const u = r.usageMetadata ?? {};
  const usd = env('GEMINI_TIER', 'free') === 'paid' ? tokenCost(model, u.promptTokenCount, (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)) : 0;
  return { text, usd };
}

async function openai({ model, system, user, json }) {
  const res = await http('https://api.openai.com/v1/responses', {
    method: 'POST', label: 'OpenAI', timeout: 180_000,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${need('OPENAI_API_KEY', 'script review')}` },
    body: JSON.stringify({
      model, store: false,
      input: [{ role: 'system', content: system }, { role: 'user', content: user + (json ? '\n\nReply with JSON only.' : '') }],
      ...(json && { text: { format: { type: 'json_object' } } }),
    }),
  });
  const r = await res.json();
  const parts = (r.output ?? []).filter((o) => o.type === 'message').flatMap((o) => o.content);
  const refusal = parts.find((p) => p.type === 'refusal');
  const text = parts.filter((p) => p.type === 'output_text').map((p) => p.text).join('');
  if (refusal || !text || r.status === 'incomplete') throw new Error(`OpenAI gave no usable answer (${refusal?.refusal ?? r.incomplete_details?.reason ?? 'empty'})`);
  return { text, usd: tokenCost(model, r.usage?.input_tokens, r.usage?.output_tokens) };
}

async function claude({ model, system, user, search }) {
  const messages = [{ role: 'user', content: user }];
  const params = {
    model, max_tokens: 16000, system,
    ...(search && { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }] }),
  };
  // Haiku has no server-side fallback; larger models route a declined request to another model.
  const big = !model.includes('haiku');
  let text = '', usd = 0, container;
  for (let i = 0; i < 6; i++) {
    const body = { ...params, messages, ...(container && { container }) };
    const r = big
      ? await claudeClient().beta.messages.create({ ...body, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : await claudeClient().messages.create(body);
    usd += tokenCost(model, (r.usage.input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0) + (r.usage.cache_read_input_tokens ?? 0), r.usage.output_tokens)
      + (r.usage.server_tool_use?.web_search_requests ?? 0) * SEARCH_USD;
    container = r.container?.id ?? container;
    if (r.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: r.content }); continue; }
    if (r.stop_reason !== 'end_turn') throw Object.assign(new Error(`Claude stopped early (${r.stop_reason})`), { usd });
    // With web search, text before the last search is working notes; keep what follows it.
    const lastTool = r.content.findLastIndex((b) => b.type.endsWith('_tool_result'));
    text = r.content.slice(lastTool + 1).filter((b) => b.type === 'text').map((b) => b.text).join('');
    break;
  }
  if (!text.trim()) throw Object.assign(new Error('Claude gave an empty answer'), { usd });
  return { text, usd };
}

// Uses the signed-in Claude Code app, so it counts against the subscription.
async function claudeCode({ model, system, user, search }) {
  // Without the API variables it uses the owner's own Claude sign-in instead of billing the API.
  const rest = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC_|CLAUDECODE$|CLAUDE_(?!CODE_OAUTH_TOKEN$))/.test(k)));
  const { stdout } = await run('claude', ['-p', '--output-format', 'json', '--model', model, '--system-prompt', system,
    '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config', '--tools', search ? 'WebSearch' : '', ...(search ? ['--allowedTools', 'WebSearch'] : [])],
  { input: user, env: rest, timeout: 420_000 }).catch((e) => {
    const why = /"result":"((?:[^"\\]|\\.)*)"/.exec(e.message)?.[1] ?? e.message;
    throw new Error(/log ?in|authenticat|401/i.test(e.message) ? 'Claude Code is not signed in. Run "claude auth login" in Terminal, then try again.' : `Claude Code failed: ${why.slice(0, 300)}`);
  });
  const parsed = JSON.parse(stdout);
  const r = Array.isArray(parsed) ? parsed.find((x) => x.type === 'result') : parsed;
  if (!r || r.is_error || !r.result) throw new Error(`Claude Code failed: ${r?.result ?? 'no answer'}`);
  return { text: r.result, usd: 0 };
}

const claudeProvider = () => (env('CLAUDE_PROVIDER', 'api') === 'claude-code' ? 'claude-code' : 'claude');

export function pickModel(role) {
  if (role === 'research') return { provider: claudeProvider(), model: env('RESEARCH_MODEL', 'claude-haiku-5-5') };
  if (role === 'review') return { provider: 'openai', model: env('OPENAI_MODEL', 'gpt-6.1-terra') };
  const provider = env('SCRIPT_PROVIDER', 'gemini');
  const model = { gemini: env('GEMINI_MODEL', 'gemini-3.8-flash'), openai: env('OPENAI_MODEL', 'gpt-6.1-terra') }[provider] ?? env('CLAUDE_WRITER_MODEL', 'claude-opus-5-6');
  return { provider, model };
}
/** What must be set up before a script can be researched and written. Empty when ready. */
export function missingSetup() {
  const claudeReady = env('ANTHROPIC_API_KEY') || env('ANTHROPIC_AUTH_TOKEN') || fs.existsSync(path.join(os.homedir(), '.config/anthropic'));
  const ready = { gemini: env('GEMINI_API_KEY'), openai: env('OPENAI_API_KEY'), claude: claudeReady, 'claude-code': true };
  const key = { gemini: 'GEMINI_API_KEY', openai: 'OPENAI_API_KEY', claude: 'ANTHROPIC_API_KEY' };
  const out = [];
  const research = pickModel('research').provider, writer = pickModel('write').provider;
  if (flag('RESEARCH', true) && !ready[research]) out.push(`research needs ${key[research]} (or CLAUDE_PROVIDER=claude-code)`);
  if (writer in ready && !ready[writer]) out.push(`script writing needs ${key[writer]}`);
  return out;
}
export const writerReady = () => !missingSetup().some((m) => m.startsWith('script writing'));
export function assertSetup() {
  const missing = missingSetup();
  if (missing.length) throw new Error(`Not set up yet: ${missing.join('; ')}. Add it to the .env file, then restart the app.`);
}
const CALLS = { gemini, openai, claude, 'claude-code': claudeCode };
const ESTIMATE = { research: 0.06, review: 0.05, write: 0.15 };

export async function ask(role, opts, jobId) {
  const { provider, model } = opts.use ?? pickModel(role);
  if (!CALLS[provider]) throw new Error(`Unknown provider "${provider}" in .env`);
  const free = provider === 'claude-code' || (provider === 'gemini' && env('GEMINI_TIER', 'free') !== 'paid');
  if (!free) assertBudget(ESTIMATE[role], role);
  let result;
  try { result = await CALLS[provider]({ ...opts, model }); }
  catch (e) { if (e.usd) record(jobId, role, e.usd, model); throw e; }
  record(jobId, role, result.usd, model);
  return { text: result.text.trim(), by: `${provider}/${model}` };
}

export function parseJSON(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('the answer was not JSON');
  return JSON.parse(text.slice(a, b + 1));
}
