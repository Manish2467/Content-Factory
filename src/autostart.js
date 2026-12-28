// Runs "start" at login and restarts it after a crash: macOS launchd, or the Windows Startup folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, at } from './config.js';
import { run } from './util.js';
import { windows } from './platform.js';

const LABEL = 'local.content-factory';
const plist = path.join(os.homedir(), 'Library/LaunchAgents', `${LABEL}.plist`);
const log = () => at('.state/start.log');
const target = `gui/${process.getuid?.()}`;
const x = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const logs = () => (fs.existsSync(log()) ? fs.readFileSync(log(), 'utf8').split('\n').slice(-60).join('\n') : 'No log yet.');
const USE = 'Use: npm run autostart -- install | status | logs | restart | uninstall';

export async function autostart(cmd) {
  if (windows()) return onWindows(cmd);
  if (process.platform !== 'darwin') throw new Error('Start at login works on macOS and Windows. Here, run "npm start" with your own service manager.');
  if (cmd === 'install') {
    fs.mkdirSync(at('.state'), { recursive: true });
    fs.mkdirSync(path.dirname(plist), { recursive: true });
    const s = (v) => `<string>${x(v)}</string>`;
    fs.writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key>${s(LABEL)}
<key>ProgramArguments</key><array>${s(process.execPath)}${s(at('src/cli.js'))}${s('start')}</array>
<key>WorkingDirectory</key>${s(ROOT)}
<key>EnvironmentVariables</key><dict><key>PATH</key>${s(process.env.PATH)}<key>CF_LAUNCHD</key>${s('1')}</dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>15</integer>
<key>StandardOutPath</key>${s(log())}<key>StandardErrorPath</key>${s(log())}
</dict></plist>\n`);
    await run('launchctl', ['bootout', `${target}/${LABEL}`]).catch(() => {});
    await run('launchctl', ['bootstrap', target, plist]);
    return `Installed. It starts at every login.\nIf the log says "Operation not permitted", allow Node to read your Desktop folder in System Settings > Privacy & Security, or move this folder out of Desktop.\nLog: ${log()}`;
  }
  if (cmd === 'uninstall') { await run('launchctl', ['bootout', `${target}/${LABEL}`]).catch(() => {}); fs.rmSync(plist, { force: true }); return 'Removed.'; }
  if (cmd === 'restart') { await run('launchctl', ['kickstart', '-k', `${target}/${LABEL}`]); return 'Restarted.'; }
  if (cmd === 'logs') return logs();
  if (cmd === 'status') return run('launchctl', ['print', `${target}/${LABEL}`]).then((r) => r.stdout.split('\n').filter((l) => /^\s*(state|pid|last exit code) =/.test(l)).join('\n'), () => 'Not installed.');
  throw new Error(USE);
}

/** The Windows startup file. It runs in a small window and starts the app again if it stops, as long as the file exists. */
export function startupFile(root, node) {
  const q = (s) => `"${s.replaceAll('%', '%%')}"`;
  return ['@echo off', 'chcp 65001 >nul', 'if not "%~1"=="run" (start "Content Factory" /min "%~f0" run & exit /b)', `cd /d ${q(root)}`, 'set CF_LAUNCHD=1', ':again',
    `${q(node)} "src\\cli.js" start >> ".state\\start.log" 2>&1`, 'ping -n 16 127.0.0.1 >nul', 'if exist "%~f0" goto again', 'exit', ''].join('\r\n');
}
function onWindows(cmd) {
  const file = path.join(process.env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Content Factory.cmd');
  if (cmd === 'install') {
    fs.mkdirSync(at('.state'), { recursive: true }); fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, startupFile(ROOT, process.execPath));
    return `Installed. It starts at every login, in a small window called Content Factory.\nTo use it now, open windows\\Start.cmd.\nLog: ${log()}`;
  }
  if (cmd === 'uninstall') { fs.rmSync(file, { force: true }); return 'Removed. Close the Content Factory window if it is still open.'; }
  if (cmd === 'restart') return 'Close the Content Factory window, then open windows\\Start.cmd.';
  if (cmd === 'logs') return logs();
  if (cmd === 'status') return fs.existsSync(file) ? 'Installed. It starts at every login.' : 'Not installed.';
  throw new Error(USE);
}
