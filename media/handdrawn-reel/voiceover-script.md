# STUDORA reel — story voiceover script

Each line is timed to a gap the animation leaves for it. The **in** time is when to start speaking; finish before the **by** time.

| # | In | By | On screen | Hinglish (say naturally) | English |
|---|---|---|---|---|---|
| 1 | 0:00.3 | 0:02.9 | The student is being drawn | **Ek student ki zindagi…** | A student's life… |
| 2 | 0:03.3 | 0:07.9 | The chaos | **Assignments, deadlines, exams… sau plans, par consistency zero.** | Deadlines, exams… a hundred plans, zero consistency. |
| — | 0:08.0 | 0:09.4 | *Silence: let the pause and the lightbulb land* | — | — |
| 3 | 0:09.5 | 0:12.2 | The question is written | **Phir socha… agar sab kuch ek hi jagah ho toh?** | Then I thought… what if everything was in one place? |
| 4 | 0:12.6 | 0:14.6 | The logo is drawn | **Miliye, STUDORA se.** | Meet STUDORA. |
| 5 | 0:15.0 | 0:17.6 | Tasks, then Calendar | **Din plan karo, calendar dekho,** | Plan your day, check your calendar, |
| 6 | 0:17.8 | 0:19.5 | Focus timer | **focus timer lagao,** | start a focus timer, |
| 7 | 0:19.8 | 0:22.6 | Analytics and heatmap | **aur apni progress khud dekho.** | and see your progress for yourself. |
| — | 0:22.6 | 0:24.6 | *Paper turns* | — | — |
| 8 | 0:24.7 | 0:27.6 | The calm student | **Ab… kam chaos, zyada progress.** | Now… less chaos, more progress. |
| 9 | 0:30.4 | 0:33.4 | Brand reveal | **STUDORA — Your Life, In Sync.** | STUDORA. Your Life, In Sync. |

**Delivery tips**
- Speak warmly and a little slower than you would talk, as if telling a friend.
- Pause on the “…”.
- Smile on line 8.
- Say line 9 slowly and proudly; it's the sign-off.

## Recording your own voice (recommended for the public post)

The narrated files in this folder use Apple’s built-in **Lekha** (Hindi) and **Rishi** (Indian English) voices. They are scratch tracks for timing and tone: Apple’s system voices are meant for personal use, and a real voice performs better on Indian Reels anyway. A founder telling their own story is the most trusted format.

### Option A — inside Instagram (easiest)

1. Upload `studora-handdrawn-reel-original-audio.mp4`, which has the music and drawing sounds but no narration.
2. In the editor, tap **Voiceover (🎙)**. Move the playhead to each line’s **In** time and hold to record that line.
3. Under **Volume**, set the voiceover to about 100 % and **Original audio** to about 35–45 % so the music sits under your voice.

### Option B — record it once; I’ll make it studio-clean and sync it (recommended)

**Recording on your phone** (5 minutes):
1. Find the quietest room you have. Rooms with a bed, curtains or clothes sound best; avoid kitchens and bathrooms. Turn off the fan and AC for the take.
2. Open **Voice Memos** (iPhone) or **Recorder** (Android). Hold the phone about 20–30 cm from your mouth, slightly below it so you’re not breathing straight into it.
3. Read the 9 lines **in order**, with a **2-second pause** between lines. Don’t worry about exact timing; the pipeline places each line in its slot. Mistakes are fine: just pause and read the line again.
4. Keep the whole take to about 40–60 seconds. Smile on line 8, and say line 9 slowly.
5. AirDrop or save the file (`.m4a`, `.mp3` or `.wav`) into `media/handdrawn-reel/` and tell me “voice added”.

**What happens next** (`source/human_vo.py`, tested on a noisy stand-in phone take):
- your 9 lines are found automatically (coughs and blips in the pauses are ignored);
- room noise is learned from your own pauses and removed;
- the rumble is cut, warmth and clarity are added, harsh “s” sounds are softened, and volume is evened out;
- each line is placed in its slot **without speeding it up or slowing it down**, so your voice stays 100 % natural;
- the music is lowered under your voice.

If a line is too long for its gap, you’ll be told which one, so you only re-record that line.

**No one to record?** A friend with a clear voice works great. You can also hire an Indian voice artist from a freelance marketplace or Instagram, and send them this script with the timings above.
