// Automatic checks on the finished video, before a person spends time watching it.
import { readJSON, run, writeJSON } from './util.js';
import { jobFile } from './jobs.js';
import { weakFacts } from './script.js';
import { isHealth } from './refs.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function judge({ probe, log, timeline, script, voice, review, job }) {
  const checks = [];
  const add = (name, level, detail) => checks.push({ name, level, detail });
  const v = probe.streams.find((s) => s.codec_type === 'video'), a = probe.streams.find((s) => s.codec_type === 'audio');
  const seconds = Number(probe.format.duration), want = timeline.frames / timeline.fps;

  add('Picture', v?.width === 1080 && v?.height === 1920 && v?.r_frame_rate === '30/1' ? 'pass' : 'fail', v ? `${v.width}x${v.height} at ${v.r_frame_rate} fps` : 'no video track');
  add('Length', Math.abs(seconds - want) > 0.6 || seconds > 180 ? 'fail' : seconds < (script.story ? 8 : 40) || seconds > (script.story ? 180 : 90) ? 'warn' : 'pass', `${seconds.toFixed(1)} s (planned ${want.toFixed(1)} s)`);

  if (voice.kind === 'silent') add('Sound', 'warn', 'Silent preview: no voice was made');
  else {
    const gaps = [...log.matchAll(/silence_duration: ([\d.]+)/g)].map((m) => +m[1]);
    const loud = Number(log.match(/I:\s+(-?[\d.]+|-inf) LUFS(?![\s\S]*I:\s+-?[\d.]+ LUFS)/)?.[1]);
    add('Silence', !a ? 'fail' : gaps.length ? 'warn' : 'pass', !a ? 'no audio track' : gaps.length ? `longest gap ${Math.max(...gaps).toFixed(1)} s` : 'no long gaps');
    add('Loudness', !(loud > -30) ? 'fail' : Math.abs(loud + 14) <= 2.5 ? 'pass' : 'warn', `${Number.isFinite(loud) ? loud : 'no'} LUFS (target -14)`);
  }
  const black = [...log.matchAll(/black_duration:([\d.]+)/g)].map((m) => +m[1]);
  add('Black frames', black.length ? 'fail' : 'pass', black.length ? `${black.length} black section(s)` : 'none');

  const limit = timeline.captionStyle === 'compact' ? 40 : 28;
  const wide = timeline.captions.filter((c) => c.words.map((w) => w.text).join(' ').length > limit);
  const fast = timeline.captions.filter((c) => c.to - c.from < 6);
  const order = timeline.captions.some((c, i, all) => i && c.from < all[i - 1].from);
  add('Captions', order ? 'fail' : wide.length || fast.length ? 'warn' : 'pass', order ? 'captions are out of order' : wide.length ? `${wide.length} may be too wide: "${wide[0].words.map((w) => w.text).join(' ')}"` : fast.length ? `${fast.length} flash by too quickly` : `${timeline.captions.length} pages`);

  add('Visuals', (timeline.shots ?? timeline.scenes).some((s) => s.visual.type === 'empty') ? 'fail' : timeline.warnings.length ? 'warn' : 'pass', timeline.warnings.join('; ') || timeline.shots?.length > timeline.scenes.length ? `${timeline.shots.length} pictures, a new one about every ${(seconds / timeline.shots.length).toFixed(1)} s` : 'every scene has one');
  const weak = weakFacts(script), unsourced = script.facts.filter((f) => !f.source);
  if (!script.story) add('Facts', weak.length ? 'fail' : unsourced.length || !script.facts.length ? 'warn' : 'pass', weak.length ? `${weak.length} low-confidence claim(s)` : unsourced.length ? `${unsourced.length} without a source` : script.facts.length ? `${script.facts.length} with sources` : 'no facts listed');
  if (job.refs?.length) add('Sources', 'pass', job.refs.map((r) => r.name).join(', '));
  else if (!script.facts.some((f) => f.source) && isHealth(script.scenes?.map((s) => s.narration).join(' '))) add('Sources', 'warn', 'This is a health video without a source. Add one under "Change this video".');
  if (review?.skipped) add('Review', 'warn', `Not checked by a second AI: ${review.skipped}`);
  if (voice.kind === 'own') {
    const odd = voice.rate < 5 || voice.rate > 26;
    add('Your recording', odd || ['pauses', 'unsure', 'partly'].includes(voice.timing) ? 'warn' : 'pass', odd ? 'The transcript is much shorter or longer than the recording. Check that they match.' : voice.timing === 'partly' ? `Parts of the recording do not match the script${voice.extra?.length ? `: ${voice.extra.slice(0, 4).map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(', ')}` : ''}. Choose Back to script, then Edit, and write the words you really say there.` : voice.timing === 'unsure' ? 'The recording does not sound like the transcript. Check that you wrote every word you say; captions were timed from your pauses.' : voice.timing === 'pauses' ? 'Captions were timed from your pauses. Watch once to check they match.' : voice.timing === 'matched' ? 'Every word was matched to your voice' : 'Captions use your subtitle times');
  }
  if (voice.kind === 'mac') add('Voice', 'warn', 'Stand-in computer voice, not your ElevenLabs voice');
  if (job.demo) add('Demo', 'warn', 'Demo reel: it cannot be posted');
  return { result: checks.some((c) => c.level === 'fail') ? 'fail' : checks.some((c) => c.level === 'warn') ? 'warn' : 'pass', checks };
}

export async function qualityCheck(job) {
  const file = jobFile(job.id, 'reel.mp4');
  const [p, d] = await Promise.all([
    run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]),
    run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vf', 'scale=270:-2,blackdetect=d=0.3:pix_th=0.03', '-af', 'silencedetect=n=-38dB:d=1.6,ebur128', '-f', 'null', '-']),
  ]);
  const read = (n, f) => readJSON(jobFile(job.id, n), f);
  const report = judge({ probe: JSON.parse(p.stdout), log: d.stderr, timeline: read('timeline.json'), script: read('script.json'), voice: read('voice.json'), review: read('review.json', null), job });
  writeJSON(jobFile(job.id, 'qc.json'), report);
  return report;
}
