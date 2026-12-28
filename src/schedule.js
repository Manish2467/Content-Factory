// Daily reel and posting time. Catches up if the Mac was asleep, up to six hours late.
import path from 'node:path';
import { env, flag, num, stateDir } from './config.js';
import { readJSON, writeJSON, today } from './util.js';
import { ideas } from './bank.js';
import { account, refreshIfDue } from './instagram.js';
import * as pipeline from './pipeline.js';

export function minutes(text) {
  if (!text) return null;
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(text.trim());
  const h = m && (m[3] ? (+m[1] % 12) + (/pm/i.test(m[3]) ? 12 : 0) : +m[1]);
  if (!m || h > 23 || +m[2] > 59 || (m[3] && (+m[1] < 1 || +m[1] > 12))) throw new Error(`"${text}" is not a time. Use 08:00 or 6:00 PM.`);
  return h * 60 + +m[2];
}
export const due = (time, last, now) => {
  const at = minutes(time);
  if (at === null || last === today(now)) return false;
  const late = now.getHours() * 60 + now.getMinutes() - at;
  return late >= 0 && late < 360;
};

export function startSchedule({ onIdeas = () => {}, onPack = () => {}, onNote = console.log } = {}) {
  minutes(env('DAILY_TIME')); minutes(env('POST_AT')); // fail now, not at 8 tomorrow
  const file = path.join(stateDir(), 'schedule.json');
  const tick = async () => {
    const now = new Date(), state = readJSON(file, {});
    if (due(env('DAILY_TIME'), state.daily, now)) {
      writeJSON(file, { ...state, daily: today(now) });
      const max = num('STOCK_MAX', 3), stock = pipeline.waitingStock().length;
      if (stock >= max) onNote(`Skipped today's reel: ${stock} finished reels are waiting.`);
      else if (flag('AUTO_PICK', true)) { const [t] = ideas(1); if (t) pipeline.start(t); else onNote('The Curiosity Bank is empty. Add questions to brand/curiosity-bank.json.'); }
      else onIdeas(ideas(3));
    }
    const s2 = readJSON(file, {});
    if (due(env('POST_AT'), s2.post, now)) {
      writeJSON(file, { ...s2, post: today(now) });
      const [job] = pipeline.waitingStock();
      if (job) { if (flag('INSTAGRAM_AUTO_POST') && account() && !job.noVoice && !job.macVoice && !job.posts.instagram) pipeline.act(job.id, 'post_instagram'); await onPack(job); }
    }
    if (account()) await refreshIfDue().then((did) => did && onNote('Refreshed the Instagram sign-in.'));
  };
  const safe = () => tick().catch((e) => console.error(`Schedule: ${e.message}`));
  safe();
  return setInterval(safe, 30_000);
}
