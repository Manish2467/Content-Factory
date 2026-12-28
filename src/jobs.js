// One folder per reel. job.json holds its status; every other file is a stage's output.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { styleOf } from './styles.js';
import { outputDir } from './config.js';
import { readJSON, writeJSON, today } from './util.js';

export const ID = /^r_\d{4}_\d{2}_\d{2}_[a-z0-9-]{1,32}$/;
export const jobDir = (id) => {
  if (!ID.test(id)) throw new Error(`Not a reel id: ${id}`);
  return path.join(outputDir(), id);
};
export const jobFile = (id, ...name) => path.join(jobDir(id), ...name);
export const has = (id, name) => fs.existsSync(jobFile(id, name));

export function newId(question, date = new Date()) {
  const slug = question.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 26).replace(/-$/, '')
    || createHash('sha1').update(question).digest('hex').slice(0, 8);
  const base = `r_${today(date).replaceAll('-', '_')}_${slug}`;
  let id = base;
  const taken = (x) => fs.existsSync(path.join(outputDir(), x)) || fs.existsSync(path.join(outputDir(), '.deleted', x));
  for (let n = 2; taken(id); n++) id = `${base}-${n}`;
  return id;
}

/** The name shown on a video. Undefined means the channel's own; empty means none. */
export const cleanBrand = (v) => {
  if (v === undefined || v === null) return undefined;
  const name = String(v).replace(/[\p{Cc}\s]+/gu, ' ').trim();
  if (name.length > 40) throw new Error('The name on the video must be 40 characters or fewer');
  return name;
};

export function createJob({ question, take = '', pillar = 'custom', demo = false, own = false, dress = false, audio = false, language = 'ne', style = 'photos', brand }) {
  brand = cleanBrand(brand);
  question = String(question ?? '').trim();
  if (question.length < 5) throw new Error('The question is too short');
  if (question.length > 140) throw new Error('The question must be 140 characters or fewer');
  const id = newId(question);
  const job = { id, question, take, pillar, demo, ...(own && { own, dress, audio }), language: language === 'en' ? 'en' : 'ne', style: styleOf(style), ...(brand !== undefined && { brand }), status: 'scripting', createdAt: new Date().toISOString(), posts: {}, views: null };
  writeJSON(jobFile(id, 'job.json'), job);
  return job;
}
export const getJob = (id) => {
  const job = readJSON(jobFile(id, 'job.json'), null);
  if (!job) throw new Error(`No reel called ${id}`);
  return job;
};
export const updateJob = (id, patch) => {
  const job = { ...getJob(id), ...patch, updatedAt: new Date().toISOString() };
  writeJSON(jobFile(id, 'job.json'), job);
  return job;
};
export function listJobs() {
  if (!fs.existsSync(outputDir())) return [];
  return fs.readdirSync(outputDir()).filter((d) => ID.test(d) && has(d, 'job.json')).map(getJob)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
