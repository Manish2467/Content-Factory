// Packs a clean copy for a Windows computer. Only the parts listed here go in: no keys, videos, pictures, voices or Mac programs.
import fs from 'node:fs';
import { at } from './config.js';
import { run } from './util.js';

export const PARTS = ['assets', 'brand', 'channel.json', 'dashboard', 'package.json', 'package-lock.json', 'prompts', 'render', 'samples', 'skills', 'speech', 'src', 'test', 'tools', 'windows', 'README.md', '.env.example', '.gitignore'];
export async function windowsCopy() {
  const out = at('Content-Factory-Windows.zip'), parts = PARTS.filter((p) => fs.existsSync(at(p)));
  fs.rmSync(out, { force: true });
  await run('zip', ['-r', '-q', '-X', out, ...parts, '-x', '*.DS_Store', '*/.env', '*.log', '*.pyc', '*/__pycache__/*', 'tools/bin/*'], { cwd: at() });
  return out;
}
