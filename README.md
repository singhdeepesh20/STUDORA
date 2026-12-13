<div align="center">

<img src="public/favicon.svg" width="84" alt="STUDORA logo" />

# STUDORA

### Your Life, In Sync.

**A free, private, beautifully designed workspace for students.** Tasks, study plans, exams, focus sessions, habits and life goals, all in one calm place.

![React](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38BDF8?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-works_offline-174D35)
![Privacy](https://img.shields.io/badge/data-stays_on_your_device-20C982)
![Cost](https://img.shields.io/badge/price-free_forever-174D35)
![Built with Claude Code](https://img.shields.io/badge/built_with-Claude_Code-D97757)

<img src="docs/media/product-film.gif" width="760" alt="STUDORA product film — quick add with natural-language parsing, and the theme montage" />

<sub>From the 90-second product film. Every frame is the real app.</sub>

[Why STUDORA](#-why-studora) · [Feature tour](#-feature-tour) · [Themes](#-make-it-yours) · [Privacy](#-private-by-design) · [Architecture](#-how-its-built) · [Run it](#-run-it-locally) · [Built with Claude Code](#-how-i-built-this-with-claude-code) · [Founder](#-founder)

</div>

---

## 💡 Why STUDORA

A typical student week means assignments in one app, a timetable in another, notes somewhere else, and goals… nowhere at all. The good productivity tools are built for companies and priced for them too.

**STUDORA brings a student's whole life into one workspace**, and is designed around how students actually work:

| The problem | How STUDORA helps |
|---|---|
| Plans scattered across five apps | **One workspace** for tasks, calendar, study planner, exams, notes, habits, finance and goals |
| Planning feels like a chore | **Natural-language quick add**: type *“DBMS assignment tomorrow at 5 PM !high 90 min”* and the date, time, priority and estimate fill themselves in |
| Studying without focus | **Focus Room**: a Pomodoro timer linked to your tasks that counts only real focused time (paused time never counts) |
| No idea if you're improving | **Honest analytics** and a **365-day focus heatmap**, calculated only from what you actually logged. Nothing is estimated or invented |
| Big dreams with no path | **STUDORA Vision**: vision boards and life goals broken into milestones, linked to the tasks and habits you already have |
| Subscriptions and sign-ups | **Free, no account, works offline.** Install it like an app; your data never leaves your device |

---

## 🧭 Feature tour

> Click any feature to open it.

<details open>
<summary><b>🏠 Overview: your day at a glance</b></summary>
<br/>

A transparent productivity score, today's tasks, your schedule, upcoming deadlines and exams, a daily “Close your day” review, and an **Up next** card with a one-click *Start focus*.

<img src="docs/screenshots/overview.jpg" alt="STUDORA overview dashboard" />
</details>

<details>
<summary><b>⚡ Quick add that understands you</b></summary>
<br/>

Type naturally. STUDORA parses dates (*tomorrow*, *next Friday*), times (*at 5 PM*), priority (`!high`), estimates (*90 min*, *1.5h*), subjects and `#tags`, **entirely on your device**. Shortcut: press <kbd>N</kbd> anywhere, or <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>K</kbd> to search everything.

<img src="docs/screenshots/quick-add.jpg" alt="Natural-language quick add with parsed chips" />
</details>

<details>
<summary><b>🗓️ Plan, My Day and Calendar</b></summary>
<br/>

A drag-and-drop **day timeline** with a *Suggest plan* helper, a **My Day** focus list, and a **calendar** (day / week / month) that brings classes, study blocks, deadlines and exams together.

<img src="docs/screenshots/planner.jpg" alt="Day planner timeline" />
<img src="docs/screenshots/calendar.jpg" alt="Week calendar" />
</details>

<details>
<summary><b>⏱️ Focus Room: turn intention into action</b></summary>
<br/>

- A Pomodoro timer (focus, short break, long break, custom) **linked to a task**.
- Timestamp-based, so it stays accurate across tab switches, sleep and refreshes.
- Paused, cancelled and break time never count.
- Focus time shows on each task, feeds your daily goal and streak, and can use its **own theme**.

<img src="docs/screenshots/focus-room.jpg" alt="Focus Room timer running" />
</details>

<details>
<summary><b>📊 Analytics and the 365-day focus heatmap</b></summary>
<br/>

Task completion, study hours, a productivity trend, focus sessions, study time by subject, habit consistency and goal progress. Every chart says how it's calculated, and **nothing is estimated**.

<img src="docs/screenshots/analytics.jpg" alt="Analytics charts" />
<img src="docs/screenshots/focus-heatmap.jpg" alt="Focus insights with a year-long consistency heatmap" />
</details>

<details>
<summary><b>🔁 Habits, exams, study planner, notes and finance</b></summary>
<br/>

- **Habits:** weekly check-ins, streaks and a consistency heatmap.
- **Exam Center:** countdowns, syllabus coverage and practice checklists.
- **Study Planner:** subjects, chapter-by-chapter syllabus and a weekly timetable.
- **Notes:** subject notes and a daily journal.
- **Finance:** a simple student budget with savings goals.

<img src="docs/screenshots/habits.jpg" alt="Habits with check-ins and streaks" />
</details>

<details>
<summary><b>🌱 STUDORA Vision: dream it, plan it, become it</b></summary>
<br/>

- **Vision boards** with images, affirmations, quotes, goals and milestones, in collage, masonry or grid layouts.
- **Life goals** with milestones and progress you can trust: from milestones, linked tasks, linked habits, or set by hand.
- **Your Next Step** suggests one real action per goal.
- **Weekly and monthly reflections.**
- Images are stored locally in IndexedDB; export and import keeps everything, images included.

<img src="docs/screenshots/vision.jpg" alt="STUDORA Vision overview" />
<img src="docs/screenshots/vision-board.jpg" alt="A vision board" />
</details>

---

## 🎨 Make it yours

**18 themes**: 10 classic and dark themes plus the **Aesthetic Studio** (Coquette, Cloud Nine, Sugar Pop, Bloom, Champagne, Starlight, Peach Please, Cherry Muse). The aesthetic themes come with optional animated backgrounds.

Every theme is a complete colour system. Each one is generated by [`scripts/generate-themes.py`](scripts/generate-themes.py), which **checks text and button contrast against WCAG AA** before writing the CSS. You can preview before applying, and tune atmosphere intensity, motion, texture, accent strength, density and corner style.

<img src="docs/screenshots/theme-studio.jpg" alt="Theme Studio previewing the Coquette theme" />
<img src="docs/screenshots/themes.jpg" alt="The same dashboard in Forest, Midnight, Coquette and Aurora" />

### 📱 On your phone

Installable as an app (PWA), with a bottom navigation bar, bottom-sheet dialogs and layouts tested from 320 px to 1920 px.

<img src="docs/screenshots/mobile.jpg" alt="STUDORA on mobile" />

---

## 🔒 Private by design

- **No account, no server, no tracking.** Everything is stored in your browser (IndexedDB).
- **Yours to keep.** One-click JSON backup and restore, including Vision images. Imports are validated and show a preview first.
- **Resilient.** Damaged saved data is set aside instead of wiping your workspace; saves retry automatically if storage is full.
- **Works offline** after the first visit.

---

## 🏗️ How it's built

```mermaid
flowchart LR
  UI["React 18 + TypeScript<br/>Tailwind design tokens"] --> Stores["Zustand stores<br/>data · prefs · timer · ui"]
  Stores --> Persist["Debounced persistence<br/>per-collection diffs"]
  Persist --> IDB[("IndexedDB<br/>kv · focus_sessions · vision_assets")]
  Stores --> LS[("localStorage<br/>preferences · timer")]
  Themes["generate-themes.py<br/>WCAG contrast checks"] --> CSS["themes.css<br/>18 token sets"] --> UI
  UI --> PWA["Service worker<br/>offline + installable"]
```

<details>
<summary><b>Project structure</b></summary>

```text
src/
├─ pages/            Overview, Plan, MyDay, Tasks, Calendar, Projects, Study, Exams, Focus,
│                    Notes, Habits, Finance, Analytics, Settings, About, Landing, Onboarding
│  └─ vision/        Vision home, boards, goals, goal detail, milestones, reflections
├─ components/       UI kit, shell (sidebar, topbar, palette, mobile nav), tasks, focus,
│                    vision, landing (3D scenes), Theme Studio, atmosphere
├─ store/            Zustand stores and persistence (data, prefs, timer, ui, vision)
├─ lib/              domain logic: metrics, planner, parser, themes, vision, backup, IndexedDB
└─ styles/           generated theme tokens
scripts/             theme generator with WCAG contrast checks
media/               product film and hand-drawn reel: storyboards, sources, assets
docs/                README screenshots and previews
```
</details>

**Stack:** React 18 · TypeScript · Vite 5 · Tailwind CSS 3 · Zustand · React Router 6 · date-fns · Recharts · vite-plugin-pwa · Netlify.

---

## 🚀 Run it locally

```bash
git clone https://github.com/singhdeepesh20/STUDORA.git
cd STUDORA
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # type-check + production build in dist/
```

**Try it instantly with sample data:** open `http://localhost:5173/?demo`. It's an in-memory demo workspace, and nothing is saved.

Deploys as a static site. `netlify.toml` is included (build `npm run build`, publish `dist`).

---

## 🎬 Launch content

<table>
<tr>
<td width="55%" valign="top">

**Hand-drawn Instagram reel:** an artist draws a stressed student, and STUDORA turns the chaos into clarity. Sketches turn into the **real app screens**.

Every drawing, the drawing hand and the soundtrack are original. STUDORA's signature track, *“Your Life, In Sync”*, was composed for the reel.

- 📄 [Reel storyboard](media/handdrawn-reel/studora-storyboard.md)
- 🎞️ [Product film storyboard](media/product-film/storyboard.md)
- 🛠️ [How the videos were made](media/handdrawn-reel/production-notes.md)

<sub>Full-length videos aren't stored in git: they exceed GitHub's 100 MB file limit.</sub>

</td>
<td width="45%" align="center">
<img src="docs/media/handdrawn-reel.gif" width="270" alt="Hand-drawn STUDORA reel preview" />
</td>
</tr>
</table>

---

## 🤖 How I built this with Claude Code

I built STUDORA with **[Claude Code](https://claude.com/claude-code)**, Anthropic's agentic coding tool, as my engineering partner. I worked as **product owner and designer**: I decided what STUDORA should be, wrote detailed briefs for each feature, and reviewed and steered every iteration. Claude Code did the hands-on engineering inside this repository.

<details open>
<summary><b>What that looked like in practice</b></summary>
<br/>

| I brought | Claude Code did |
|---|---|
| The vision: *a free, private, beautiful student workspace* | Set up the architecture (React + TypeScript + Zustand + IndexedDB, offline PWA) and built it incrementally |
| Feature briefs: Focus Room, the next-gen planner, Theme Studio, STUDORA Vision… | Read the existing code first, extended the data model with migrations instead of rewrites, and implemented each feature end to end |
| Design direction: brand colours, *“calm, premium, not childish”* | Built a theme generator that checks every theme's contrast against WCAG AA, plus the motion system and the atmosphere layer |
| A QA brief: *“test it like a real user and fix what's broken”* | Drove the real app in a headless browser across 21 routes × 9 screen sizes, found and fixed real bugs (see below), and re-tested each fix |
| Launch ideas: a product film and a hand-drawn reel | Captured real app screens, built the animation engine, composed an original soundtrack and encoded the videos, all locally |

</details>

<details>
<summary><b>Real bugs it found and fixed during QA</b></summary>
<br/>

- One damaged saved collection could make the whole workspace look empty. **Fixed:** damaged data is now set aside, and everything else loads.
- “Couldn't save — retrying” never actually retried. **Fixed:** real retries with backoff, and a clear message when storage is full.
- Toast notifications could cover dialog buttons. **Fixed:** toasts move out of the way while a dialog is open.
- “Today” didn't update after midnight if the app stayed open. **Fixed:** views refresh when the day rolls over.
- Plus closing stacked dialogs re-enabling page scroll, timer-state validation, chart key collisions, link sanitising on import, and patched dependency advisories.
</details>

<details>
<summary><b>Why this workflow worked</b></summary>
<br/>

- **Specs over snippets.** I wrote briefs about outcomes (who it's for, what “done” looks like, what *not* to do), and Claude Code handled the how.
- **Verify, don't assume.** Features were checked in a real browser (screenshots, keyboard and mobile checks), not only by reading code.
- **Honesty rules.** STUDORA shows no fake stats, testimonials or AI claims. Every number is computed from real data, and the guardrails were part of every brief.
- **I own the product decisions.** The AI accelerated the build; the direction, taste and trade-offs are mine.
</details>

---

## 🗺️ Roadmap

See [ROADMAP.md](ROADMAP.md) for what's next.

---

## 👋 Founder

<table>
<tr>
<td><img src="public/founder.webp" width="96" alt="Deepesh Singh" /></td>
<td>

**Deepesh Singh**, Robotics & Automation Engineering student and founder of STUDORA.

I started STUDORA with a simple belief: students shouldn't need expensive subscriptions or a handful of disconnected apps to organise their lives.

[LinkedIn](https://www.linkedin.com/in/contactdeepesh/) · [GitHub](https://github.com/singhdeepesh20)

</td>
</tr>
</table>

<div align="center">
<br/>
<b>STUDORA</b> · Your Life, In Sync. · <i>Make every day count.</i>
</div>
