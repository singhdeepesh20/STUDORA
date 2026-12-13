# Production notes — STUDORA hand-drawn reel

## Deliverables

| File | Notes |
|---|---|
| `studora-handdrawn-reel.mp4` | 1080×1920, 30 fps, H.264 High profile, AAC-LC 48 kHz stereo 256 kb/s, 34.8 s, fast-start |
| `studora-reel-thumbnail.png` | 1080×1920 cover frame from the payoff scene (calm student, checkmarks, “Less chaos. More progress.”) |
| `studora-storyboard.md` | Scene-by-scene breakdown with timings, text and sound |
| `studora-animation-assets/` | The original illustrations as standalone SVG files (stressed and calm student, every prop, the drawn logo, the drawing hand) plus `cues.json`, the cue sheet |
| `source/` | Everything needed to re-render |

## How it was made

No paid tools, no downloads and no stock assets. Everything was drawn in code for this campaign.

1. **Illustration and animation — `source/reel.js` + `reel.html`.** A small stroke-animation engine written for this reel.
   - **Hand-drawn paths.** Lines, circles, arcs and boxes are generated as Catmull-Rom curves with seeded jitter, so lines are imperfect but repeat identically on every render. Each one is a single continuous stroke with a slight overshoot, the way a pen closes a shape.
   - **Drawing.** Each path is revealed along its own length (`stroke-dashoffset`) in the order an artist would draw it. A scene-level tempo controls speed: the hook is drawn about 3× faster.
   - **The hand.** A drawn hand with a forest-green STUDORA marker. Its pen tip follows the exact point at the end of the current stroke (`getPointAtLength`). It lifts and travels between strokes, and leaves the paper when idle.
   - **Lettering.** Noteworthy Bold (a handwriting typeface built into macOS) is revealed left to right while the hand follows the baseline with a small up-and-down motion. The wordmark uses Inter, STUDORA’s own font.
   - **Texture.** Warm paper colour, fractal-noise fibre texture and a soft vignette. Ink lines “boil” through a displacement filter whose seed steps 8 times per second.
   - **Sketch to product.** Real STUDORA screens are revealed behind a jagged “colouring-in” edge that follows the hand’s zigzag. Each sketch fades as its screen appears, and each screen clears before the next sketch.
   - **Timing.** The five product beats are chained automatically: a sketch starts only after the previous real screen has been fully revealed and held. Captions and later scenes are timed from the content, not by hand.
2. **Product screens.** Real captures of the running app (mobile layout, 390×844 at 3×), taken with `../product-film/source/capture.mjs` from the built-in demo workspace. No personal data appears.
3. **Rendering — `source/render.mjs`.** Drives headless Chromium over the DevTools protocol at exactly 1/30 s per frame and exports the cue sheet. Each run loads the page from a unique URL, because Chromium otherwise reuses a cached copy of local files.
4. **Score and sound design — `source/sound.py`.** Original music and effects synthesised in Python/numpy, so there are no licensing restrictions.
   - **Music.** A tense D-minor pizzicato for the chaos, a hush and rising swell at the turning point, a bright D-major groove (plucks, glockenspiel line, bass, soft kick and clap) from the logo onward, then a resolving chord at the brand reveal.
   - **Drawing sounds.** Generated per stroke from the cue sheet, so each felt-tip scratch is exactly as long as the line on screen and louder for faster strokes. Lettering gets a finer pencil grain with a letter-by-letter rhythm. There are also an accelerating clock, an eraser rub, a paper shuffle, the lightbulb bell, reveal shimmers, checkmark pops, paper slides and the final pen swish.
   - **Loudness by section:** chaos −13.8, turning point −18.8, groove −12.6 and end −18.4 dB RMS; ceiling −1 dBFS.
5. **Encoding and QC.** `../product-film/source/encode.swift` uses macOS AVFoundation for H.264 and AAC (ffmpeg isn’t installed). `../product-film/source/probe.swift` reads the finished file back to check it.

### Rebuild

```bash
# STUDORA dev server on :5174 and headless Chrome/Brave with --remote-debugging-port=9333
node ../product-film/source/capture.mjs <work>/cap mobile           # real screens
node source/render.mjs reel <work>/cap <work>/frames               # 1,044 frames + cues.json
python3 source/sound.py <work>/frames/cues.json <work>/reel.wav
<encode> <work>/frames <work>/reel.wav studora-handdrawn-reel.mp4 1080 1920 30 14000000
```

## Notes and limits

- **Handwriting font.** Noteworthy is an Apple system font used here only to render pixels into the video; no font file is shipped. Check Apple’s font licence if this becomes a paid ad campaign, or swap in a licensed handwriting font (one line in `reel.html`).
- **Audio.** The audio was checked by measurement and by plotting it against the drawing cues, not by ear. Give it one listen on phone speakers before posting.
- **No URL.** The project has no public URL, so the end card doesn’t show one.

## Audio versions

| File | Audio | Use it when |
|---|---|---|
| `studora-handdrawn-reel.mp4` | Original score (pizzicato → piano/glockenspiel groove) + drawing sounds | You want a clean, brand-neutral version |
| `studora-handdrawn-reel-desi.mp4` | **Original Indian-style score** + drawing sounds: tabla and tense Bhairavi sitar runs for the chaos, a tanpura drone at the lightbulb, a dhol-and-taali bhangra groove with harmonium and a sitar hook from the logo onward, and a sitar strum to finish | Posting for an Indian audience with fully licence-free audio |
| `studora-handdrawn-reel-sfx-only.mp4` | Drawing sounds only (marker, pencil, pops, ding, swish), mixed quieter (about −21 dB) | You want to add a **trending song from Instagram’s own music library** on top |

**Trending Indian songs.** Commercial songs (Bollywood, Punjabi and so on) are copyrighted, so they are not baked into these files: reels with unlicensed copies get muted or blocked, and a trend only links your reel to the audio when the track is picked inside Instagram. Use the SFX-only file:

1. Instagram → **+ → Reel** → upload `studora-handdrawn-reel-sfx-only.mp4`.
2. Tap **Audio** (♫) and choose a trending track. Trending tracks show an ↗ arrow; a 30–35 s clip fits the reel.
3. Open **Audio → Volume**. Set **Original audio** to about 70–80 % (keeps the marker and pop sounds) and the **music** to about 40–60 %.
4. Choose where the song starts so its drop lands on the logo at **12 s**, when the chaos turns into STUDORA.

The Indian score is synthesised in `source/desi.py`: a Karplus-Strong sitar with a band-limited buzzing bridge, tabla with the bayan pitch glide, dhol, taali, a cycling tanpura and a harmonium. Measured mix: chaos −12.3, turn −18.3, groove −13.4, end −21.4 dB RMS; no clipping; brightness similar to the original score. It was checked by measurement, not by ear, so give it one listen before posting.

## Signature track — “STUDORA – Your Life, In Sync (Original Audio)”

An original composition made for STUDORA. It was composed and synthesised from scratch in `source/anthem.py`: no samples, no loops, no existing songs. STUDORA can use it anywhere, in any reel or ad, with no licensing questions.

| File | What it is |
|---|---|
| `studora-handdrawn-reel-original-audio.mp4` | The reel with the signature track **plus** the synced drawing sounds |
| `original-audio/STUDORA - Your Life, In Sync (Original Audio).wav` | The song alone: lossless, 48 kHz stereo, 34.8 s |
| `original-audio/STUDORA - Your Life, In Sync (Original Audio).m4a` | The song alone: AAC 256 kb/s, for phones, editors and future reels |

**The idea.** A five-note sonic logo on the rhythm of *“Your-Life-In-Sync”*: **A · F# · A · B · D**.
- **Opening.** The hook is the very first sound you hear. It is sung by a synthesised wordless “aah” vocal chop and answered by a bansuri flute.
- **Chaos.** The hook breaks into stuttering vocal chops over a growing beat.
- **The break.** A tape-stop, then near-silence.
- **The lightbulb.** The bansuri plays the melody alone.
- **The drop at 12 s, when STUDORA appears.** A lo-fi desi-pop groove (dholak, kick, snare and snaps, shaker, warm electric keys, sub bass) with the hook as the chorus every two bars.
- **The end.** The hook returns slower as a sonic logo with a bell, over a final D-major chord.

**Key and tempo.** D major, 120 BPM. Chords: Dmaj7 – Bm7 – Gmaj7 – A7.

**Measured mix (reel version).**
- Hook 0–1.5 s: −15.0 dB
- Chaos: −14.7 dB
- Hush: −20.5 dB
- Bansuri: −17.7 dB
- Drop: −12.2 dB (the loudest moment)
- End: −16.5 dB

No clipping; ceiling −1 dBFS. Pitch detection on the rendered audio confirms the hook notes (A, F#, A, B, D).

**Not verified by ear.** These checks are measurements; nobody has listened to it yet. Give it one listen before posting.

**How to make it your Instagram “Original audio”.** Upload `studora-handdrawn-reel-original-audio.mp4` without adding music from Instagram’s library. Instagram then lists the sound as *Original audio* under your account. Rename it to **“Your Life, In Sync – STUDORA”** (Reels → the audio name → Rename) so anyone who reuses it credits STUDORA. You can also reuse the `.m4a` under future reels, so the hook becomes STUDORA’s recognisable sound.

## Story voiceover versions (Indian storytelling)

| File | Narration |
|---|---|
| `studora-handdrawn-reel-story-hinglish.mp4` | Hinglish story narration (built-in macOS **Lekha** voice, Hindi) over the signature track |
| `studora-handdrawn-reel-story-english.mp4` | Indian-English narration (built-in macOS **Rishi** voice) over the signature track |
| `voiceover-script.md` | The timed script, with Hinglish and English versions, for recording your own voice |

**How it was made** (`source/voiceover.py`):
- Each line is generated with `say`, trimmed, placed in the gap the animation leaves for it, and sped up (never cut) until it fits with at least 0.12 s to spare. Hindi lines play at 175–215 words per minute.
- English loanwords are written in Devanagari (असाइनमेंट्स, केऑस …) so the Hindi voice pronounces them as natural Hinglish.
- The voice gets a gentle low cut and a presence lift.
- The music is side-chain ducked about 9 dB under the voice, so speech sits about 8.5 dB above the music (voice −18 dB, music under it −26.8 dB). Drawing sounds stay audible.

**Licence and quality.** Apple’s built-in voices are intended for personal use, and these versions were checked by measurement, not by ear. Treat them as scratch tracks to approve the script and timing. For the public post, record the script in a real voice (see `voiceover-script.md`), ideally the founder’s.

## Human voiceover pipeline (`source/human_vo.py`)

For a real voice (recommended over the synthetic scratch tracks):

```bash
python3 source/human_vo.py "<your recording>.m4a" <work>/anthem-music.wav <work>/sfx.wav <work>/my-voice.wav <work>
<encode> <work>/frames <work>/my-voice.wav studora-handdrawn-reel-my-voice.mp4 1080 1920 30 14000000
```

Steps:
1. Convert the phone audio (afconvert).
2. Find the 9 lines by silence detection against an adaptive noise floor. False starts and coughs are merged or ignored.
3. Remove noise by spectral subtraction, learned from the speaker’s own pauses and floored to avoid artefacts.
4. EQ: rumble cut, warmth, phone-mic “box” cut, presence lift.
5. De-ess, compress 3:1 and match levels.
6. Place each line in its slot with **no time-stretching**.
7. Duck the music about 9 dB under the voice.

Tested on a simulated noisy phone take (hiss, 50 Hz hum, a cough, uneven pauses, AAC `.m4a`): all 9 lines were found and every line fitted its slot.
