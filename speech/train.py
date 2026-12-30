"""Teaches the Swar voice model one person's way of speaking. Started by src/training.js.

First line of stdin: {root, dir, clips: [{file, text, held}]}. Writes dir/model.pt, the best model so far.
"stop" on stdin, or the end of stdin because the app was closed, saves dir/resume.pt; the next run goes on from there.
Prints one JSON line now and then ({step, steps, left, closer}), and at the end {end: "done" | "stopped", step, steps, base, best}."""
import json, math, os, random, sys, threading, time

plan = json.loads(sys.stdin.buffer.readline().decode("utf-8"))
root, home = plan["root"], plan["dir"]
os.environ.update(HF_HOME=os.path.join(root, "hf"), HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", PYTORCH_ENABLE_MPS_FALLBACK="1")
sys.path[:0] = [os.path.join(root, "src", "swar"), os.path.join(root, "src", "swar", "pipeline")]
stop = threading.Event()


def wait_for_stop():
    for line in iter(sys.stdin.buffer.readline, b""):
        if line.strip() == b"stop":
            break
    stop.set()


threading.Thread(target=wait_for_stop, daemon=True).start()
import clone, librosa, torch
from device import pick
from f5_tts.api import F5TTS
from torch.nn.utils.rnn import pad_sequence

if hasattr(os, "nice"):
    os.nice(5)  # making a video or a voice meanwhile comes first
SR, HOP = 24000, 256
device = pick(torch, 4)
RATE = float(os.environ.get("CF_TRAIN_RATE", 1e-5))
WARM, LOOKS, PATIENCE = 40, 20, 6
say = lambda **x: print(json.dumps(x), flush=True)
path = lambda name: os.path.join(home, name)


def keep(what, name):
    torch.save(what, path(name + ".new"))
    os.replace(path(name + ".new"), path(name))


def memory():
    try:
        if device == "cuda":  # the card's own memory counts: 24 GB, 10 GB or a small one
            card = torch.cuda.get_device_properties(0).total_memory / 1e9
            return card if card < 22 else 32
        return os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 1e9
    except (AttributeError, ValueError, OSError):
        return 16


model = F5TTS(model="F5TTS_Base", ckpt_file=f"{root}/model/podvoices_ema.pt", vocab_file=f"{root}/model/vocab.txt", device=device).ema_model.float()
clips = []
with torch.no_grad():
    for c in plan["clips"]:
        w = torch.tensor(librosa.load(c["file"], sr=SR)[0])[None].to(device)
        clips.append((model.mel_spec(w).permute(0, 2, 1)[0], clone.to_model_text(c["text"], "chars"), c["held"]))
learn, held = [c for c in clips if not c[2]], [c for c in clips if c[2]]
seconds = sum(len(c[0]) for c in learn) * HOP / SR
AT_ONCE = float(os.environ.get("CF_TRAIN_AT_ONCE", 30 if memory() > 20 else 14 if memory() > 9 else 8))  # seconds of speech in one step
steps = int(os.environ.get("CF_TRAIN_STEPS", max(500, min(4000, seconds * 50 / AT_ONCE))))
every = max(10, steps // LOOKS)


def pack(list_):
    """Clips of about the same length together, AT_ONCE seconds at a time."""
    out, now = [], []
    for c in sorted(list_, key=lambda c: len(c[0])):
        if now and len(c[0]) * (len(now) + 1) * HOP / SR > AT_ONCE:
            out.append(now)
            now = []
        now.append(c)
    return out + [now] if now else out


def loss_of(net, group):
    lens = torch.tensor([len(c[0]) for c in group], device=device)
    return net(pad_sequence([c[0] for c in group], batch_first=True), [c[1] for c in group], lens=lens)[0]


def look(net):
    """How far the model is from lines it was not taught. The same chances are drawn every time, so looks can be compared."""
    was, state = net.training, (random.getstate(), torch.get_rng_state())
    net.eval()
    total = n = 0
    with torch.no_grad():
        for k in range(8):
            for i, group in enumerate(pack(held)):
                random.seed(1000 * k + i), torch.manual_seed(1000 * k + i)
                net.audio_drop_prob = net.cond_drop_prob = 0
                total += loss_of(net, group).item() * len(group)
                n += len(group)
    net.audio_drop_prob, net.cond_drop_prob = drops
    net.train(was)
    random.setstate(state[0]), torch.set_rng_state(state[1])
    return total / n


import copy

drops = (model.audio_drop_prob, model.cond_drop_prob)
slow = copy.deepcopy(model).eval().requires_grad_(False)  # the running average: steadier than the last step
step, base, best, worse = 0, None, None, 0
if os.path.exists(path("resume.pt")):
    old = torch.load(path("resume.pt"), map_location=device, weights_only=True)
    model.load_state_dict(old["model"], strict=False), slow.load_state_dict(old["slow"], strict=False)
    step, base, best, worse = old["step"], old["base"], old["best"], old["worse"]
    del old
else:
    base = best = look(model)
began = step
weights = [p for p in model.parameters() if p.requires_grad]
opt = torch.optim.AdamW(weights, lr=RATE)
random.seed(step), torch.manual_seed(step)
model.train()
queue, t0, saved = [], time.time(), time.time()
save = lambda: keep(dict(model=model.state_dict(), slow=slow.state_dict(), step=step, base=base, best=best, worse=worse), "resume.pt")
closer = lambda: round(100 * (1 - best / base), 1)
say(step=step, steps=steps, closer=closer())
while step < steps and worse < PATIENCE:
    if stop.is_set():
        save()
        say(end="stopped", step=step, steps=steps, base=base, best=best)
        os._exit(0)
    if not queue:
        mixed = [(c, len(c[0]) * random.uniform(0.85, 1.15)) for c in learn]
        order = [c for c, _ in sorted(mixed, key=lambda x: x[1])]
        now = []
        for c in order:
            if now and max(len(x[0]) for x in now + [c]) * (len(now) + 1) * HOP / SR > AT_ONCE:
                queue.append(now)
                now = []
            now.append(c)
        queue.append(now)
        random.shuffle(queue)
    # warms up again after a pause, because the optimiser starts afresh; then slows down towards the end
    rate = RATE * min(1, (step - began + 1) / WARM) * (0.1 + 0.9 * 0.5 * (1 + math.cos(math.pi * step / steps)))
    for g in opt.param_groups:
        g["lr"] = rate
    loss = loss_of(model, queue.pop())
    if torch.isfinite(loss):
        loss.backward()
        torch.nn.utils.clip_grad_norm_(weights, 1.0)
        opt.step()
    opt.zero_grad()
    step += 1
    with torch.no_grad():
        pull = 1 - min(0.99, (1 + step) / (10 + step))
        torch._foreach_lerp_(list(slow.parameters()), list(model.parameters()), pull)
    if step % 5 == 0:
        say(step=step, steps=steps, left=round((time.time() - t0) / (step - began) * (steps - step)), closer=closer())
    if step % every == 0 or step == steps:
        now_ = look(slow)
        if now_ < best * 0.9995:
            best, worse = now_, 0
            keep({k: v.detach().cpu().half() if v.is_floating_point() else v.cpu() for k, v in slow.state_dict().items()}, "model.pt")
        else:
            worse += 1
        print(f"look {step}: {now_:.4f} (start {base:.4f}, best {best:.4f})", file=sys.stderr, flush=True)
        if time.time() - saved > 600:
            save()
            saved = time.time()
say(end="done", step=step, steps=steps, base=base, best=best)
sys.stdout.flush()
os._exit(0)  # the thread that waits for "stop" would make a normal exit crash
