# "Your Life, In Sync" — STUDORA's original signature track (exec'd by sound.py in MODE 'anthem').
# Composed and synthesised from scratch: no samples, no loops, no existing songs.
#
# The hook is a five-note motif on the rhythm of "Your-Life-In-Sync" (A F# A B D), sung by a
# formant-synthesised wordless "aah" vocal chop and answered by a bansuri flute. It opens the reel,
# returns as the drop when STUDORA appears, and closes it as a sonic logo.
#
# Helpers from sound.py: add, music, midi, bell, band_noise, env, rng, SR, N, BEAT, BAR,
# CHAOS_END, GROOVE, RESOLVE, DUR, t_ding.

def lp(x, fc):
    size = 1 << int(np.ceil(np.log2(len(x) + 1)))
    X = np.fft.rfft(x, size)
    fq = np.fft.rfftfreq(size, 1 / SR)
    X *= 1 / (1 + (fq / fc) ** 4)
    return np.fft.irfft(X, size)[: len(x)]

VOWELS = {"aah": ((800, 1.0, 110), (1150, 0.6, 130), (2900, 0.25, 220)),
          "ooh": ((350, 1.0, 90), (650, 0.5, 120), (2400, 0.12, 200)),
          "eh": ((550, 1.0, 100), (1800, 0.55, 150), (2600, 0.25, 200))}

def vox(m, length, vowel="aah", glide=0.0):
    """Wordless vocal chop: harmonic source shaped by vowel formants, with vibrato and a scoop."""
    n = int(length * SR)
    t = np.arange(n) / SR
    f0 = midi(m) * (1 + glide * np.exp(-t / 0.05)) * (1 + 0.012 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t / 0.25))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    s = np.zeros(n)
    base = midi(m)
    for k in range(1, 40):
        fk = base * k
        if fk > 6500:
            break
        a = sum(g * np.exp(-0.5 * ((fk - F) / bw) ** 2) for F, g, bw in VOWELS[vowel]) + 0.02 / k
        s += a * np.sin(k * ph)
    breath = band_noise(n, 1800, 6000) * 0.04
    return (s / 3 + breath) * env(n, 0.025, min(0.12, length * 0.4))

def bansuri(m, length, vib=0.018):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = midi(m) * (1 + vib * np.sin(2 * np.pi * 5.0 * t) * np.clip((t - 0.15) / 0.3, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    breath = lp(band_noise(n, 400, 9000), midi(m) * 4) * 0.12 * (0.6 + 0.4 * np.exp(-t / 0.1))
    return (tone + breath) * env(n, 0.06, min(0.2, length * 0.35))

def keys(notes, length):
    """Warm electric-piano chord (FM bell partial that mellows quickly)."""
    n = int(length * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for m in notes:
        f = midi(m)
        s += np.sin(2 * np.pi * f * t + 1.3 * np.exp(-t / 0.35) * np.sin(2 * np.pi * f * t)) * np.exp(-t / 1.6)
    return s / len(notes) * (1 + 0.08 * np.sin(2 * np.pi * 4.5 * t)) * env(n, 0.004, 0.15)

def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 48 + 90 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16)

def snare():
    n = int(0.3 * SR); t = np.arange(n) / SR
    return lp(band_noise(n, 1200, 8000), 6500) * np.exp(-t / 0.07) * 0.8 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.5

def snap():
    n = int(0.12 * SR); t = np.arange(n) / SR
    return band_noise(n, 1800, 7000) * np.exp(-t / 0.018)

def dholak(kind):
    n = int(0.4 * SR); t = np.arange(n) / SR
    if kind == "ge":
        f = 92 + 28 * (1 - np.exp(-t / 0.1))
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    return (np.sin(2 * np.pi * 480 * t) + 0.4 * np.sin(2 * np.pi * 1310 * t) * np.exp(-t / 0.04)) * np.exp(-t / 0.09) + band_noise(n, 1500, 6000) * np.exp(-t / 0.005) * 0.3

def shaker():
    n = int(0.08 * SR); t = np.arange(n) / SR
    return band_noise(n, 5000, 12000) * np.exp(-t / 0.02) * np.minimum(1, t / 0.004)

def sub(m, length):
    n = int(length * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * midi(m) * t) * env(n, 0.01, 0.08)

# The signature motif: "Your - Life - In - Sync"  →  A  F#  A  B | D (held)
HOOK = [(0.0, 69, 0.45, "aah"), (0.5, 66, 0.45, "aah"), (1.0, 69, 0.3, "eh"), (1.5, 71, 0.45, "aah"), (2.0, 74, 1.3, "ooh")]   # (beat, midi, length s, vowel)
PROG = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 67]]   # Dmaj7  Bm7  Gmaj7  A7
ROOT = [38, 35, 31, 33]

def hook(t0, gain=0.11, octave=0, answer=True):
    for beat, m, ln, v in HOOK:
        add(music, t0 + beat * BEAT, vox(m + octave, ln, v, glide=-0.03), pan=0.0, gain=gain)
    if answer:                                                   # bansuri answers the phrase
        for beat, m, ln in ((3.0, 76, 0.25), (3.25, 78, 0.25), (3.5, 81, 0.5)):
            add(music, t0 + beat * BEAT, bansuri(m, ln + 0.15), pan=0.25, gain=0.08)

# ---------------- 0–8 s · the hook first, over a restless, building beat
hook(0.05, gain=0.12)                                            # the very first sound is the hook
for b in range(int(CHAOS_END / BAR)):
    tb = b * BAR
    ch = PROG[(b + 1) % 4]                                       # starts on Bm: unsettled
    add(music, tb, keys([c - 12 for c in ch], BAR) * 0.8, gain=0.05 + 0.01 * b)
    for k in range(16):                                          # 16th-note pulse that grows denser
        if (k % 4 == 2) or (b >= 2 and k % 2 == 1) or (b == 3 and k > 11):
            add(music, tb + k * BEAT / 4, shaker(), pan=0.3, gain=0.05 + 0.02 * b)
    for k in (0, 6, 10) if b < 3 else (0, 3, 6, 8, 10, 12, 14):
        add(music, tb + k * BEAT / 4, kick(), gain=0.15)
    if b >= 1:
        add(music, tb + BEAT, snap(), pan=-0.2, gain=0.09); add(music, tb + 3 * BEAT, snap(), pan=-0.2, gain=0.09)
    if b in (1, 2):                                              # stuttered chops of the hook = the noise in her head
        for j in range(4):
            add(music, tb + 2 * BEAT + j * BEAT / 4, vox(69 if j % 2 else 66, 0.12, "eh"), pan=(-0.4, 0.4)[j % 2], gain=0.07)
    if b == 3:
        for j in range(8):                                       # rising chop run into the stop
            add(music, tb + 2 * BEAT + j * BEAT / 4, vox(66 + j, 0.11, "aah"), pan=(-0.3, 0.3)[j % 2], gain=0.06 + 0.005 * j)

# Tape-stop: the last 0.45 s before the lightbulb winds down in pitch and speed
ts0, ts1 = int((CHAOS_END - 0.45) * SR), int(CHAOS_END * SR)
seg_ = music[ts0:ts1].copy()
n_ = ts1 - ts0
rate = np.linspace(1.0, 0.15, n_) ** 1.3
pos = np.clip(np.cumsum(rate), 0, n_ - 1)
for c in range(2):
    music[ts0:ts1, c] = np.interp(pos, np.arange(n_), seg_[:, c]) * np.linspace(1, 0.2, n_)
music[ts1:int((CHAOS_END + 0.05) * SR)] *= 0

# ---------------- 8–12 s · the turning point: near silence, then the bansuri states the melody alone
n = int((GROOVE - CHAOS_END) * SR)
t = np.arange(n) / SR
pad = sum(np.sin(2 * np.pi * midi(m) * t + rng.uniform(0, 6)) for m in (50, 57, 62, 66)) / 4
add(music, CHAOS_END + 0.4, pad[: n - int(0.4 * SR)] * np.linspace(0, 1, n - int(0.4 * SR)) ** 1.5, gain=0.08)
for beat, m, ln, _ in HOOK:                                      # slow, breathy statement after the ding
    add(music, t_ding + 0.5 + beat * BEAT * 1.4, bansuri(m + 12, ln * 1.4 + 0.2), pan=0.1, gain=0.09)
riser_n = int(1.4 * SR)
add(music, GROOVE - 1.4, band_noise(riser_n, 600, 8000) * np.linspace(0, 1, riser_n) ** 3, gain=0.05)
add(music, GROOVE - 0.5, vox(62, 0.45, "aah", glide=-0.08) * np.linspace(0.3, 1, int(0.45 * SR)), gain=0.06)

# ---------------- 12 s → resolve · the drop: lo-fi desi-pop groove, the hook as chorus
bars = int(np.ceil((RESOLVE - GROOVE) / BAR))
for b in range(bars):
    tb = GROOVE + b * BAR
    L = min(BAR, RESOLVE - tb)
    if L <= 0.05:
        break
    ch = PROG[b % 4]
    add(music, tb, keys(ch, L), pan=0.0, gain=0.07)
    add(music, tb, sub(ROOT[b % 4], L), gain=0.14)
    for k in range(16):
        tk = tb + k * BEAT / 4
        if tk >= RESOLVE - 0.04:
            break
        if k in (0, 7, 10):
            add(music, tk, kick(), gain=0.2)
        if k in (4, 12):
            add(music, tk, snare(), pan=-0.05, gain=0.12); add(music, tk, snap(), pan=-0.25, gain=0.06)
        if k % 2 == 1:
            add(music, tk, shaker(), pan=0.3, gain=0.035)
        if k in (2, 6, 14):
            add(music, tk, dholak("na"), pan=0.2, gain=0.08)
        if k in (3, 11):
            add(music, tk, dholak("ge"), pan=-0.1, gain=0.1)
    if b % 2 == 0 and tb + 4 * BEAT < RESOLVE:                    # the chorus: the hook every two bars
        hook(tb, gain=0.1, answer=(b % 4 == 2))
    elif tb + 3.5 * BEAT < RESOLVE:                              # bansuri fills between choruses
        for beat, m, ln in ((0.5, 78, 0.22), (1.0, 76, 0.22), (1.5, 74, 0.45), (2.5, 71, 0.22), (3.0, 74, 0.6)):
            add(music, tb + beat * BEAT, bansuri(m, ln + 0.15), pan=0.25, gain=0.07)

# ---------------- resolve · the sonic logo, slower, on vocal + bell, then the final chord
hook(RESOLVE + 0.15, gain=0.1, answer=False)
for beat, m, ln, _ in HOOK:
    add(music, RESOLVE + 0.15 + beat * BEAT, bell(midi(m + 12), 1.4, 0.5), pan=0.15, gain=0.03)
add(music, RESOLVE + 0.15 + 2 * BEAT, keys([50, 57, 62, 66, 69], DUR - RESOLVE - 1.0), gain=0.09)
add(music, RESOLVE + 0.15 + 2 * BEAT, sub(38, DUR - RESOLVE - 1.3), gain=0.1)

# ---------------- dynamics: a loud hook, a real hush at the turning point, then the drop
tt_ = np.arange(N) / SR
shape = np.interp(tt_, [0, CHAOS_END - 0.5, CHAOS_END, GROOVE - 1.2, GROOVE - 0.1, GROOVE, DUR + 1],
                       [1.7, 1.7, 1.0, 0.5, 0.9, 1.0, 1.0])
music *= shape[:, None]

# a whisper of vinyl texture under everything (lo-fi warmth)
crackle = np.zeros(N)
idx = rng.choice(N, size=int(DUR * 25), replace=False)
crackle[idx] = rng.uniform(-1, 1, len(idx))
crackle = lp(crackle, 5000) + lp(band_noise(N, 200, 3000), 2000) * 0.02
music[:, 0] += crackle * 0.012; music[:, 1] += np.roll(crackle, 300) * 0.012
