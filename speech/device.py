"""Which chip makes the voice: the Mac's own, an NVIDIA card, or the processor."""
import sys


def pick(torch, need=2.2):
    """An NVIDIA card is tried first: an old card or driver is listed but cannot do the work. `need`: free memory in GB."""
    if torch.backends.mps.is_available():
        return "mps"
    try:
        if not torch.cuda.is_available():
            return "cpu"
        free = torch.cuda.mem_get_info()[0] / 1e9
        if free < need:
            raise RuntimeError(f"only {free:.1f} GB of its memory is free")
        a = torch.ones(64, 64, device="cuda")
        float((a @ a).sum() + torch.fft.rfft(a).abs().sum())
        return "cuda"
    except Exception as e:
        print(f"The graphics card is not used: {str(e).splitlines()[0][:200]}", file=sys.stderr)
        return "cpu"
