// The "My voice" page: read short lines with feeling, train the free voice on them, and compare it with the voice before training.
// Loaded before the page's own script; its helpers ($, h, call, send, tryIt, toast, sure, fill, mmss) are there when these run.
const FEEL = { normal: ['Normal', 'Talk as you would to a friend.'], excited: ['Excited', 'Big energy, as if you cannot wait to tell it.'], happy: ['Happy', 'Smile while you say it.'], serious: ['Serious', 'Slower and firm. This matters.'], curious: ['Curious', 'Really ask it. Let your voice rise.'], sad: ['Sad', 'Soft and slow.'], whisper: ['Whisper', 'Whisper it, close to the microphone.'] };
let trainOpen = false, trainee = null, trainPart = 0, trainLine = '', trainTimer, trainBusy = '', trainNotes = [], trainMic = null, trainKey = '', trainPlayer = null;

async function showTrain() {
  if (trainOpen) return; trainOpen = true; // the whole page refreshes every few seconds: what is being typed here must stay
  try {
    const all = await call('/api/training'); if (!trainOpen) return;
    const id = all.busy ?? trainee?.id ?? saved('trainee') ?? '', p = all.people.find((x) => x.id === id) ?? all.people[0];
    trainee = p ? await call(`/api/training/${p.id}`) : null; if (!trainOpen) return;
    trainKey = ''; if (trainee) firstGap(); drawTrain(all); watchTrain();
  } catch (e) { trainOpen = false; throw e; } // asked again at the next refresh
}
function leaveTrain() { trainOpen = false; clearTimeout(trainTimer); trainMic?.stop(true); trainPlayer?.pause(); trainKey = ''; $('#trainBody').replaceChildren(); }
/** Goes to the first line that is still to be read. */
function firstGap() { const i = trainee.parts.findIndex((p) => p.some((l) => !l.seconds)); trainPart = i < 0 ? 0 : i; trainLine = trainee.parts[trainPart].find((l) => !l.seconds)?.id ?? trainee.parts[trainPart][0].id; }
function watchTrain() {
  clearTimeout(trainTimer); if (!trainOpen || trainee?.training?.state !== 'running') return;
  trainTimer = setTimeout(async () => { try { trainee = await call(`/api/training/${trainee.id}`); drawTrain(); } catch { /* asked again in a moment */ } watchTrain(); }, 2000);
}
const trainTo = (next) => { trainee = next; trainKey = ''; drawTrain(); watchTrain(); };
const playTrain = (name, b) => { trainPlayer?.pause(); if (trainPlayer?.of === name) { trainPlayer = null; return; } const a = trainPlayer = new Audio(`/training-sound/${trainee.id}/${name}?v=${Date.now()}`); a.of = name; const say = b.textContent, end = () => { b.textContent = say; if (trainPlayer === a) trainPlayer = null; }; b.textContent = 'Stop'; a.onended = a.onpause = end; a.play().catch(end); };
const wait = (s) => (s > 5400 ? `about ${Math.round(s / 360) / 10} hours` : s > 90 ? `about ${Math.round(s / 60)} minutes` : 'about a minute');

function drawTrain(all) {
  if (all) showTrain.all = all; all = showTrain.all; const key = JSON.stringify([trainee, trainPart, trainLine, trainBusy, trainNotes, Boolean(trainMic), all.people.length]); if (key === trainKey) return; trainKey = key;
  const box = $('#trainBody'); if (!all.can) return fill(box, h('p', { className: 'note' }, 'The free voice is not installed on this computer, so there is nothing to train.'));
  if (!trainee) return fill(box, newTrainee());
  const t = trainee.training, busy = t?.state === 'running';
  fill(box, all.people.length > 1 || trainee.voice ? h('div', { className: 'chips', role: 'group', 'aria-label': 'Whose voice' }, all.people.map((p) => h('button', { type: 'button', disabled: busy || Boolean(trainMic), 'aria-pressed': String(p.id === trainee.id), onclick: tryIt(async () => { try { localStorage.setItem('trainee', p.id); } catch { /* storage is off */ } trainee = await call(`/api/training/${p.id}`); trainNotes = []; firstGap(); trainTo(trainee); }) }, p.name)), busy ? null : h('button', { type: 'button', className: 'text', onclick: () => { trainee = null; trainKey = ''; drawTrain(); } }, 'Add a person')) : null,
    trainBox(t, busy), busy ? null : reader(), busy ? null : lineList(),
    busy ? null : h('details', { className: 'fold' }, h('summary', {}, 'Delete these recordings'), h('p', { className: 'muted' }, 'Deletes the recordings and the training of this person. A voice you already added to Make a voice stays there.'), h('button', { type: 'button', className: 'bad', style: 'margin-top:12px', onclick: tryIt(async () => { if (!await sure(`Delete ${trainee.name}'s recordings?`, 'The recordings and the training are deleted for good.', 'Delete')) return; await call(`/api/training/${trainee.id}/remove`, {}); trainee = null; trainOpen = false; await showTrain(); }) }, 'Delete')));
}
function newTrainee() {
  const name = h('input', { id: 'tname', maxLength: 30, autocomplete: 'off', placeholder: 'For example: Bhasika voice' }), ok = h('input', { type: 'checkbox', id: 'tok', style: 'flex:none;width:22px;height:22px;min-height:0;margin-top:3px' });
  return h('form', { className: 'spot', style: 'max-width:640px', onsubmit: (e) => { e.preventDefault(); tryIt(async () => { trainee = await call('/api/training', { name: name.value, allowed: ok.checked }); showTrain.all = await call('/api/training'); firstGap(); trainTo(trainee); })(); } },
    h('div', { className: 'f' }, h('label', { htmlFor: 'tname' }, 'Name of the voice'), name),
    h('label', { className: 'row', style: 'flex-wrap:nowrap;align-items:flex-start' }, ok, h('span', {}, 'This is my own voice, or the person has agreed to have it copied. The recordings are of a real person, not made with ElevenLabs or another voice service.')),
    h('div', { className: 'row' }, h('button', { type: 'submit', className: 'main' }, 'Start reading')));
}
function trainBox(t, busy) {
  const s = trainee.seconds, need = trainee.enough, pct = Math.min(100, (s / 600) * 100), start = (label, main = true) => h('button', { type: 'button', className: main ? 'main big' : '', disabled: s < need, onclick: tryIt(async () => { trainNotes = []; trainTo(await call(`/api/training/${trainee.id}/start`, {})); scrollTo({ top: 0 }); }) }, label);
  if (busy) {
    const pc = t.stage === 'compare' ? 98 : t.steps ? Math.max(2, (t.step / t.steps) * 96) : 2, what = { start: 'Getting ready', train: `Training your voice, ${Math.round((t.step / t.steps) * 100)}%`, saving: 'Saving, so it can go on later', compare: 'Speaking test sentences with the old and the new voice' }[t.stage] ?? 'Training your voice';
    return h('section', { className: 'spot', 'aria-live': 'polite' }, h('h3', { style: 'margin:0' }, what), h('div', { className: 'meter' }, h('i', { style: `width:${pc}%` })),
      h('p', { className: 'muted' }, [t.stage === 'train' && t.left !== undefined && t.step > 20 ? `At most ${wait(t.left)} left. It stops earlier when it no longer gets better.` : '', t.closer > 0 ? `It is ${t.closer}% closer to your way of speaking.` : ''].filter(Boolean).join(' ')),
      h('p', { className: 'muted' }, 'Keep the computer plugged in, with the lid open. You can use it for other things, but making videos is slower meanwhile.'),
      t.stage === 'saving' ? null : h('div', { className: 'row' }, h('button', { type: 'button', onclick: tryIt(async () => trainTo(await call(`/api/training/${trainee.id}/stop`, {}))) }, 'Stop, and go on later')));
  }
  if (t?.state === 'done' && t.result) return h('section', { className: 'spot' }, compared(t), trainee.changed ? h('div', { className: 'row' }, start('Train again with the new lines', false)) : null);
  const minutes = h('div', {}, h('div', { className: 'row', style: 'justify-content:space-between' }, h('b', {}, s ? `${mmss(s)} minutes recorded` : 'Nothing recorded yet'), h('span', { className: 'muted' }, s < need ? `${need / 60} minutes to start, 10 is better` : s < 600 ? 'Enough to start. 10 minutes is better' : 'Good. More still helps, up to an hour')), h('div', { className: 'meter', style: 'margin-top:10px' }, h('i', { style: `width:${pct}%` })));
  return h('section', { className: 'spot' }, minutes, t?.state === 'failed' ? h('p', { className: 'warn' }, t.error) : null,
    h('div', { className: 'row' }, start(t?.state === 'stopped' || t?.state === 'failed' ? 'Go on with the training' : 'Train the voice', s >= need), h('span', { className: 'muted' }, t?.state === 'stopped' ? 'It goes on from where it stopped, unless you added lines.' : 'Free, on this computer. It can run overnight.')));
}
/** The old and the new voice say the same new sentences. */
function compared(t) {
  const o = t.result.old, n = t.result.new, gives = (trained) => tryIt(async () => { trainTo(await call(`/api/training/${trainee.id}/use`, { trained })); await refresh(); toast(`${trainee.voice.name} is now in Make a voice`); });
  if (!n) return [h('h3', { style: 'margin:0' }, 'The training did not make the voice better'), h('p', {}, 'That happens when there are few recordings. Read more lines with clear feeling, then train again. You can still use your recordings: each feeling is then copied from you.'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'main', onclick: gives(false) }, 'Use my voice without training'))];
  const row = (name, v, f) => h('div', { className: 'f' }, h('h4', { style: 'margin:0' }, name), h('div', { className: 'row' }, h('button', { type: 'button', onclick: (e) => playTrain(f, e.currentTarget) }, 'Listen')), h('p', { className: 'muted' }, [v.tone !== null && v.tone !== undefined ? `Difference from your tone: ${v.tone}` : '', v.clear !== undefined ? `Words understood: ${v.clear}%` : ''].filter(Boolean).join('. ')));
  const worse = n.clear !== undefined && n.clear < o.clear - 4;
  return [h('h3', { style: 'margin:0' }, 'Your voice is trained. Which one sounds more like you?'), h('p', { className: 'muted' }, 'Both say the same three sentences, which you never read.'),
    h('div', { className: 'two' }, row('Before training', o, 'old.mp3'), row('After training', n, 'new.mp3')),
    o.tone !== undefined ? h('p', { className: 'muted' }, 'A smaller difference is better. It compares how the voice rises and falls with your own reading of the same lines. Your ears decide.') : null,
    worse ? h('p', { className: 'warn' }, 'The new voice says some words less clearly. Listen well before you choose it.') : null,
    h('div', { className: 'row' }, h('button', { type: 'button', className: worse ? '' : 'main', onclick: gives(true) }, 'Use the trained voice'), h('button', { type: 'button', onclick: gives(false) }, 'Use the one before training')),
    trainee.voice ? h('p', { className: 'pass' }, `${trainee.voice.name} is in Make a voice, ${trainee.voice.trained ? 'with' : 'without'} the training. Its feelings come from your own recordings.`) : null];
}
function reader() {
  const part = trainee.parts[trainPart], i = Math.max(0, part.findIndex((l) => l.id === trainLine)), l = part[i], [name, how] = FEEL[l.mood], pick = h('input', { type: 'file', accept: 'audio/*,video/*', onchange: () => { const f = pick.files[0]; pick.value = ''; if (f) tryIt(() => sendPart(f))(); } });
  const go = (d) => { trainLine = part[i + d].id; trainNotes = []; drawTrain(); }, on = Boolean(trainMic);
  return h('section', { style: 'margin-top:34px' }, h('div', { className: 'chips', role: 'group', 'aria-label': 'Part' }, trainee.parts.map((p, k) => h('button', { type: 'button', disabled: on || Boolean(trainBusy), 'aria-pressed': String(k === trainPart), onclick: () => { trainPart = k; trainLine = (p.find((x) => !x.seconds) ?? p[0]).id; trainNotes = []; drawTrain(); } }, `${k < trainee.first ? `Part ${k + 1}` : `Your scripts ${k - trainee.first + 1}`}, ${p.filter((x) => x.seconds).length} of ${p.length}`)), h('button', { type: 'button', className: 'text', disabled: on, onclick: tryIt(async () => { trainee = await call(`/api/training/${trainee.id}/more`, {}); trainPart = trainee.first; trainLine = trainee.parts[trainPart][0].id; trainTo(trainee); }) }, 'More lines, from my scripts')),
    h('div', { className: 'spot reader' }, h('p', { className: 'muted' }, `Line ${i + 1} of ${part.length}`), h('p', {}, h('b', { className: `feel ${l.mood}` }, name), ` ${how}`), h('p', { className: 'read', lang: 'ne' }, l.text),
      h('div', { className: 'row' }, h('button', { type: 'button', id: 'recLine', className: 'main big', disabled: Boolean(trainBusy), onclick: tryIt(recordLine) }, on ? 'Stop' : l.seconds ? 'Record it again' : 'Record'), l.seconds && !on ? h('button', { type: 'button', onclick: (e) => playTrain(`${l.id}.wav`, e.currentTarget) }, 'Listen') : null, on ? null : h('button', { type: 'button', disabled: !i, onclick: () => go(-1) }, 'Back'), on ? null : h('button', { type: 'button', disabled: i === part.length - 1, onclick: () => go(1) }, 'Next'), h('span', { className: 'muted', role: 'status' }, trainBusy || (on ? 'Recording. Press Stop, or the space bar, when you finish the line.' : ''))),
      trainNotes.map((n) => (typeof n === 'string' ? h('p', { className: 'warn' }, n) : n))),
    showTrain.all.listens ? h('div', { className: 'spot' }, h('p', {}, h('b', {}, 'Or record on your phone. '), `Read all ${part.length} lines of this part in one recording, in order, and wait about a second between lines. If you make a mistake, just read that line again.`), h('div', { className: 'row' }, h('label', { className: 'file' }, 'Upload this part', pick), h('span', { className: 'muted' }, 'M4A, MP3, WAV or a video'))) : null);
}
function lineList() {
  const part = trainee.parts[trainPart], left = part.filter((l) => !l.seconds).length;
  return h('details', { className: 'fold', open: true }, h('summary', {}, left ? `All lines of this part, ${left} still to read` : 'All lines of this part, all read'), h('ol', { className: 'lines' }, part.map((l) => h('li', { className: l.id === trainLine ? 'on' : '' }, h('b', { className: `feel ${l.mood}` }, FEEL[l.mood][0]), h('span', { lang: 'ne' }, l.text), h('span', { className: 'row' }, l.seconds ? h('span', { className: 'pass' }, 'Read') : null, h('button', { type: 'button', className: 'text', disabled: Boolean(trainMic), onclick: () => { trainLine = l.id; trainNotes = []; drawTrain(); $('.reader').scrollIntoView({ block: 'center' }); } }, l.seconds ? 'Open' : 'Read it'))))));
}
async function sendPart(f) {
  trainBusy = 'Matching your recording to the lines. This takes about a minute'; trainNotes = []; drawTrain();
  try { const r = await send(`/api/training/${trainee.id}/part?part=${trainPart}`, f), gone = r.missed.length; trainNotes = [...r.notes, ...(gone ? [`${gone} ${gone === 1 ? 'line was' : 'lines were'} not found or not read clearly. Read ${gone === 1 ? 'it' : 'them'} here, one at a time.`] : [])]; trainee = r; const next = r.missed[0]; if (next) trainLine = next; else if (!r.notes.length) firstGap(); toast(`${r.found.length} lines added`); } finally { trainBusy = ''; trainKey = ''; drawTrain(); }
}
async function recordLine() {
  if (trainMic) return trainMic.stop();
  trainPlayer?.pause(); let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { throw new Error('The microphone is blocked. Allow it in the browser, or record on your phone and upload it.'); }
  const bits = [], m = new MediaRecorder(stream), id = trainee.id, line = trainLine; let dropped = false; m.ondataavailable = (e) => bits.push(e.data);
  const late = setTimeout(() => trainMic?.stop(), 24000); trainMic = { stop: (drop) => { dropped = Boolean(drop); if (m.state !== 'inactive') m.stop(); } }; trainNotes = [];
  m.onstop = () => { clearTimeout(late); stream.getTracks().forEach((t) => t.stop()); trainMic = null; if (!dropped) tryIt(() => sendLine(id, line, new Blob(bits, { type: m.mimeType })))(); }; m.start(); drawTrain(); $('#recLine')?.focus();
}
async function sendLine(id, line, blob, keep = false) {
  trainBusy = 'Checking'; trainNotes = []; drawTrain();
  try { const r = await send(`/api/training/${id}/line?line=${line}${keep ? '&sure=1' : ''}`, blob); if (!trainOpen || trainee?.id !== id) return; trainee = r; trainNotes = r.notes; const part = r.parts[trainPart], next = part.slice(part.findIndex((l) => l.id === line) + 1).find((l) => !l.seconds) ?? part.find((l) => !l.seconds); if (next && !r.notes.length) trainLine = next.id; } catch (e) { if (e.ask !== 'keep') throw e; trainNotes = [e.message, h('div', { className: 'row' }, h('button', { type: 'button', onclick: tryIt(() => sendLine(id, line, blob, true)) }, 'Keep it, I said every word'))]; } finally { trainBusy = ''; trainKey = ''; if (trainOpen) { drawTrain(); $('#recLine')?.focus(); } }
}
addEventListener('keydown', (e) => { if (trainMic && e.code === 'Space') { e.preventDefault(); trainMic.stop(); } });
