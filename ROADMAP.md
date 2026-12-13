# STUDORA — Product audit & roadmap

_Last updated: December 2026_

STUDORA should answer five questions: **What do I need to do? What should I focus on now? How should I organize my day? Am I making progress? What should I improve tomorrow?** This document records where the product stands against that goal and what comes next.

## 1. Architecture assessment

| Area | Current state |
|---|---|
| Framework | React 18 + TypeScript + Vite, Tailwind CSS, React Router (lazy routes), PWA via `vite-plugin-pwa`, Netlify config |
| State | Zustand stores: `data` (all records), `prefs` (localStorage), `timer` (localStorage, timestamp-based), `ui` |
| Storage | IndexedDB `studyline` v2 — `kv` store (one record per collection) + `focus_sessions` store (one record per session, indexes on `day`, `taskId`, `start`). Debounced per-collection writes, cross-tab sync via BroadcastChannel |
| Schema | `DATA_VERSION = 2`. `normalize()` validates and upgrades any stored data or imported backup (missing fields defaulted, invalid records dropped) |
| Design system | CSS tokens (colour + motion), shared UI primitives in `components/ui.tsx`, presence/count-up/reveal helpers in `lib/motion.ts` |
| Dependencies | No paid services, no backend, no AI APIs. Charts: Recharts. Icons: Lucide. Dates: date-fns |

## 2. Existing features (preserved)

Overview dashboard (customizable widgets) · My Day · Tasks (list / board / calendar, subtasks, recurrence, estimates) · Calendar (day / week / month) · Projects · Study Planner (syllabus, timetable) · Exam Center (readiness) · Focus Room (task-linked Pomodoro, insights, 365-day heatmap, history) · Habits (streaks, heatmap) · Notes & journal · Finance · Goals (milestones) · Analytics · Settings (themes, backup/restore, reset) · Landing page, live demo, About/founder.

## 3. UX problems found

1. **No daily planning loop** — tasks had deadlines but nothing turned them into a realistic plan for the day; no morning plan or evening review.
2. **Dashboard couldn't say what to do next.**
3. **Capture friction** — quick add understood only `!high`, `#tag` and simple dates; no times, durations or "high priority" phrasing.
4. **No Inbox** for undated tasks; no way to act on many tasks at once.
5. My Day and Overview overlap (kept for now; revisit once the Plan page settles).

## 4. Product architecture (target)

```
Capture (quick add, Inbox) ─► Plan (Daily Reset, Plan timeline) ─► Execute (Focus Room)
         ▲                                                              │
         └──── Review (evening Reset, Insights, weekly review) ◄────────┘
```

Each module feeds the loop: tasks carry a deadline (`due`) **and** a separate plan (`scheduledDate` / `scheduledStart` + `estimateMin`); focus sessions link back to tasks; day plans (`days`) store intention, top 3, focus goal and the evening review.

## 5. Roadmap

### ✅ Phase 1–2 (this release): Foundation + daily planning
- **Schema v2** with safe migration: task scheduling fields, `days` collection, working hours & default duration preferences.
- **On-device natural-language capture** (`lib/parse.ts`, rule-based — no AI): dates, weekdays, "15 dec", times ("at 5 PM", "17:00"), durations ("90 minutes", "1h 30m"), priority words, `#tags`, subject detection. Shown as chips before saving.
- **Inbox** view, **multi-select** (click / Shift-click range / ⌘A) with bulk complete, move (today / tomorrow / Inbox), priority and delete-with-undo.
- **Plan** page: unscheduled pool (Today / Overdue / Inbox / Later), vertical timeline with drag-to-schedule, drag to move, resize, overlap detection, working-hours band, planned / available / free time, over-capacity warning, logged focus shown beside the plan, keyboard/touch "Plan" alternative.
- **Suggest plan**: proposes a schedule (top picks → overdue → deadlines → priority, inside free working time, with breaks) shown as a preview; nothing changes until **Apply**.
- **Daily Reset**: morning (intention → top 3 → focus goal → realistic schedule → start) and evening (what got done, planned vs actual, where unfinished work goes, short reflection). Optional and skippable.
- **Command Center**: "Today's focus" widget (intention, top 3, transparent **Up next** with Start focus), plan/close-day prompts, focus streak.

### Phase 3 — Execution
- Full-screen focus mode; optional ambient focus sounds (generated locally, no downloads).
- Habit notes, weekly-target habits ("3× per week"), recovery-oriented messaging ("back on track" instead of "streak lost").
- Habit reminders via notifications while the app is open.

### Phase 4 — Growth & insights
- Goals linked to tasks and habits; progress from real linked work.
- Weekly review page generated from stored data (done / unfinished / where time went / habits / next week).
- Most productive time of day; planned-vs-actual trends; task completion rate over time.

### Phase 5 — Social (Circle)
- **Honest, local-first sharing**: a user explicitly chooses what to include (e.g. weekly focus hours, heatmap, goals) and exports a snapshot file or Web Share card. Friends import snapshots to compare. No live sync and nothing private (tasks, notes, schedules) is ever included by default. Private data never goes into URLs.

### Phase 6 — Polish
- Agenda view in Calendar, drag-and-drop between days, recurring events.
- Accessibility pass (screen-reader walkthrough of the planner), performance profiling on low-end phones, deployment verification on Netlify.

## 6. Technical risks & migration strategy

| Risk | Mitigation |
|---|---|
| Schema changes corrupting existing data | All reads go through `normalize()`; new fields are defaulted, invalid records dropped, never deleted wholesale. Backups (JSON export) restore through the same path |
| Cross-tab conflicts | Per-collection writes + BroadcastChannel reload; focus sessions are stored per record with deterministic ids |
| Browser storage eviction | `navigator.storage.persist()` requested; Settings shows status and last backup date |
| "Smart" features overstepping | Suggestions are always previews; the user applies them. Parsing is rule-based and labelled as on-device — never presented as AI |
| Social expectations | Sharing will be explicit snapshots only; UI must state that data does not sync between people or devices |
