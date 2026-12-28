// Posts a reel through Instagram's official API. Instagram fetches the file from a
// short-lived Cloudflare link that serves only this video and cover.
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { at } from './config.js';
import { http as call, readJSON, sleep } from './util.js';
import { jobFile, getJob, updateJob } from './jobs.js';
import { captionFor } from './pack.js';
import { postInfo } from './posttext.js';

const API = 'https://graph.instagram.com/v27.0';
const file = () => at('secrets/instagram.json');
export const account = () => readJSON(file(), null);
const save = (data) => {
  fs.mkdirSync(at('secrets'), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file(), JSON.stringify(data, null, 2), { mode: 0o600 });
};
// Tokens travel in a header where Instagram allows it, so they stay out of URLs.
const get = async (path, token) => (await call(`${API}/${path}`, { label: 'Instagram', headers: { authorization: `Bearer ${token}` } })).json();
const post = async (path, token, body) => (await call(`${API}/${path}`, { label: 'Instagram', method: 'POST', retries: 0, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();

export async function connect(token) {
  const me = await get('me?fields=user_id,username', token);
  save({ token, userId: me.user_id, username: me.username, refreshedAt: new Date().toISOString() });
  return me.username;
}
export async function refreshIfDue(now = Date.now()) {
  const a = account();
  if (!a || now - Date.parse(a.refreshedAt) < 7 * 864e5) return false;
  const q = new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: a.token }); // this endpoint only takes it here
  const r = await (await call(`https://graph.instagram.com/refresh_access_token?${q}`, { label: 'Instagram' })).json();
  save({ ...a, token: r.access_token, refreshedAt: new Date(now).toISOString() });
  return true;
}

async function share(files) {
  const secret = randomBytes(18).toString('hex');
  const server = http.createServer((req, res) => {
    const path = files[req.url?.replace(`/${secret}/`, '')];
    if (!path || !req.url.startsWith(`/${secret}/`)) return res.writeHead(404).end();
    const size = fs.statSync(path).size;
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    const from = m ? +m[1] : 0, to = m && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    if (from > to) return res.writeHead(416).end();
    res.writeHead(m ? 206 : 200, { 'content-type': path.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg', 'accept-ranges': 'bytes', 'content-length': to - from + 1, ...(m && { 'content-range': `bytes ${from}-${to}/${size}` }) });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(path, { start: from, end: to }).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${server.address().port}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const close = () => { tunnel.kill(); server.close(); server.closeAllConnections(); };
  try {
    const host = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The temporary link did not start in time')), 45_000);
      tunnel.on('error', (e) => { clearTimeout(timer); reject(e.code === 'ENOENT' ? new Error('cloudflared is not installed. Run: ' + (process.platform === 'win32' ? 'winget install Cloudflare.cloudflared' : 'brew install cloudflared')) : e); });
      tunnel.on('exit', () => { clearTimeout(timer); reject(new Error('The temporary link stopped early')); });
      let log = '';
      tunnel.stderr.on('data', (d) => { log += d; const m = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (m && /Registered tunnel connection/i.test(log)) { clearTimeout(timer); resolve(m[0]); } });
    });
    await sleep(4000); // let the new name reach DNS
    return { url: (name) => `${host}/${secret}/${name}`, close };
  } catch (e) { close(); throw e; }
}

export async function postReel(id) {
  const a = account();
  if (!a) throw new Error('Instagram is not connected');
  const script = readJSON(jobFile(id, 'script.json'));
  const link = await share({ 'reel.mp4': jobFile(id, 'reel.mp4'), 'cover.jpg': jobFile(id, 'cover.jpg') });
  try {
    const box = await post(`${a.userId}/media`, a.token, { media_type: 'REELS', video_url: link.url('reel.mp4'), cover_url: link.url('cover.jpg'), caption: captionFor('instagram', script, readJSON(jobFile(id, 'broll.json'), {}), postInfo(id)), share_to_feed: true });
    for (let i = 0; ; i++) {
      await sleep(i < 4 ? 15_000 : 30_000);
      const { status_code } = await get(`${box.id}?fields=status_code`, a.token);
      if (status_code === 'FINISHED') break;
      if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error('Instagram could not process the video');
      if (i > 20) throw new Error('Instagram is still processing after 10 minutes');
    }
    // From here a failure may still mean "posted", so it is never retried automatically.
    updateJob(id, { posts: { ...getJob(id).posts, instagram: { state: 'publishing', at: new Date().toISOString() } } });
    const done = await post(`${a.userId}/media_publish`, a.token, { creation_id: box.id });
    updateJob(id, { posts: { ...getJob(id).posts, instagram: { state: 'posted', mediaId: done.id, at: new Date().toISOString() } } });
    return done.id;
  } finally { link.close(); }
}
