"""Original score + UI sound design for the STUDORA product film.

Everything is synthesised here from sine waves and filtered noise, so the track is
original and free of licensing concerns. Timing comes from the compositor's cue sheet.

  python3 music.py <cues.json> <out.wav>
"""
import json
import sys
import wave

import numpy as np

SR = 48_000
cfg = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
DUR = float(cfg["duration"])
BAR = float(cfg["bar"])
BEAT = BAR / 4
cues = cfg["cues"]
N = int(DUR * SR) + SR
rng = np.random.default_rng(7)

music = np.zeros((N, 2))
sfx = np.zeros((N, 2))
t_all = np.arange(N) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def first(kind, default=None):
    xs = [c["t"] for c in cues if c["kind"] == kind]
    return xs[0] if xs else default


def add(buf, start, sig, pan=0.0, gain=1.0):
    i0 = int(start * SR)
    if i0 >= N:
        return
    sig = sig[: N - i0]
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    if sig.ndim == 1:
        buf[i0 : i0 + len(sig), 0] += sig * gain * l * 1.414
        buf[i0 : i0 + len(sig), 1] += sig * gain * r * 1.414
    else:
        buf[i0 : i0 + len(sig)] += sig * gain


def env_adsr(n, a, r, sustain=1.0):
    e = np.full(n, sustain)
    na, nr = int(a * SR), int(r * SR)
    if na:
        e[:na] = np.linspace(0, sustain, na) ** 1.5
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr) ** 2
    return e


def lowpass(x, cutoff):
    """One-pole low-pass; cutoff may be an array (sweeps)."""
    cutoff = np.broadcast_to(np.asarray(cutoff, float), x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


# ---------------------------------------------------------------- sections
t_rise = first("rise", 7.2)            # window enters: arpeggio joins
t_type = first("key", t_rise + 9)      # planning: bass joins
t_tick = first("tick", t_type + 12)    # focus: soft pulse joins
t_fall = first("fall", DUR - 12)       # window leaves: band drops out
t_logo = first("logo", DUR - 10)       # end card
q = lambda t: np.floor(t / BAR) * BAR   # snap to the bar
S_ARP, S_BASS, S_DRUM, S_OUT = q(t_rise), q(t_type), q(t_tick - BEAT), q(t_fall) + BAR * 0.5

# D major colour: Dmaj9 – Bm9 – Gmaj9 – A(add9) — one chord per bar
CHORDS = [
    [50, 57, 61, 64, 66],
    [47, 54, 57, 61, 62],
    [43, 50, 54, 57, 59],
    [45, 52, 57, 59, 64],
]
ROOTS = [38, 35, 31, 33]
n_bars = int(np.ceil(DUR / BAR)) + 1

# ---------------------------------------------------------------- pad
for b in range(n_bars):
    t0 = b * BAR
    if t0 > DUR:
        break
    final = t0 >= t_logo - 0.01
    chord = [50, 57, 62, 66, 69, 73] if final else CHORDS[b % 4]
    length = (DUR - t0 + 0.5) if final else BAR + 1.4
    n = int(length * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for m in chord:
        f = midi(m)
        for det in (-0.0023, 0.0, 0.0021):
            ph = rng.uniform(0, 2 * np.pi)
            sig += np.sin(2 * np.pi * f * (1 + det) * tt + ph)
            sig += 0.22 * np.sin(2 * np.pi * 2 * f * (1 + det) * tt + ph)
            sig += 0.07 * np.sin(2 * np.pi * 3 * f * (1 + det) * tt + ph)
    sig /= len(chord) * 3
    sig *= env_adsr(n, 0.9 if b else 2.2, 1.6 if final else 1.4)
    sig *= 1 + 0.06 * np.sin(2 * np.pi * 0.21 * tt)
    lvl = 0.16 if t0 < S_ARP else 0.13
    if final:
        lvl = 0.17
        sig *= np.linspace(1, 0, n) ** 0.6
    add(music, t0, sig, pan=0.0, gain=lvl)
    if final:
        break

# ---------------------------------------------------------------- arpeggio
def pluck(f, length=0.9, tau=0.32):
    n = int(length * SR)
    tt = np.arange(n) / SR
    e = np.exp(-tt / tau) * np.minimum(1, tt / 0.004)
    return (np.sin(2 * np.pi * f * tt) + 0.28 * np.sin(2 * np.pi * 2 * f * tt) + 0.06 * np.sin(2 * np.pi * 3 * f * tt)) * e

PATTERN = [0, 2, 4, 3, 1, 3, 4, 2]  # chord-tone indices over eight 8th notes
for b in range(n_bars):
    t0 = b * BAR
    if t0 < S_ARP or t0 >= S_OUT:
        continue
    chord = CHORDS[b % 4]
    for k, idx in enumerate(PATTERN):
        tn = t0 + k * BEAT / 2
        if tn >= S_OUT:
            break
        m = chord[idx % len(chord)] + 12
        accent = 1.0 if k % 4 == 0 else 0.72
        add(music, tn, pluck(midi(m)), pan=-0.32 if k % 2 else 0.32, gain=0.085 * accent)

# ---------------------------------------------------------------- bass
for b in range(n_bars):
    t0 = b * BAR
    if t0 < S_BASS or t0 >= S_OUT:
        continue
    f = midi(ROOTS[b % 4])
    n = int(BAR * SR)
    tt = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * f * tt) + 0.18 * np.sin(2 * np.pi * 2 * f * tt)) * env_adsr(n, 0.06, 0.35, 1.0) * (0.8 + 0.2 * np.exp(-tt / 0.6))
    add(music, t0, sig, gain=0.085)

# ---------------------------------------------------------------- soft pulse
for b in range(n_bars):
    t0 = b * BAR
    if t0 < S_DRUM or t0 >= S_OUT - BAR * 0.5:
        continue
    for beat in (0, 2):
        n = int(0.32 * SR)
        tt = np.arange(n) / SR
        f = 48 + 60 * np.exp(-tt / 0.03)
        kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.11)
        add(music, t0 + beat * BEAT, kick, gain=0.17)
    for k in range(8):
        if k % 2 == 1:
            n = int(0.05 * SR)
            noise = np.diff(rng.standard_normal(n + 1))
            add(music, t0 + k * BEAT / 2, noise * np.exp(-np.arange(n) / SR / 0.012), pan=0.18, gain=0.018)

# ---------------------------------------------------------------- shimmer in the opening
for i, tn in enumerate(np.arange(0.6, max(0.6, S_ARP - 0.3), BAR / 2)):
    m = [74, 78, 81, 85][i % 4]
    add(music, tn, pluck(midi(m), 1.6, 0.7), pan=[-0.5, 0.4, -0.2, 0.5][i % 4], gain=0.035)

# ---------------------------------------------------------------- reverb (music bus)
ir_len = int(2.4 * SR)
ir_t = np.arange(ir_len) / SR
ir = np.stack([rng.standard_normal(ir_len) * np.exp(-ir_t / 0.55) for _ in range(2)], axis=1)
ir[: int(0.012 * SR)] = 0
ir /= np.sqrt((ir ** 2).sum(axis=0))
size = 1 << int(np.ceil(np.log2(N + ir_len)))
wet = np.stack([np.fft.irfft(np.fft.rfft(music[:, c], size) * np.fft.rfft(ir[:, c], size), size)[:N] for c in range(2)], axis=1)
music = music * 0.82 + wet * 0.32

# ---------------------------------------------------------------- UI sound design
def click(pitch=2300, tau=0.007, thump=True):
    n = int(0.06 * SR)
    tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * pitch * tt) * np.exp(-tt / tau)
    s[: int(0.0015 * SR)] += rng.standard_normal(int(0.0015 * SR)) * 0.6
    if thump:
        s += 0.6 * np.sin(2 * np.pi * 170 * tt) * np.exp(-tt / 0.014)
    return s

def whoosh(length, lo, hi, tau_shape=0.45):
    n = int(length * SR)
    k = np.linspace(0, 1, n)
    shape = np.sin(np.pi * k) ** 2
    noise = rng.standard_normal(n)
    cut = lo + (hi - lo) * np.sin(np.pi * k) ** 1.5
    s = lowpass(noise, cut)
    s = s - lowpass(s, 120)
    return s * shape / (np.abs(s).max() + 1e-9)

def chime():
    out = np.zeros(int(0.9 * SR))
    for d, f in ((0, 1046.5), (0.075, 1568.0)):
        n = len(out) - int(d * SR)
        tt = np.arange(n) / SR
        out[int(d * SR):] += (np.sin(2 * np.pi * f * tt) + 0.2 * np.sin(2 * np.pi * 2.01 * f * tt)) * np.exp(-tt / 0.28) * np.minimum(1, tt / 0.003)
    return out

def bell():
    n = int(3.2 * SR)
    tt = np.arange(n) / SR
    s = np.zeros(n)
    for f, a in ((1174.7, 1.0), (1480.0, 0.6), (1760.0, 0.5), (2349.3, 0.25)):
        s += a * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 1.1)
    return s * np.minimum(1, tt / 0.004)

for c in cues:
    t, k = c["t"], c["kind"]
    if k == "click":
        add(sfx, t, click(), gain=0.30)
    elif k == "key":
        add(sfx, t, click(pitch=rng.uniform(3100, 3900), tau=0.004, thump=False), pan=rng.uniform(-0.15, 0.15), gain=0.085)
    elif k == "tick":
        add(sfx, t, click(pitch=1750, tau=0.012, thump=False), gain=0.06)
    elif k == "whoosh":
        add(sfx, t - 0.22, whoosh(0.75, 250, 2200), pan=0.15, gain=0.045)
    elif k == "swish":
        add(sfx, t - 0.08, whoosh(0.5, 700, 3600), pan=0.35, gain=0.028)
    elif k == "rise":
        add(sfx, t - 0.2, whoosh(1.5, 140, 1300), gain=0.055)
    elif k == "fall":
        add(sfx, t, whoosh(1.4, 120, 1000), gain=0.04)
    elif k == "chime":
        add(sfx, t, chime(), pan=0.1, gain=0.10)
    elif k == "logo":
        add(sfx, t, bell(), gain=0.085)

# ---------------------------------------------------------------- master
mix = music + sfx
fade_in = np.minimum(1, t_all / 0.6)[:, None]
fade_out = np.clip((DUR - t_all) / 1.4, 0, 1)[:, None] ** 1.5
mix = mix * fade_in * fade_out
mix = mix[: int(DUR * SR)]
rms = np.sqrt((mix ** 2).mean())
mix *= 10 ** (-17.5 / 20) / max(rms, 1e-9)          # ~ -17.5 dBFS RMS: comfortable for online video
mix = np.tanh(mix * 1.1) / np.tanh(1.1)              # gentle soft-clip
peak = np.abs(mix).max()
if peak > 10 ** (-1 / 20):
    mix *= 10 ** (-1 / 20) / peak                     # true ceiling −1 dBFS
pcm = (mix * 32767).astype("<i2")
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(json.dumps({"seconds": round(len(mix) / SR, 2), "rms_dbfs": round(20 * np.log10(np.sqrt((mix ** 2).mean())), 1),
                  "peak_dbfs": round(20 * np.log10(np.abs(mix).max()), 2), "sections": [round(x, 2) for x in (S_ARP, S_BASS, S_DRUM, S_OUT, t_logo)]}))
