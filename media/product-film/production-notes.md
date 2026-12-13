# Production notes — STUDORA product film

## Deliverables (this folder)

| File | Spec |
|---|---|
| `studora-product-film.mp4` | 1920×1080, 30 fps, H.264 High profile, ~10.8 Mb/s measured; AAC-LC 48 kHz stereo 256 kb/s; 87.6 s; fast-start (streams before fully downloaded) |
| `studora-product-reel.mp4` | 1080×1920, 30 fps, H.264 High profile, ~8.2 Mb/s measured; AAC-LC 48 kHz stereo 256 kb/s; 46.8 s |
| `studora-thumbnail.png` | 1920×1080 PNG, the “Meet STUDORA.” frame of the film |
| `storyboard.md` | Scene-by-scene breakdown with timings, type and sound |
| `production-notes.md` | This file |
| `source/` | Everything needed to rebuild the videos (see below) |

## Pipeline

No paid software, no downloads, and no internet assets. Everything was built from what is already on this Mac.

1. **Capture — `source/capture.mjs`.** Drives the real STUDORA app (local dev server) in a headless Chromium browser over the DevTools protocol.
   - Uses the app’s built-in demo workspace, so no personal data appears anywhere.
   - Desktop: 1600×1000 viewport at 2× pixel density (3200×2000 captures).
   - Mobile: 390×844 at 3×.
   - Interactions are real input events: clicks, character-by-character typing, the Focus timer running in real time (captured every 0.5 s), the habit check-in, and theme changes.
   - Element positions are recorded so the on-screen cursor lands exactly on the real controls.
2. **Compositing — `source/film.html` + `source/film.js`.** A small deterministic scene engine in HTML/CSS/Canvas. Every frame is a pure function of time `t` (`renderAt(t)`).
   - Handles: window/phone framing, camera moves, content transitions, cursor, captions (Inter variable font, bundled locally), the opening chips and the end card.
   - The 16:9 and 9:16 versions are the same engine with different timelines and devices.
3. **Rendering — `source/render.mjs`.** Steps time at exactly 1/30 s, renders, and saves each frame as JPEG (quality 92). It also exports the cue sheet: every click, keystroke, timer second, transition and chime.
4. **Score and sound design — `source/music.py`.** An original track synthesised in Python/numpy.
   - Music: 100 BPM in D major (Dmaj9 – Bm9 – Gmaj9 – A add9), soft pad, plucked arpeggio, sub bass and a gentle pulse that come in as the story builds, and a synthetic reverb.
   - UI sounds are generated and timed from the cue sheet.
   - Loudness arc: opening ≈ −24 dB → body ≈ −17 dB → end card ≈ −25 dB RMS; true peak ceiling −1 dBFS.
   - Because the music is generated from scratch, there are **no licensing restrictions**.
5. **Encoding — `source/encode.swift`.** macOS AVFoundation (`AVAssetWriter`) writes H.264 video with Rec. 709 colour tags, and converts the WAV to AAC. ffmpeg is not installed on this Mac, so the system encoder was used instead.
6. **QC — `source/probe.swift`.** Reads each finished MP4 back to confirm codec, size, frame rate, duration and audio, and extracts frames from the *encoded* file for visual checks.

### Rebuild

```bash
# 1. app running:  npm run dev  (port 5174); headless Chrome/Brave with --remote-debugging-port=9333
node source/capture.mjs <work>/cap desktop
node source/capture.mjs <work>/cap mobile
node source/render.mjs film <work>/cap <work>/frames-film
python3 source/music.py <work>/frames-film/cues.json <work>/film.wav
swiftc -O source/encode.swift -o <work>/encode     # see note below
<work>/encode <work>/frames-film <work>/film.wav studora-product-film.mp4 1920 1080 30 16000000
# same for the reel with "reel", 1080 1920 and 14000000
```

**Swift on this Mac.** The installed Command Line Tools contain a known packaging bug: two module maps both define `SwiftBridging`, which breaks `swiftc`. The workaround hides the duplicate for that one compile without touching system files: add `-Xcc -ivfsoverlay -Xcc overlay.yaml -vfsoverlay overlay.yaml`, where the overlay maps `/Library/Developer/CommandLineTools/usr/include/swift/module.modulemap` to an empty file.

## Honesty notes

- All numbers on screen come from the in-app **demo dataset** (sample student “Alex”). They show how the product works, not real usage statistics.
- No testimonials, user counts or invented claims. The closing line “Free · Private by design · Works offline” describes real properties of the app: no account, data stays on the device, installable PWA.
- STUDORA has no Circle or social features, so the film doesn’t show any.
- No public URL exists in the project, so none is shown (see storyboard.md).

## Known limitations

- Fonts use Inter (the product’s font) rather than Geist, which isn’t bundled with the app.
- The music and sound effects were checked by measurement (loudness per section, peak level, spectrogram and cue alignment), not by ear. Give the mix one listen on speakers and headphones before publishing.
- The 9:16 reel keeps captions in the top safe area and avoids the bottom 150 px, but check it against Instagram, Shorts and LinkedIn overlays before posting.

## QC results (final files)

- Read back via AVFoundation. Film: avc1, 1920×1080, 30 fps, 2,628 frames, 87.60 s. Reel: avc1, 1080×1920, 30 fps, 1,404 frames, 46.80 s. Both have AAC stereo 48 kHz audio exactly as long as the video.
- Every rendered frame was scanned: no black frames. The largest frame-to-frame change is in the theme montage (smoothed after the first render, where a light→dark spread changed most of the frame within two or three frames).
- Frames were pulled from the *encoded* files at every scene and checked for framing, legibility and caption spelling, in both formats.
- File sizes: film ≈ 121 MB, reel ≈ 49 MB. If you keep these in git, consider Git LFS or adding `media/**/*.mp4` to `.gitignore`.
