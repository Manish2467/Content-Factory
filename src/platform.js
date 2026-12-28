// What differs between Windows, macOS and Linux, in one place.
import fs from 'node:fs';
import path from 'node:path';

export const windows = (p = process.platform) => p === 'win32';
/** Saved and served paths always use /, so a project can move between computers. */
export const slash = (p) => p.replaceAll('\\', '/');
/** The file name of a program: whisper-cli is whisper-cli.exe on Windows. */
export const exe = (name, p = process.platform) => (windows(p) ? `${name}.exe` : name);
/** Every place a program may be, best first. */
export function places(name, { p = process.platform, PATH = process.env.PATH ?? '', extra = [] } = {}) {
  const x = windows(p) ? path.win32 : path.posix;
  return [...extra, ...PATH.split(x.delimiter), ...(windows(p) ? [] : ['/opt/homebrew/bin', '/usr/local/bin'])].map((d) => d.replace(/^"|"$/g, '')).filter(Boolean).map((d) => x.join(d, exe(name, p)));
}
export const findProgram = (name, options) => places(name, options).find((f) => fs.existsSync(f));
/** Python inside a virtual environment. */
export const pythonIn = (dir, p = process.platform) => (windows(p) ? path.win32.join(dir, 'Scripts', 'python.exe') : path.posix.join(dir, 'bin/python'));

const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** Renames a file. On Windows a virus scanner or player may hold it for a moment, so it is tried again. */
export function moveFile(from, to, { rename = fs.renameSync, pause = wait } = {}) {
  for (let n = 0; ; n++) {
    try { return rename(from, to); } catch (e) { if (n >= 7 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; pause(25 * 2 ** n); }
  }
}
/** The few settings a helper program needs. Keys and tokens are left out. */
export function plainEnv(from = process.env, p = process.platform) {
  const names = windows(p) ? ['PATH', 'PATHEXT', 'SYSTEMROOT', 'SYSTEMDRIVE', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE'] : ['PATH', 'HOME', 'TMPDIR'];
  const all = new Map(Object.entries(from).map(([k, v]) => [windows(p) ? k.toUpperCase() : k, v]));
  return { ...Object.fromEntries(names.filter((k) => all.get(k) !== undefined).map((k) => [k, all.get(k)])), ...(windows(p) ? {} : { TMPDIR: all.get('TMPDIR') ?? '/tmp' }), PYTHONUTF8: '1' };
}
