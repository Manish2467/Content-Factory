"""Whispering, and breaths. A whisper is speech without the buzz of the voice: the shape of the mouth stays, and air is
heard in place of the buzz. So the shape is measured 100 times a second and noise is sent through it."""
import librosa, numpy as np
from scipy.signal import butter, lfilter, sosfiltfilt
from lively import HOP, melody


def whisper(w, sr, seed=1):
    w = np.asarray(w, dtype=np.float64); size, hop, order = int(sr * 0.03) // 2 * 2, int(sr * 0.0075), 26
    sharp, win, rng = lfilter([1, -0.95], [1], w), np.hanning(int(sr * 0.03) // 2 * 2 + 1)[:-1], np.random.default_rng(seed)
    noise, out, total = rng.standard_normal(len(w) + size), np.zeros(len(w) + size), np.zeros(len(w) + size)
    sharp = np.pad(sharp, (0, size))
    for i in range(0, len(w), hop):
        f = sharp[i:i + size] * win; power = np.sqrt(np.mean(f ** 2))
        if power < 1e-5:
            total[i:i + size] += win; continue
        shape = librosa.lpc(f + 1e-6 * noise[i:i + size], order=order) * 0.985 ** np.arange(order + 1)
        g = lfilter([1], shape, noise[i:i + size]) * win
        out[i:i + size] += g * power / (np.sqrt(np.mean(g ** 2)) + 1e-9); total[i:i + size] += win
    air = lfilter([1], [1, -0.7], (out / np.maximum(total, 0.3))[:len(w)])  # less bass than speech, as in a real whisper
    air = sosfiltfilt(butter(2, 250, "high", fs=sr, output="sos"), air)
    voiced = np.interp(np.arange(len(w)), np.arange(len(f0 := melody(w.astype(np.float32), sr))) * HOP, np.convolve(f0 > 0, np.ones(5) / 5, mode="same"))
    rms = lambda x, m: np.sqrt(np.sum(x ** 2 * m) / (np.sum(m) + 1e-9))
    air *= 0.55 * rms(w, voiced) / (rms(air, voiced) + 1e-9)
    crisp = sosfiltfilt(butter(2, 1200, "high", fs=sr, output="sos"), w)  # s, t and k are made of air already
    return (air * voiced + (0.8 * crisp + 0.2 * air) * (1 - voiced)).astype(np.float32)


def hum(w, sr):
    """The same voice with the mouth closed: only the low part comes through the nose."""
    return sosfiltfilt(butter(3, 380, "low", fs=sr, output="sos"), np.asarray(w, dtype=np.float64)).astype(np.float32)


def breath(kind, sr, seed=1):
    """A sigh or breath out falls; a breath in or gasp rises and stops."""
    long, bands = {"sigh": (1.05, (520, 1150, 2500)), "exhale": (0.7, (600, 1300, 2600)), "inhale": (0.55, (900, 1900, 3300)), "gasp": (0.32, (1000, 2100, 3500))}[kind]
    n = int(long * sr); t = np.linspace(0, 1, n); air = np.random.default_rng(seed).standard_normal(n)
    bend = 1 - 0.18 * t if kind in ("sigh", "exhale") else 0.9 + 0.2 * t; out = np.zeros(n); step = int(sr * 0.02)
    for c, g in zip(bands, (1, 0.6, 0.3)):
        zi = np.zeros(2); y = np.zeros(n)
        for i in range(0, n, step):  # the mouth moves while breathing
            f = c * bend[i]; r = np.exp(-np.pi * f * 0.35 / sr); a = [1, -2 * r * np.cos(2 * np.pi * f / sr), r * r]
            y[i:i + step], zi = lfilter([1 - r], a, air[i:i + step], zi=zi)
        out += g * y / (y.std() + 1e-9)
    shape = np.minimum(1, t / 0.16) ** 1.5 * (1 - t) ** 1.4 if kind in ("sigh", "exhale") else t ** 1.3 * np.minimum(1, (1 - t) / 0.1)
    out *= shape
    return (out / np.abs(out).max() * 0.16).astype(np.float32)
