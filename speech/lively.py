"""Makes calm speech livelier without changing who is speaking: the voice rises and falls more, and sits a little higher.
Pitch-synchronous overlap-add, so the length, the words and the sound of the voice stay. Used by speak.py."""
import librosa, numpy as np
from scipy.signal import butter, medfilt, sosfiltfilt

HOP = 128


def melody(w, sr):
    """The pitch in Hz every HOP samples (0 where there is none), without jumps to the wrong octave."""
    f0, voiced, _ = librosa.pyin(w, fmin=70, fmax=500, sr=sr, frame_length=1024, hop_length=HOP)
    f0 = np.where(voiced & np.isfinite(f0), f0, 0.0)
    if not (f0 > 0).any():
        return f0
    mid = np.median(f0[f0 > 0])
    f0[(f0 > mid * 1.9) | (f0 < mid / 1.9)] = 0
    on = np.flatnonzero(f0)
    for run in np.split(on, np.flatnonzero(np.diff(on) > 1) + 1):
        if len(run) < 5:
            f0[run] = 0
        else:
            f0[run] = medfilt(np.pad(f0[run], 3, mode="edge"), 7)[3:-3]
    return f0


FINE = 4  # pulses are placed on a grid this much finer than the sound, or the voice trembles


def pulses(low, sr, f0):
    """Where each pulse of the voice is. Every one is matched to the shape of the one before, so they are evenly placed."""
    on, marks = np.flatnonzero(f0), []
    period = lambda i: sr / f0[min(max(int(round(i / HOP / FINE)), run[0]), run[-1])]
    for run in np.split(on, np.flatnonzero(np.diff(on) > 1) + 1) if len(on) else []:
        first, last = run[0] * HOP * FINE, min(len(low) - 1, (run[-1] + 1) * HOP * FINE)
        mid = (first + last) // 2; t = int(period(mid))
        lo = max(0, mid - t // 2); start = lo + int(np.argmax(np.abs(low[lo:lo + t]))); mine = [start]
        for way in (1, -1):
            m = start
            while True:
                t = period(m); half = int(t * 0.75); goal = m + way * t; reach = int(t * 0.12)
                a, z = int(goal) - reach - half, int(goal) + reach + half
                if not first <= goal <= last or a < 0 or z >= len(low) or m - half < 0 or m + half >= len(low):
                    break
                # normalised, so a voice getting louder does not pull the mark
                one, there = low[m - half:m + half], np.lib.stride_tricks.sliding_window_view(low[a:z], 2 * half)
                m = a + half + int(np.argmax(there @ one / (np.sqrt((there ** 2).sum(1)) + 1e-6)))
                mine.append(m)
        marks += [np.unique(mine)]
    return marks


def repitch(w, sr, f0, ratio):
    """w with its pitch multiplied by ratio (one number per HOP). What has no pitch is left exactly as it is."""
    w = np.asarray(w, dtype=np.float64); n = len(w)
    fine = librosa.resample(w, orig_sr=sr, target_sr=sr * FINE); rate = sr * FINE
    low = sosfiltfilt(butter(4, [60, 1000], "band", fs=rate, output="sos"), fine)
    out = fine.copy()
    for marks in pulses(low, rate, f0):
        if len(marks) < 4:
            continue
        gaps = np.gradient(marks.astype(float)); a, z = marks[0], marks[-1]
        new, total, pos = np.zeros(len(fine)), np.zeros(len(fine)), float(a)
        while pos <= z:
            k = int(np.searchsorted(marks, pos)); k = k - 1 if k and (k == len(marks) or pos - marks[k - 1] < marks[k] - pos) else k
            t = int(round(gaps[k])); m, o = int(marks[k]), int(round(pos))
            lo, hi = max(-t, -m, -o), min(t, len(fine) - 1 - m, len(fine) - 1 - o)
            win = np.hanning(2 * t + 1)[lo + t:hi + t + 1]
            new[o + lo:o + hi + 1] += fine[m + lo:m + hi + 1] * win; total[o + lo:o + hi + 1] += win
            pos += np.interp(pos, marks, gaps) / np.interp(pos / HOP / FINE, np.arange(len(ratio)), ratio)
        new /= np.maximum(total, 0.5)
        ease = np.interp(np.arange(len(fine)), [a, a + gaps[0], z - gaps[-1], z], [0, 1, 1, 0])  # no step where the voice starts and ends
        out = out * (1 - ease) + new * ease
    return librosa.resample(out, orig_sr=rate, target_sr=sr)[:n].astype(np.float32)


def lively(w, sr, wide=1.7, up=0.4, top=8.0):
    """wide: how much bigger the rises and falls are. up: how much higher, in semitones. top: the most any sound moves."""
    f0 = melody(w, sr); on = f0 > 0
    if on.sum() < 20:
        return np.asarray(w, dtype=np.float32)
    st = 12 * np.log2(f0[on] / np.median(f0[on]))
    move = np.interp(np.arange(len(f0)), np.flatnonzero(on), np.clip(st * (wide - 1) + up, -top, top))
    soft = np.hanning(23)[1:-1]; soft /= soft.sum()  # slow bends only: fast ones are heard as shaking
    return repitch(w, sr, f0, 2 ** (np.convolve(np.pad(move, 10, mode="edge"), soft, mode="valid") / 12))
