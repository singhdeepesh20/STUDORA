"""Original score + drawing sound design for the STUDORA hand-drawn reel.

Everything is synthesised here (sine waves and filtered noise), so the audio is original and
free of licensing restrictions. Every drawing sound is placed and sized from the animation's
cue sheet, so the marker scratch lasts exactly as long as the stroke on screen.

  python3 sound.py <cues.json> <out.wav> [original|desi|sfxonly]
"""
import json
import sys
import wave

import numpy as np

SR = 48_000
cfg = json.load(open(sys.argv[1]))
DUR = float(cfg["duration"])
cues = cfg["cues"]
# original | desi (Indian-style score) | anthem / anthem-music (signature track, with / without drawing sounds) | sfxonly (drawing sounds only, for adding trending audio in Instagram)
MODE = sys.argv[3] if len(sys.argv) > 3 else 'original'
N = int(DUR * SR) + SR
rng = np.random.default_rng(11)
BPM = 120
BEAT = 60 / BPM
BAR = BEAT * 4

music = np.zeros((N, 2))
sfx = np.zeros((N, 2))


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def first(kind, default):
    xs = [c["t"] for c in cues if c["kind"] == kind]
    return xs[0] if xs else default


def all_t(kind):
    return [c for c in cues if c["kind"] == kind]


def add(buf, start, sig, pan=0.0, gain=1.0):
    i0 = max(0, int(start * SR))
    if i0 >= N or len(sig) == 0:
        return
    sig = sig[: N - i0]
    l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    buf[i0 : i0 + len(sig), 0] += sig * gain * l
    buf[i0 : i0 + len(sig), 1] += sig * gain * r


def onepole(x, fc):
    """Vectorised-ish one-pole low-pass via an IIR in numpy chunks."""
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def band_noise(n, lo, hi):
    """Band-limited noise via FFT masking (fast, any length)."""
    if n <= 0:
        return np.zeros(0)
    size = 1 << int(np.ceil(np.log2(max(n, 64))))
    spec = np.fft.rfft(rng.standard_normal(size))
    f = np.fft.rfftfreq(size, 1 / SR)
    spec *= ((f > lo) & (f < hi)).astype(float) * (1 / np.sqrt(np.maximum(f, 1) / lo)) ** 0.5
    x = np.fft.irfft(spec, size)[:n]
    return x / (np.abs(x).max() + 1e-9)


def grain(n, rate, depth):
    """Slow random texture (the pen catching paper fibres)."""
    k = max(2, int(n / SR * rate) + 2)
    pts = rng.uniform(1 - depth, 1, k)
    return np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)


def env(n, a, r):
    e = np.ones(n)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def pluck(f, length=0.5, tau=0.12, bright=0.35):
    n = int(length * SR)
    t = np.arange(n) / SR
    e = np.exp(-t / tau) * np.minimum(1, t / 0.003)
    return (np.sin(2 * np.pi * f * t) + bright * np.sin(2 * np.pi * 2 * f * t) + 0.1 * np.sin(2 * np.pi * 3 * f * t)) * e


def bell(f, length=1.6, tau=0.6):
    n = int(length * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.15) + 0.25 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t / 0.06)
    return s * np.exp(-t / tau) * np.minimum(1, t / 0.002)


# ------------------------------------------------------------------ story landmarks
t_ding = first("ding", 9.0)
t_morph = first("morph", 14.0)
t_logo = min(c["t"] for c in cues if c["kind"] == "marker2" and c["t"] > 12.0)   # first green logo stroke
paper = [c["t"] for c in all_t("paper")]
t_final = first("final", DUR - 2)
t_end_card = paper[-1] + 0.5 if paper else DUR - 5
snap = lambda t: np.round(t / BAR) * BAR

CHAOS_END = 8.0
GROOVE = snap(t_logo)               # the band comes in with the logo
RESOLVE = t_end_card                # final chord with the brand reveal

if MODE == 'original':
    # ------------------------------------------------------------------ music: chaos (D minor, tense, playful)
    MINOR = [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]]   # Dm Bb Gm A
    for b in range(int(CHAOS_END / BAR)):
        chord = MINOR[b % 4]
        for k in range(8):                                             # 8th-note pizzicato
            t0 = b * BAR + k * BEAT / 2
            m = chord[[0, 1, 2, 1, 0, 2, 1, 2][k]] + (12 if k in (3, 7) else 0)
            add(music, t0, pluck(midi(m), 0.35, 0.07, 0.5), pan=-0.25 if k % 2 else 0.25, gain=0.09 + 0.02 * b / 4)
        n = int(BAR * SR)                                              # low drone
        t = np.arange(n) / SR
        add(music, b * BAR, np.sin(2 * np.pi * midi(chord[0] - 24) * t) * env(n, 0.05, 0.2), gain=0.09)

    # ------------------------------------------------------------------ turning point: hush, then a rising swell
    n = int((GROOVE - CHAOS_END + 0.4) * SR)
    t = np.arange(n) / SR
    pad = sum(np.sin(2 * np.pi * midi(m) * t + rng.uniform(0, 6)) for m in (50, 57, 62, 66, 69)) / 5
    swell = np.minimum(1, t / 0.6) * (0.35 + 0.65 * (t / t[-1]) ** 2.5)
    add(music, CHAOS_END, pad * swell * env(n, 0.3, 0.4), gain=0.14)
    riser_n = int(1.6 * SR)
    add(music, GROOVE - 1.6, band_noise(riser_n, 800, 9000) * np.linspace(0, 1, riser_n) ** 3, gain=0.05)

    # ------------------------------------------------------------------ the groove (D major, bright)
    MAJOR = [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]]   # D Bm G A
    ROOTS = [38, 35, 31, 33]
    MELODY = [74, 76, 78, 81, 78, 76, 74, None, 76, 78, 81, 83, 81, 78, 76, None]   # glockenspiel line
    bars = int(np.ceil((RESOLVE - GROOVE) / BAR))
    for b in range(bars):
        t_bar = GROOVE + b * BAR
        chord = MAJOR[b % 4]
        for k in range(8):
            tn = t_bar + k * BEAT / 2
            if tn >= RESOLVE:
                break
            m = chord[[0, 2, 1, 2, 0, 2, 1, 2][k]] + 12
            add(music, tn, pluck(midi(m), 0.45, 0.11, 0.3), pan=-0.3 if k % 2 else 0.3, gain=0.075)
            if b >= 1 and k % 2 == 0 and MELODY[(b * 4 + k // 2) % 16] is not None:
                add(music, tn, bell(midi(MELODY[(b * 4 + k // 2) % 16] + 12), 0.9, 0.35), pan=0.1, gain=0.028)
        n = int(BAR * SR)
        t = np.arange(n) / SR
        bass = (np.sin(2 * np.pi * midi(ROOTS[b % 4]) * t) + 0.2 * np.sin(2 * np.pi * 2 * midi(ROOTS[b % 4]) * t)) * env(n, 0.02, 0.15) * (0.75 + 0.25 * np.exp(-t / 0.3))
        add(music, t_bar, bass[: int(max(0, RESOLVE - t_bar) * SR)], gain=0.12)
        for beat in range(4):                                         # soft kick on 1 & 3, clap on 2 & 4
            tb = t_bar + beat * BEAT
            if tb >= RESOLVE - 0.05:
                break
            nn = int(0.25 * SR)
            tt = np.arange(nn) / SR
            if beat % 2 == 0:
                f = 50 + 70 * np.exp(-tt / 0.03)
                add(music, tb, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.09), gain=0.2)
            else:
                clap = band_noise(nn, 900, 6000) * (np.exp(-tt / 0.03) + 0.4 * np.exp(-np.maximum(0, tt - 0.012) / 0.05) * (tt > 0.012))
                add(music, tb, clap, gain=0.05)
            hat = band_noise(int(0.04 * SR), 6000, 14000) * np.exp(-np.arange(int(0.04 * SR)) / SR / 0.01)
            add(music, tb + BEAT / 2, hat, pan=0.2, gain=0.025)

    # ------------------------------------------------------------------ resolve with the brand reveal
    n = int((DUR - RESOLVE + 0.2) * SR)
    t = np.arange(n) / SR
    final_chord = sum(np.sin(2 * np.pi * midi(m) * t + rng.uniform(0, 6)) + 0.2 * np.sin(4 * np.pi * midi(m) * t) for m in (50, 57, 62, 66, 69, 74)) / 6
    add(music, RESOLVE, final_chord * env(n, 0.04, 1.2) * np.exp(-t / 3.5), gain=0.2)
    for i, m in enumerate((74, 78, 81, 86)):
        add(music, RESOLVE + 0.05 + i * 0.09, bell(midi(m), 2.0, 0.8), pan=(-0.3, 0.1, 0.3, -0.1)[i], gain=0.04)


elif MODE == 'desi':
    exec(open(__file__.replace('sound.py', 'desi.py')).read())
elif MODE in ('anthem', 'anthem-music'):
    exec(open(__file__.replace('sound.py', 'anthem.py')).read())

# ------------------------------------------------------------------ reverb on the music
ir_len = int(1.6 * SR)
ir_t = np.arange(ir_len) / SR
ir = np.stack([rng.standard_normal(ir_len) * np.exp(-ir_t / 0.35) for _ in range(2)], axis=1)
ir[: int(0.01 * SR)] = 0
ir /= np.sqrt((ir ** 2).sum(axis=0))
size = 1 << int(np.ceil(np.log2(N + ir_len)))
wet = np.stack([np.fft.irfft(np.fft.rfft(music[:, c], size) * np.fft.rfft(ir[:, c], size), size)[:N] for c in range(2)], axis=1)
music = music * 0.85 + wet * 0.25

# ------------------------------------------------------------------ drawing sounds, synced to strokes
def marker(dur, length, bright=False):
    n = max(int(dur * SR), int(0.05 * SR))
    lo, hi = (1400, 6500) if not bright else (1800, 7500)
    x = band_noise(n, lo, hi)
    speed = min(1.0, (length / max(dur, 0.05)) / 2500)            # faster strokes are louder and brighter
    return x * grain(n, 38, 0.55) * env(n, 0.012, 0.035) * (0.55 + 0.45 * speed)

def pencil(dur):
    n = int(dur * SR)
    x = band_noise(n, 2500, 9000)
    letters = 0.45 + 0.55 * np.abs(np.sin(np.pi * 9.5 * np.arange(n) / SR)) ** 1.5   # letter-by-letter rhythm
    return x * grain(n, 60, 0.6) * letters * env(n, 0.02, 0.05)

def pop():
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    f = 900 * np.exp(-t / 0.05) + 500
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03)

def swoosh(dur, lo=300, hi=4000):
    n = int(dur * SR)
    x = band_noise(n, lo, hi)
    k = np.linspace(0, 1, n)
    return x * np.sin(np.pi * k) ** 2

for c in cues:
    t, kind = c["t"], c["kind"]
    d = c.get("dur", 0.2)
    if kind == "marker":
        add(sfx, t, marker(d, c.get("len", 300)), pan=rng.uniform(-0.2, 0.2), gain=0.11)
    elif kind == "marker2":
        add(sfx, t, marker(d, c.get("len", 300), True), pan=rng.uniform(-0.2, 0.2), gain=0.11)
    elif kind == "pencil":
        add(sfx, t, pencil(d), pan=0.05, gain=0.09)
    elif kind == "quick":
        add(sfx, t, pencil(d) * 0.5, gain=0.05)
    elif kind == "dab":
        add(sfx, t, pop(), gain=0.06)
    elif kind == "pop":
        add(sfx, t, pop(), gain=0.12)
        add(sfx, t + 0.02, bell(midi(rng.choice([86, 88, 90, 93])), 0.5, 0.15), gain=0.025)
    elif kind == "tickfast":
        tt, step = t, 0.42
        while tt < t + d:                                          # the clock speeds up
            n = int(0.03 * SR)
            add(sfx, tt, band_noise(n, 2500, 6000) * np.exp(-np.arange(n) / SR / 0.006), pan=-0.5, gain=0.12)
            tt += step
            step = max(0.09, step * 0.9)
    elif kind == "erase":
        n = int(d * SR)
        add(sfx, t, band_noise(n, 600, 3500) * (0.5 + 0.5 * np.abs(np.sin(np.pi * 6 * np.arange(n) / SR))) * env(n, 0.05, 0.1), pan=0.5, gain=0.08)
    elif kind == "ding":
        add(sfx, t, bell(midi(88), 2.2, 0.9), gain=0.09)
        add(sfx, t + 0.12, bell(midi(93), 2.0, 0.8), gain=0.05)
    elif kind == "sweep":
        add(sfx, t, marker(d, 2000, True) * np.linspace(0.6, 1.0, max(int(d * SR), int(0.05 * SR))), pan=0.0, gain=0.12)
        add(sfx, t, swoosh(d + 0.2, 500, 6000), gain=0.05)
    elif kind == "shuffle":
        n = int(d * SR)
        add(sfx, t, band_noise(n, 400, 5000) * grain(n, 20, 0.9) * env(n, 0.05, 0.2), gain=0.07)
    elif kind == "morph":
        add(sfx, t, swoosh(d + 0.2, 200, 2500), gain=0.07)
    elif kind == "reveal":
        add(sfx, t, swoosh(d, 1500, 9000), pan=0.1, gain=0.035)
        add(sfx, t + d - 0.05, bell(midi(rng.choice([86, 90])), 0.6, 0.2), gain=0.03)
    elif kind == "paper":
        add(sfx, t, swoosh(d, 300, 5000) * grain(int(d * SR), 25, 0.7), pan=-0.2, gain=0.1)
    elif kind == "final":
        add(sfx, t, marker(0.35, 1500, True), gain=0.14)
        add(sfx, t + 0.3, bell(midi(86), 1.8, 0.7), gain=0.05)

# ------------------------------------------------------------------ master
mix = music + (0 if MODE.endswith('-music') else sfx)   # '-music' = the song alone, without drawing sounds
ta = np.arange(N) / SR
mix *= np.minimum(1, ta / 0.05)[:, None] * (np.clip((DUR - ta) / 0.8, 0, 1) ** 1.5)[:, None]
mix = mix[: int(DUR * SR)]
rms = np.sqrt((mix ** 2).mean())
mix *= 10 ** ((-21 if MODE == 'sfxonly' else -15 if MODE == 'anthem-music' else -16) / 20) / rms                           # social-video loudness (~ -16 dBFS RMS)
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
peak = np.abs(mix).max()
if peak > 10 ** (-1 / 20):
    mix *= 10 ** (-1 / 20) / peak
with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
sec = lambda a, b: round(20 * np.log10(np.sqrt((mix[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9), 1)
print(json.dumps({"seconds": round(len(mix) / SR, 2), "peak_dbfs": round(20 * np.log10(np.abs(mix).max()), 2),
                  "loudness": {"chaos": sec(0.2, 7.8), "turn": sec(8.2, GROOVE - 0.2), "groove": sec(GROOVE + 0.5, RESOLVE - 0.3), "end": sec(RESOLVE + 0.2, DUR - 1)},
                  "landmarks": {"groove": round(GROOVE, 2), "resolve": round(RESOLVE, 2), "ding": round(t_ding, 2), "final": round(t_final, 2)}}))
