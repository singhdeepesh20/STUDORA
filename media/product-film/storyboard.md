# STUDORA — “Your Life, In Sync.” Storyboard

Product film, 16:9, 1920×1080, 30 fps, **87.6 s**. Vertical reel, 9:16, 1080×1920, 30 fps, **46.8 s**.
Music at 100 BPM, so one bar is 2.4 s. Every scene starts on a bar line, so cuts land on the downbeat.

Every UI frame is a real screenshot of the running STUDORA app, using its built-in demo workspace (sample student “Alex”). Every interaction really happened in the app during capture:
- typing into quick add, and the live parsing chips that appeared;
- the “Task added” toast;
- choosing a task in the Focus Room, and the timer ticking down in real time;
- the habit check-in;
- each theme being applied.

Nothing was mocked or redesigned. STUDORA has no Circle or social features, so none appear.

---

## Film (16:9)

| # | Time | Bars | Picture | Type on screen | Sound |
|---|---|---|---|---|---|
| 1 | 0.0–7.2 | 3 | Warm off-white field. Ten soft “life” chips (Assignments, Exams, Deadlines, Habits, Study plan, Goals, Classes, Budget, Notes, Focus) drift loosely, then on the second line glide into one tidy row and fade. | “Your life is full of things to do.” → “Bring everything into sync.” | Pad alone, sparse high shimmer |
| 2 | 7.2–16.8 | 4 | A desktop window rises into frame showing the **Overview** dashboard. Slow push toward the productivity score and Today’s focus. The cursor enters and travels to **Tasks** in the sidebar (click on 16.25). | “Meet STUDORA.” / *One calm, free workspace for your studies, tasks and life.* | Window rise; arpeggio enters on the bar |
| 3 | 16.8–28.8 | 5 | **Tasks** page. Click **New task**, then the quick-add dialog. Push in to 1.3× while “Revise DBMS normalization tomorrow at 5 PM !high 90 min” is typed. The real parsing chips (*Tomorrow, 5 PM · 1h 30m · High*) appear as you type. Click **Add task**: the toast confirms and the list updates. Push-transition to the **Calendar** week view (slow drift right), then to the **Plan** timeline. | “Plan with clarity.” → “Stay on top of everything.” | Soft key ticks, click, success chime, whooshes; bass enters |
| 4 | 28.8–40.8 | 5 | **Focus Room**. The cursor picks *Complete calculus problem set 4* and clicks **Start**. Push to 1.5× on the timer as it counts 25:00 → 24:52 (real capture, one frame every 0.5 s), then pull back. | “Turn intention into action.” | Click ×2, a quiet tick each second, soft pulse enters |
| 5 | 40.8–52.8 | 5 | **Analytics**: a slow vertical pan across the task, study-hour, productivity, focus-session and subject charts. Crossfade to **Focus Insights**, push toward the 365-day focus heatmap. | “See your progress.” → “Build consistency.” | Whoosh |
| 6 | 52.8–64.8 | 5 | **Habits**: the cursor checks off *Read 20 pages* for today (push 1.2×). Push to **Vision** (ambitions, next steps), then crossfade to the *Career & Future* vision board with a gentle pan. | “Habits, goals and the bigger picture.” | Click, chime, whooshes |
| 7 | 64.8–76.8 | 5 | Theme montage on the same dashboard. Each new theme spreads in a circle from the theme-toggle corner: Forest → Midnight → Coquette → Aurora → Cloud Nine → Champagne → Bloom → Emerald Night → Forest. A slow continuous push; the window then settles and lifts away. | “Make it yours.” / *18 themes, light and dark.* | Soft swish per theme; band drops out as the window leaves |
| 8 | 76.8–87.6 | 4.5 | End card. The logo mark scales in and its two arcs draw themselves; the mint dots land. The **STUDORA** wordmark tightens its letter-spacing. | “Your Life, In Sync.” → “Make every day count.” / *Free · Private by design · Works offline* | Final D-major chord, logo bell, fade |

**Website URL:** no public deployment URL exists in the project, so none is shown. The closing line uses true product facts instead. To add one later, change the `fn` line in `source/film.js` and re-render.

## Reel (9:16)

Same story, tightened for vertical social video. The UI is the real **mobile** layout, shown in a phone frame. Captions sit in the top safe area (above y = 330 px), and the UI stays clear of the bottom 150 px where platform controls appear.

| # | Time | Picture | Type |
|---|---|---|---|
| 1 | 0.0–4.8 | Chips drift, then line up | “Your life is full of things to do.” → “Bring everything into sync.” |
| 2 | 4.8–8.6 | Phone rises; mobile Overview | “Meet STUDORA.” / *Your studies, tasks and life, in one calm workspace.* |
| 3 | 8.6–14.4 | Tap **+**; the quick-add bottom sheet parses as you type; tap **Add task**, toast | “Plan with clarity.” |
| 4 | 14.4–21.1 | Tap the calculus task, tap **Start**, push in on the ticking timer | “Turn intention into action.” |
| 5 | 21.1–25.9 | Analytics pan | “See your progress.” |
| 6 | 25.9–33.6 | Habit check-in → vision board pan | “Build consistency.” → “Your bigger picture.” |
| 7 | 33.6–38.4 | Forest → Midnight → Coquette → Champagne | “Make it yours.” / *18 themes, light and dark.* |
| 8 | 38.6–46.8 | End card | “Your Life, In Sync.” → “Make every day count.” |

## Editing grammar

- **One camera language.** Push-ins and pull-backs only, eased (cubic in-out). Each push-in pulls the subject towards the centre of the frame, so the frame never jumps sideways.
- **Three transitions, each with a job.**
  - *Push* (new screen slides in from the right) for moving between features.
  - *Short crossfade* for state changes within a feature.
  - *Theme spread* (a circle from the theme toggle) only in the theme montage.
- **Type.** Inter (the product’s own font): headlines semibold at −3.2 % tracking, subtitles medium. Each word rises and sharpens in turn, staggered by 70 ms. A soft background-coloured gradient keeps captions readable when the window pushes up beneath them.
- **Cursor.** Moves only between real targets, along gentle arcs. Each click shows a mint ring and its own sound. On the reel it is a touch indicator instead.
