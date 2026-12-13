"""Hinglish story narration for the hand-drawn reel, mixed over the signature track.

Each line is placed in a gap the animation leaves for it and is automatically sped up (never
cut) until it fits. The music is side-chain ducked under the voice; drawing sounds stay audible.

  python3 voiceover.py <music.wav> <sfx.wav> <out.wav> <workdir> [voice]

Voices: macOS built-ins — 'Lekha' (Hindi, hi_IN, default) or 'Rishi' (Indian English).
Note: Apple's system voices are meant for personal use — treat this as a scratch / demo track and
record the same script in a real voice for public posting (see voiceover-script.md).
"""
import json
import subprocess
import sys
import wave

import numpy as np

MUSIC, SFX, OUT, WORK = sys.argv[1:5]
VOICE = sys.argv[5] if len(sys.argv) > 5 else "Lekha"
SR = 48_000

# (start s, must end by s, line). English words are spelled in Devanagari so the Hindi voice
# pronounces them naturally (Hinglish), e.g. असाइनमेंट्स = assignments.
LINES_HI = [
    (0.25, 2.9, "एक स्टूडेंट की ज़िंदगी…"),
    (3.25, 7.9, "असाइनमेंट्स, डेडलाइन्स, एग्ज़ाम्स… सौ प्लान्स, पर कंसिस्टेंसी ज़ीरो।"),
    (9.45, 12.2, "फिर सोचा… अगर सब कुछ एक ही जगह हो तो?"),
    (12.6, 14.6, "मिलिए, स्टूडोरा से।"),
    (14.95, 17.6, "दिन प्लान करो, कैलेंडर देखो,"),
    (17.8, 19.5, "फ़ोकस टाइमर लगाओ,"),
    (19.75, 22.6, "और अपनी प्रोग्रेस ख़ुद देखो।"),
    (24.7, 27.6, "अब… कम केऑस, ज़्यादा प्रोग्रेस।"),
    (30.35, 33.4, "स्टूडोरा — योर लाइफ़, इन सिंक।"),
]
LINES_EN = [
    (0.25, 2.9, "A student's life…"),
    (3.25, 7.9, "Deadlines, exams… a hundred plans, zero consistency."),
    (9.45, 12.2, "Then I thought… what if everything was in one place?"),
    (12.6, 14.6, "Meet STUDORA."),
    (14.95, 17.6, "Plan your day, check your calendar,"),
    (17.8, 19.5, "start a focus timer,"),
    (19.75, 22.6, "and see your progress for yourself."),
    (24.7, 27.6, "Now… less chaos, more progress."),
    (30.35, 33.4, "STUDORA. Your Life, In Sync."),
]
LINES = LINES_EN if VOICE.startswith("Rishi") else LINES_HI


def read(path):
    with wave.open(path) as w:
        assert w.getframerate() == SR, path
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float) / 32768
        return x.reshape(-1, w.getnchannels())


def tts(text, rate, path):
    aiff = path.replace(".wav", ".aiff")
    subprocess.run(["say", "-v", VOICE, "-r", str(rate), "-o", aiff, text], check=True)
    subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@48000", "-c", "1", aiff, path], check=True)
    v = read(path)[:, 0]
    nz = np.flatnonzero(np.abs(v) > 0.01)                       # trim the engine's leading/trailing silence
    return v[max(0, nz[0] - 240): nz[-1] + 2400] if len(nz) else v


music, sfx = read(MUSIC), read(SFX)
N = min(len(music), len(sfx))
music, sfx = music[:N], sfx[:N]
voice = np.zeros(N)
report = []
for i, (t0, t1, text) in enumerate(LINES):
    slot = t1 - t0
    rate = 175
    while True:
        v = tts(text, rate, f"{WORK}/vo-{i}.wav")
        if len(v) / SR <= slot - 0.12 or rate >= 260:
            break
        rate += 10                                              # speak a little faster until it fits
    v = v[: int(slot * SR)]
    v *= np.minimum(1, np.arange(len(v)) / 240) * np.minimum(1, (len(v) - np.arange(len(v))) / 2400)
    s = int(t0 * SR)
    voice[s: s + len(v)] += v[: N - s]
    report.append({"t": t0, "len": round(len(v) / SR, 2), "slot": round(slot, 2), "rate": rate, "text": text})

# warm the voice: gentle low cut + presence lift, light compression
def fft_eq(x, fn):
    size = 1 << int(np.ceil(np.log2(len(x) + 1)))
    X = np.fft.rfft(x, size)
    X *= fn(np.fft.rfftfreq(size, 1 / SR))
    return np.fft.irfft(X, size)[: len(x)]
voice = fft_eq(voice, lambda f: (1 / (1 + (90 / np.maximum(f, 1)) ** 4)) * (1 + 0.35 * np.exp(-0.5 * ((f - 3200) / 1200) ** 2)))
voice = np.tanh(voice / (np.abs(voice).max() + 1e-9) * 1.6) / np.tanh(1.6)

# side-chain ducking: music drops ~9 dB while the voice speaks (fast attack, smooth release)
active = np.abs(voice) > 0.02
win = int(0.12 * SR)
presence = np.convolve(active.astype(float), np.ones(win) / win, mode="same") > 0.05
duck = presence.astype(float)
a_att, a_rel = np.exp(-1 / (0.03 * SR)), np.exp(-1 / (0.35 * SR))
g = np.empty(N); acc = 0.0
for i in range(N):
    target = duck[i]
    acc = (a_att if target > acc else a_rel) * acc + (1 - (a_att if target > acc else a_rel)) * target
    g[i] = acc
music_gain = 1 - 0.65 * g                                         # −9 dB under the voice

mix = music * (0.55 * music_gain)[:, None] + sfx * 0.55 + voice[:, None] * 0.62
mix *= 10 ** (-15 / 20) / np.sqrt((mix ** 2).mean())
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= min(1, 10 ** (-1 / 20) / np.abs(mix).max())
with wave.open(OUT, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
json.dump(report, open(f"{WORK}/vo-report.json", "w"), ensure_ascii=False, indent=1)
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
print(json.dumps({"voice": VOICE, "lines": [(r["t"], r["len"], r["slot"], r["rate"]) for r in report],
                  "music_under_voice_db": db((music * (0.55 * music_gain)[:, None])[presence]), "voice_db": db(voice[presence] * 0.62)}))
