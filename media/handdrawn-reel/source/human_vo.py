"""Turn ONE phone recording of the script into a finished, studio-clean story voiceover.

You read the 9 lines of voiceover-script.md in order, with a ~2 s pause between lines.
This script:
  1. converts any phone format (m4a / mp3 / wav / caf / aiff…) with macOS afconvert,
  2. finds the 9 spoken lines by silence detection (adapts to your room's noise level),
  3. cleans the voice: rumble cut, spectral noise reduction from your own silences,
     de-ess, warmth + presence EQ, gentle compression, level matching,
  4. fits each line into its slot in the video (time-stretch is NOT used, so your voice stays
     natural; a line that is a bit long is allowed to run on if the next gap permits, and
     anything still too long is reported so you can re-record just that line),
  5. ducks the music under your voice and writes the final mix.

  python3 human_vo.py <recording> <music.wav> <sfx.wav> <out.wav> <workdir>
"""
import json
import subprocess
import sys
import wave

import numpy as np

REC, MUSIC, SFX, OUT, WORK = sys.argv[1:6]
SR = 48_000
SLOTS = [  # (start, must end by) — matches voiceover-script.md
    (0.25, 2.9), (3.25, 7.9), (9.45, 12.2), (12.6, 14.6), (14.95, 17.6),
    (17.8, 19.5), (19.75, 22.6), (24.7, 27.6), (30.35, 33.6),
]


def read(path):
    with wave.open(path) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float) / 32768
        return x.reshape(-1, w.getnchannels()), w.getframerate()


# 1. any phone format → 48 kHz mono 16-bit WAV
wav = f"{WORK}/rec.wav"
subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@48000", "-c", "1", REC, wav], check=True)
x, sr = read(wav)
x = x[:, 0]
assert sr == SR

# 2. find the lines: short-time energy against an adaptive noise floor
hop = int(0.01 * SR)
frames = len(x) // hop
e = np.array([np.sqrt((x[i * hop:(i + 1) * hop] ** 2).mean()) for i in range(frames)]) + 1e-9
edb = 20 * np.log10(e)
floor = np.percentile(edb, 15)
speech = edb > floor + 12
# close gaps shorter than 0.45 s (pauses inside a sentence), drop blips shorter than 0.25 s
def runs(mask):
    out, i = [], 0
    while i < len(mask):
        if mask[i]:
            j = i
            while j < len(mask) and mask[j]:
                j += 1
            out.append([i, j]); i = j
        else:
            i += 1
    return out
segs = runs(speech)
merged = []
for s in segs:
    if merged and (s[0] - merged[-1][1]) * hop / SR < 0.45:
        merged[-1][1] = s[1]
    else:
        merged.append(s)
merged = [s for s in merged if (s[1] - s[0]) * hop / SR >= 0.25]
# if the take has extra bits (a cough, a false start), keep the 9 longest-gap-separated lines
while len(merged) > len(SLOTS):
    gaps = [(merged[i + 1][0] - merged[i][1]) for i in range(len(merged) - 1)]
    k = int(np.argmin(gaps))
    merged[k][1] = merged[k + 1][1]; merged.pop(k + 1)
if len(merged) < len(SLOTS):
    sys.exit(f"Found {len(merged)} spoken lines but the script has {len(SLOTS)}. "
             "Leave a clear ~2 second pause between lines and try again.")
lines = [x[max(0, a * hop - int(0.08 * SR)): min(len(x), b * hop + int(0.18 * SR))] for a, b in merged]

# 3. clean the voice
def stft(sig, n=1024, h=256):
    win = np.hanning(n)
    pad = np.concatenate([np.zeros(n), sig, np.zeros(n)])
    return np.array([np.fft.rfft(pad[i:i + n] * win) for i in range(0, len(pad) - n, h)]), len(sig)
def istft(S, length, n=1024, h=256):
    win = np.hanning(n)
    out = np.zeros((len(S) - 1) * h + n); norm = np.zeros_like(out)
    for k, spec in enumerate(S):
        out[k * h:k * h + n] += np.fft.irfft(spec, n) * win; norm[k * h:k * h + n] += win ** 2
    out /= np.maximum(norm, 1e-6)
    return out[n:n + length]

noise_parts = [x[b * hop: merged[i + 1][0] * hop] for i, (a, b) in enumerate(merged[:-1]) if merged[i + 1][0] - b > 40]
noise = np.concatenate(noise_parts) if noise_parts else x[: int(0.4 * SR)]
N_spec = np.mean(np.abs(stft(noise)[0]) ** 2, axis=0) if len(noise) > 2048 else None
freqs = np.fft.rfftfreq(1024, 1 / SR)

def clean(v):
    S, L = stft(v)
    mag2 = np.abs(S) ** 2
    if N_spec is not None:                                     # spectral subtraction with a floor (no "musical noise")
        gain = np.sqrt(np.maximum(1 - 1.6 * N_spec / np.maximum(mag2, 1e-12), 0.08))
        gain = np.apply_along_axis(lambda g: np.convolve(g, np.ones(5) / 5, "same"), 0, gain)  # smooth over time
        S *= gain
    eq = (1 / (1 + (85 / np.maximum(freqs, 1)) ** 4))         # rumble / handling-noise cut
    eq *= 1 + 0.25 * np.exp(-0.5 * ((freqs - 200) / 90) ** 2)  # warmth
    eq *= 1 - 0.2 * np.exp(-0.5 * ((freqs - 450) / 160) ** 2)  # de-box (phone mic)
    eq *= 1 + 0.4 * np.exp(-0.5 * ((freqs - 3500) / 1300) ** 2)  # presence / clarity
    S *= eq
    hi = (freqs > 5000) & (freqs < 9500)                        # de-ess: tame harsh "s" frames only
    sib = np.sqrt((np.abs(S[:, hi]) ** 2).sum(1)); body = np.sqrt((np.abs(S[:, ~hi]) ** 2).sum(1)) + 1e-9
    S[:, hi] *= np.clip(1.6 * body / np.maximum(sib, 1e-9), 0.35, 1)[:, None]
    y = istft(S, L)
    # gentle compression (3:1 above −20 dB) with smooth envelope, then level match
    env = np.convolve(np.abs(y), np.ones(480) / 480, "same") + 1e-6
    lvl = 20 * np.log10(env / (np.abs(y).max() + 1e-9))
    y *= 10 ** (np.where(lvl > -20, -(lvl + 20) * (1 - 1 / 3), 0) / 20)
    y /= np.sqrt((y ** 2).mean()) + 1e-9
    return y * 0.1

lines = [clean(v) for v in lines]

# 4. place each line in its slot (no stretching — natural voice; allow run-on into free time)
music, _ = read(MUSIC); sfx, _ = read(SFX)
T = min(len(music), len(sfx))
voice = np.zeros(T)
report = []
for i, (v, (t0, t1)) in enumerate(zip(lines, SLOTS)):
    nxt = SLOTS[i + 1][0] if i + 1 < len(SLOTS) else T / SR - 0.3
    room = nxt - 0.15 - t0
    dur = len(v) / SR
    s = int(t0 * SR)
    if dur > room:                                             # fade the overflow rather than clip a word mid-way
        v = v[: int(room * SR)] * np.r_[np.ones(int(room * SR) - 2400), np.linspace(1, 0, 2400)]
    fade = np.minimum(1, np.arange(len(v)) / 480) * np.minimum(1, (len(v) - np.arange(len(v))) / 1200)
    voice[s:s + len(v)] += (v * fade)[: T - s]
    report.append({"line": i + 1, "start": t0, "seconds": round(dur, 2), "slot": round(t1 - t0, 2),
                   "status": "ok" if dur <= t1 - t0 else ("runs on (fine)" if dur <= room else "TOO LONG — re-record a bit faster")})

# 5. duck the music under the voice and mix
active = np.convolve((np.abs(voice) > 0.01).astype(float), np.ones(int(0.12 * SR)) / int(0.12 * SR), "same") > 0.05
g = np.empty(T); acc = 0.0
aa, ar = np.exp(-1 / (0.03 * SR)), np.exp(-1 / (0.35 * SR))
for i in range(T):
    c = aa if active[i] > acc else ar
    acc = c * acc + (1 - c) * active[i]; g[i] = acc
mix = music[:T] * (0.55 * (1 - 0.65 * g))[:, None] + sfx[:T] * 0.55 + voice[:, None] * 0.62 / (np.abs(voice).max() + 1e-9)
mix *= 10 ** (-15 / 20) / np.sqrt((mix ** 2).mean())
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= min(1, 10 ** (-1 / 20) / np.abs(mix).max())
with wave.open(OUT, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
noise_red = (10 * np.log10(N_spec.mean() + 1e-12)) if N_spec is not None else None
print(json.dumps({"lines_found": len(merged), "room_noise_db": round(float(floor), 1), "lines": report}, ensure_ascii=False, indent=1))
