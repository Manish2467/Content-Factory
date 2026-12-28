"""How much a voice rises and falls. Reads [[file, from, to], ...] from stdin; prints {"moves": [semitones or null, ...]}."""
import json, sys, warnings

warnings.filterwarnings("ignore")
import librosa, numpy as np

out, held = [], {}
for f, a, b in json.loads(sys.stdin.buffer.read().decode("utf-8")):
    if f not in held:
        held = {f: librosa.load(f, sr=16000)[0]}
    w = held[f][int(a * 16000):None if b is None else int(b * 16000)]
    out.append(None)
    if len(w) < 8000:
        continue
    pitch, voiced, _ = librosa.pyin(w, fmin=65, fmax=500, sr=16000, frame_length=1024, hop_length=256)
    pitch = pitch[voiced & ~np.isnan(pitch)]
    if len(pitch) > 20:
        lo, hi = np.percentile(pitch, [10, 90])
        out[-1] = round(float(12 * np.log2(hi / lo)), 1)
print(json.dumps({"moves": out}))
