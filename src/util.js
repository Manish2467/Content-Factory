import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { moveFile } from './platform.js';

export const readJSON = (file, fallback) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) {
    if (e.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw new Error(`Cannot read ${file}: ${e.message}`);
  }
};

// Write then rename, so a crash never leaves half a file.
export const writeFile = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  moveFile(tmp, file);
};
export const writeJSON = (file, data) => writeFile(file, JSON.stringify(data, null, 2) + '\n');

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function run(cmd, args, { input, env, cwd, timeout = 600_000 } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, windowsHide: true, env: env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => p.kill('SIGKILL'), timeout);
    p.stdout.on('data', (d) => (stdout += d));
    p.stderr.on('data', (d) => (stderr += d));
    p.stdin.on('error', () => {});
    p.on('error', (e) => { clearTimeout(timer); reject(e.code === 'ENOENT' ? new Error(`${cmd} is not installed`) : e); });
    p.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} failed (${signal ?? code}): ${(stderr.trim().slice(-600) || stdout.trim().slice(0, 4000))}`));
    });
    p.stdin.end(input ?? '');
  });
}

// fetch with a timeout and retries on rate limits and server errors.
// Set retries: 0 for calls that must not run twice (publishing).
export async function http(url, { retries = 2, timeout = 120_000, label = new URL(url).host, ...init } = {}) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
    } catch (e) {
      if (attempt >= retries) throw new Error(`${label}: ${e.name === 'TimeoutError' ? 'timed out' : 'network error'}`);
      await sleep(1500 * 2 ** attempt);
      continue;
    }
    if (res.ok) return res;
    const body = (await res.text()).slice(0, 500);
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || 2000 * 2 ** attempt;
      await sleep(Math.min(wait, 60_000));
      continue;
    }
    throw new Error(`${label} answered ${res.status}: ${body}`);
  }
}

export const duration = async (file) => {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(stdout);
};
