import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { windows } from './platform.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const at = (...p) => path.join(ROOT, ...p);

// Windows: programs put in tools/bin (ffmpeg, whisper-cli) are found without changing any Windows setting.
if (windows() && fs.existsSync(at('tools/bin'))) process.env.PATH = `${at('tools/bin')};${process.env.PATH ?? ''}`;

// Real environment variables win over .env.
if (!process.env.CF_NO_DOTENV && fs.existsSync(at('.env'))) process.loadEnvFile(at('.env'));

export const env = (key, fallback = '') => (process.env[key] ?? '').trim() || fallback;
export const flag = (key, fallback = false) => {
  const v = env(key).toLowerCase();
  return v ? ['1', 'true', 'yes', 'on'].includes(v) : fallback;
};
export const num = (key, fallback) => {
  const v = env(key);
  if (!v) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${key} in .env must be a number, got "${v}"`);
  return n;
};
export const need = (key, why) => {
  const v = env(key);
  if (!v) throw new Error(`${key} is missing from .env (needed for ${why})`);
  return v;
};

export const outputDir = () => env('CF_OUTPUT_DIR', at('output'));
export const stateDir = () => env('CF_STATE_DIR', at('.state'));
export const channel = () => JSON.parse(fs.readFileSync(at('channel.json'), 'utf8'));
