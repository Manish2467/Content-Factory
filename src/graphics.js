// Uses the graphics card of a Windows computer when it has one: it draws the pictures, an NVIDIA card also saves the
// video, and speech/device.py makes voices on it. Every step is tried for real first, and the processor takes over when
// the card cannot do it. GRAPHICS_CARD=off in .env keeps everything on the processor. A Mac already uses its own chip.
import { env } from './config.js';
import { run } from './util.js';
import { windows } from './platform.js';

const PRETEND = /basic (?:display|render)|remote|virtual|virtio|vmware|parallels|hyper-v|qxl|qemu|citrix|spice|red hat|displaylink|mirage|idd\b/i;
/** The real graphics cards in a list of names, one on each line. */
export const realCards = (text) => [...new Set(String(text ?? '').split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !PRETEND.test(x)))];
export const allowed = () => !/^(?:off|no|false|0)$/i.test(env('GRAPHICS_CARD', 'on'));
const powershell = (command) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { timeout: 30_000 }).then((r) => r.stdout, () => '');

/** GRAPHICS_CARD=off also hides the card from the programs that make voices. */
export const voiceEnv = () => (allowed() ? {} : { CUDA_VISIBLE_DEVICES: '-1' });

let found, saves;
/** Names of the graphics cards the app may use. */
export const cards = () => (found ??= windows() && allowed() ? powershell('(Get-CimInstance Win32_VideoController).Name').then(realCards) : Promise.resolve([]));
/** Whether an NVIDIA card really saves a video of our size. Being listed in ffmpeg does not mean it works. */
export const savesVideo = () => (saves ??= cards().then((all) => (process.arch === 'x64' && all.some((x) => /nvidia/i.test(x))
  ? run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=1080x1920:r=30', '-frames:v', '15', '-pix_fmt', 'yuv420p', '-c:v', 'h264_nvenc', '-b:v', '12M', '-f', 'null', '-'], { timeout: 30_000 }).then(() => true, () => false)
  : false)));

let step = 0; // 0: the card draws and saves, 1: it only draws, 2: the processor does everything
/** Does work on the card. When that fails, one part after the other goes to the processor, and what worked is used until the app starts again.
 * @param work gets { draw, save, failed }: what the card may do, or that it was tried and could not */
export async function onCard(work, { ready = cards, canSave = savesVideo, log = console.error } = {}) {
  if (!(await ready()).length) return work({ draw: false, save: false, failed: false });
  const how = [...(await canSave() ? [[0, { draw: true, save: true, failed: false }]] : []), [1, { draw: true, save: false, failed: false }], [2, { draw: false, save: false, failed: true }]].filter(([n]) => n >= step);
  let first;
  for (const [n, may] of how) {
    try {
      const made = await work(may);
      if (first) { step = n; log(`The graphics card could not ${n === 1 ? 'save the video' : 'draw this'}, so the processor does that now: ${String(first.message).split('\n')[0].slice(0, 200)}`); }
      return made;
    } catch (e) { first ??= e; }
  }
  throw first;
}
export const again = () => { step = 0; };

/** What draws the 3D scenes, in the browser's own words. */
export const drawn = { by: null };
export const readDrawnBy = ({ text }) => { const m = /^drawn by (.+)$/.exec(text ?? ''); if (m) drawn.by = m[1]; };

const PLACE = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences';
/** A laptop with two cards gives a hidden browser the weaker one. This is the same choice as Settings > Display > Graphics,
 * for the app's own browser only. A choice that is already there stays. */
export async function preferStrongCard(program, { all, reg = (...a) => run('reg.exe', a, { timeout: 15_000 }) } = {}) {
  if ((all ?? await cards()).length < 2) return false;
  if (await reg('query', PLACE, '/v', program).then(() => true, () => false)) return true;
  return reg('add', PLACE, '/v', program, '/t', 'REG_SZ', '/d', 'GpuPreference=2;', '/f').then(() => true, () => false);
}
