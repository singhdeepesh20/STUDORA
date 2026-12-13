# Indian-style original score for the hand-drawn reel (exec'd by sound.py in MODE == 'desi').
# Same story beats as the original score; every instrument is synthesised here:
#   sitar  — Karplus-Strong plucked string with a buzzing "jawari" bridge
#   tabla  — dayan "na/tin" (bright ring) and bayan "ge" (bass with the characteristic pitch glide)
#   dhol, taali (claps), tanpura drone, harmonium (reed) chords
# Uses helpers defined in sound.py: add, music, midi, bell, band_noise, env, rng, SR, N, BEAT, BAR,
# CHAOS_END, GROOVE, RESOLVE, DUR.

def lp(x, fc):
    # FFT low-pass with a gentle roll-off (keeps the buzz, removes the fizz above it)
    size = 1 << int(np.ceil(np.log2(len(x) + 1)))
    X = np.fft.rfft(x, size)
    fq = np.fft.rfftfreq(size, 1 / SR)
    X *= 1 / (1 + (fq / fc) ** 4)
    return np.fft.irfft(X, size)[: len(x)]

def sitar(f, length=0.9, decay=0.994, buzz=1.9, bright=0.6):
    n = int(length * SR)
    p = max(2, int(round(SR / f)))
    prev = rng.uniform(-1, 1, p) * np.hanning(p) ** 0.3
    out = np.empty(n)
    i = 0
    while i < n:
        m = min(p, n - i)
        out[i:i + m] = prev[:m]
        prev = decay * (bright * prev + (1 - bright) * np.roll(prev, 1))
        i += p
    out = np.tanh(out * buzz) / np.tanh(buzz)                       # jawari buzz
    t = np.arange(n) / SR
    shimmer = 0.15 * np.sin(2 * np.pi * f * 4.02 * t) * np.exp(-t / 0.25)  # bright sympathetic ring
    return lp((out + shimmer) * np.minimum(1, t / 0.002) * np.exp(-t / (length * 0.6)), min(4200, f * 9))

def tabla(bol):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    na = (np.sin(2 * np.pi * 540 * t) + 0.5 * np.sin(2 * np.pi * 540 * 2.72 * t) * np.exp(-t / 0.05)) * np.exp(-t / 0.13)
    tin = np.sin(2 * np.pi * 610 * t) * np.exp(-t / 0.07) * 0.6
    glide = 82 + 30 * (1 - np.exp(-t / 0.12))                      # bayan pitch rises as the palm slides
    ge = np.sin(2 * np.pi * np.cumsum(glide) / SR) * np.exp(-t / 0.28)
    hit = band_noise(n, 1500, 7000) * np.exp(-t / 0.006) * 0.4
    return {"na": na + hit, "tin": tin + hit * 0.5, "ge": ge * 1.2, "dha": na * 0.8 + ge + hit, "dhin": tin + ge, "ka": hit * 1.5}[bol]

def dhol(kind):
    n = int(0.4 * SR)
    t = np.arange(n) / SR
    if kind == "boom":
        f = 58 + 40 * np.exp(-t / 0.04)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22) + band_noise(n, 80, 600) * np.exp(-t / 0.02) * 0.3
    return (band_noise(n, 1500, 7000) * np.exp(-t / 0.035) + 0.5 * np.sin(2 * np.pi * 380 * t) * np.exp(-t / 0.05)) * 0.8   # tilli crack

def taali():
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    return sum(band_noise(n, 900, 6000) * np.exp(-np.maximum(0, t - d) / 0.03) * (t >= d) for d in (0, 0.009, 0.018))

def harmonium(notes, length):
    n = int(length * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for m in notes:
        f = midi(m) * (1 + 0.003 * np.sin(2 * np.pi * 5.2 * t))     # bellows wobble
        ph = 2 * np.pi * np.cumsum(f) / SR
        s += np.sin(ph) + 0.55 * np.sin(3 * ph) + 0.3 * np.sin(5 * ph) + 0.15 * np.sin(2 * ph)
    return s / len(notes) * env(n, 0.06, 0.12)

def tanpura(start, end, gain):
    # Pa–Sa–Sa–Sa cycle (A2, D3, D3, D2), each string re-plucked about once a second
    strings, k, t0 = [45, 50, 50, 38], 0, start
    while t0 < end:
        f = midi(strings[k % 4])
        n = int(2.6 * SR)
        tt = np.arange(n) / SR
        h = sum((0.7 ** j) * np.sin(2 * np.pi * f * j * tt) * (1 + 0.5 * np.sin(2 * np.pi * (0.7 + j * 0.13) * tt)) for j in range(1, 9))
        add(music, t0, h * np.exp(-tt / 1.6) * np.minimum(1, tt / 0.01) * np.clip((end + 1.5 - t0 - tt) / 1.5, 0, 1), pan=(-0.3, 0.1, 0.25, -0.1)[k % 4], gain=gain)
        k += 1
        t0 += BEAT * 2.2

# ---------------- chaos (0–8 s): tabla theka + tense Bhairavi sitar runs (D Eb F G A Bb C)
BHAIRAVI = [62, 63, 65, 67, 69, 70, 72, 74]
THEKA = ["dha", "dhin", "dhin", "dha", "dha", "dhin", "dhin", "dha"]
for b in range(int(CHAOS_END / BAR)):
    for k, bol in enumerate(THEKA):
        add(music, b * BAR + k * BEAT / 2, tabla(bol), pan=0.15 if bol in ("na", "tin", "dhin") else -0.1, gain=0.16)
        if b == 3:                                               # building fills before the pause
            add(music, b * BAR + k * BEAT / 2 + BEAT / 4, tabla("ka" if k % 2 else "na"), pan=0.2, gain=0.09)
    run = [7, 6, 5, 4, 3, 2, 1, 0] if b % 2 == 0 else [0, 1, 3, 2, 4, 3, 5, 4]
    for k, idx in enumerate(run):
        add(music, b * BAR + BAR / 2 + k * BEAT / 4, sitar(midi(BHAIRAVI[idx]), 0.5, 0.992), pan=-0.25, gain=0.07 + 0.015 * b)
    add(music, b * BAR, sitar(midi(50), 1.8, 0.997, 1.5), pan=-0.2, gain=0.06)   # low Sa anchor

# ---------------- turning point: tanpura drone breathes, single sitar Sa, rising swell
tanpura(CHAOS_END + 0.15, GROOVE + 0.4, 0.05)
add(music, t_ding + 0.25, sitar(midi(74), 2.2, 0.998, 1.4), gain=0.06)
riser_n = int(1.6 * SR)
add(music, GROOVE - 1.6, band_noise(riser_n, 800, 9000) * np.linspace(0, 1, riser_n) ** 3, gain=0.05)

# ---------------- the groove: dhol chaal, taali, harmonium chords, sitar hook (D major / Bilawal)
CHORDS = [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]]
ROOTS = [38, 35, 31, 33]
HOOK = [(0, 81), (0.5, 81), (1.0, 83), (1.5, 81), (2.0, 78), (2.75, 76), (3.0, 74), (3.5, 76),
        (4.0, 78), (4.5, 78), (5.0, 81), (5.5, 78), (6.0, 76), (6.5, 74), (7.0, 76), (7.5, 74)]   # (beat, note) over a 2-bar phrase
bars = int(np.ceil((RESOLVE - GROOVE) / BAR))
for b in range(bars):
    tb = GROOVE + b * BAR
    end_bar = min(BAR, RESOLVE - tb)
    if end_bar <= 0.05:
        break
    add(music, tb, harmonium([c + 12 for c in CHORDS[b % 4]], end_bar), pan=0.0, gain=0.07)
    n = int(end_bar * SR)
    t = np.arange(n) / SR
    f = midi(ROOTS[b % 4])
    add(music, tb, (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(4 * np.pi * f * t)) * env(n, 0.02, 0.1) * (0.75 + 0.25 * np.exp(-t / 0.3)), gain=0.11)
    # bhangra chaal: boom on 1, the "and" of 2, and 3; tilli on the off-beats
    for pos, kind in ((0, "boom"), (1.5, "boom"), (2, "boom"), (0.5, "tilli"), (1, "tilli"), (2.5, "tilli"), (3, "tilli"), (3.5, "tilli")):
        if pos * BEAT < end_bar - 0.03:
            add(music, tb + pos * BEAT, dhol(kind), pan=0.1 if kind == "tilli" else -0.05, gain=0.16 if kind == "boom" else 0.06)
    for beat in (1, 3):
        if beat * BEAT < end_bar:
            add(music, tb + beat * BEAT, taali(), pan=0.25, gain=0.07)
    if b >= 1:                                                   # the hook enters on the second bar
        for pos, m in HOOK:
            off = (b % 2) * 4
            if off <= pos < off + 4:
                tn = tb + (pos - off) * BEAT
                if tn < RESOLVE - 0.1:
                    add(music, tn, sitar(midi(m), 0.7, 0.993), pan=-0.2, gain=0.09)

# ---------------- resolve: sitar strum, tanpura, bell
for i, m in enumerate((50, 57, 62, 66, 69, 74)):
    add(music, RESOLVE + i * 0.035, sitar(midi(m), 3.2, 0.998, 1.6), pan=-0.3 + i * 0.12, gain=0.07)
tanpura(RESOLVE, DUR - 0.5, 0.035)
add(music, RESOLVE + 0.3, bell(midi(86), 2.0, 0.8), gain=0.04)
