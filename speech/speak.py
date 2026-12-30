"""Speaks Nepali and English text with the Swar model (Naamche Labs, weights CC BY-SA 4.0). Started by src/speech.js.

Reads one JSON plan from stdin: {root, seed, out, parts: [{text, ref, refText, speed, db, gap, pitch, lively: [wide, up], fx, model}, {sound, gap}, {make, say, gap}]}
and prints "part <n> <start> <end>" after each one, in seconds. `gap` is the silence, in seconds, after a part."""
import gzip, json, os, sys, tempfile

plan = json.loads(sys.stdin.buffer.read().decode("utf-8"))
root = plan["root"]
os.environ.update(HF_HOME=os.path.join(root, "hf"), HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", PYTORCH_ENABLE_MPS_FALLBACK="1")
sys.path[:0] = [os.path.join(root, "src", "swar"), os.path.join(root, "src", "swar", "pipeline")]
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import clone, librosa, numpy as np, soundfile as sf, torch
from frontend import english
# How English words sound (CMU Pronouncing Dictionary). Without it they are read letter by letter, as if they were Nepali.
sounds = os.path.join(os.path.dirname(os.path.abspath(__file__)), "words", "cmudict.dict.gz")
if os.path.exists(sounds):
    with gzip.open(sounds, "rt", encoding="utf-8") as f:
        english._CMU = {w: ph for w, *ph in (line.split("#")[0].split() for line in f if line.strip()) if "(" not in w}
if sys.platform == "win32":  # there torchaudio needs ffmpeg as loose .dll files; every sample is a WAV, so read it directly
    import torchaudio

    def load(file, *_, **__):
        w, rate = sf.read(file, dtype="float32", always_2d=True)
        return torch.from_numpy(w.T.copy()), rate
    torchaudio.load = load
from f5_tts.api import F5TTS
from device import pick
from airy import breath, hum, whisper
from lively import lively

SR = 24000
clone.patch_f5_chunker()
device = pick(torch)
tts = F5TTS(model="F5TTS_Base", ckpt_file=f"{root}/model/podvoices_ema.pt", vocab_file=f"{root}/model/vocab.txt", device=device)
print("on", torch.cuda.get_device_name() if device == "cuda" else device, flush=True)
tts.ema_model.float()


def level(w, db):
    """The same loudness for every part, so [loud] and [soft] are heard as such."""
    voiced = w[np.abs(w) > 0.02]
    return w * (10 ** ((-19 + db) / 20) / max(1e-4, float(np.sqrt(np.mean(voiced ** 2))) if len(voiced) else 1.0))


loaded, now = {}, None


def use(model):
    """A trained voice has its own model. The base one is kept in memory, so a story can go back and forth."""
    global now
    if model == now:
        return
    if None not in loaded:
        loaded[None] = {k: v.detach().cpu().clone() for k, v in tts.ema_model.state_dict().items()}
    if model not in loaded:
        for k in [k for k in loaded if k is not None][:-1]:
            del loaded[k]
        loaded[model] = torch.load(model, map_location="cpu", weights_only=True)
    tts.ema_model.load_state_dict(loaded[model], strict=False)
    now = model


def speak(**what):
    """When the card runs out of memory, the processor finishes the work."""
    try:
        return tts.infer(**what)
    except torch.cuda.OutOfMemoryError:
        pass
    tts.device = "cpu"
    tts.ema_model.to("cpu"); tts.vocoder.to("cpu")
    torch.cuda.empty_cache()
    print("on cpu", flush=True)
    return tts.infer(**what)


stirred, tmp = {}, tempfile.TemporaryDirectory()


def sample(p):
    """The recording to copy, made livelier when the plan says so. The model copies its melody."""
    if not p.get("lively"):
        return p["ref"]
    key = (p["ref"], *p["lively"])
    if key not in stirred:
        stirred[key] = os.path.join(tmp.name, f"{len(stirred)}.wav")
        sf.write(stirred[key], lively(librosa.load(p["ref"], sr=SR)[0], SR, *p["lively"]), SR)
    return stirred[key]


out, at = [], int(0.12 * SR)
for n, p in enumerate(plan["parts"], 1):
    if p.get("sound"):
        w, _ = librosa.load(p["sound"], sr=SR)
        w = level(w, -2)
    elif p.get("make") and not p.get("say"):
        w = breath(p["make"], SR, plan["seed"] + n)
    elif p.get("text") or p.get("say"):
        ref_text, text = clone.to_model_text(p["refText"], "chars"), clone.to_model_text(p.get("text") or p["say"], "chars")
        ref = sample(p)
        use(p.get("model"))
        clone.set_pace(ref_text, ref)
        w, sr, _ = speak(ref_file=ref, ref_text=ref_text, gen_text=text, nfe_step=16, seed=plan["seed"] + n,
                         speed=clone.speed_for(text, p["speed"]) / p.get("pitch", 1), show_info=lambda *_: None)
        w = np.nan_to_num(np.asarray(w, dtype=np.float32))
        if sr != SR:
            w = librosa.resample(w, orig_sr=sr, target_sr=SR)
        if p.get("pitch", 1) != 1:  # a child sounds higher; it was spoken slower above, so the pace stays
            w = librosa.resample(w, orig_sr=int(SR * p["pitch"]), target_sr=SR)
        w = librosa.effects.trim(w, top_db=38)[0]
        if p.get("fx") == "whisper":
            w = whisper(w, SR, plan["seed"] + n)
        if p.get("make") == "hmm":
            w = hum(w, SR)
        w = level(w, p.get("db", -5 if p.get("make") == "hmm" else -1))
        edge = min(len(w) // 2, int(0.008 * SR))  # no clicks where parts meet
        w[:edge] *= np.linspace(0, 1, edge); w[len(w) - edge:] *= np.linspace(1, 0, edge)
    else:
        w = np.zeros(0, dtype=np.float32)
    rest = np.zeros(int(p.get("gap", 0) * SR), dtype=np.float32)
    out += [w, rest]
    print("part", n, round(at / SR, 3), round((at + len(w)) / SR, 3), flush=True)
    at += len(w) + len(rest)
w = np.concatenate([np.zeros(int(0.12 * SR), dtype=np.float32), *out])
sf.write(plan["out"], np.clip(w, -1, 1), SR)
