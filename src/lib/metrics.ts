import { addDays, getDay, parseISO, subDays } from 'date-fns';
import type { Data, DateStr, Exam, Habit, Project, StudySession, Subject, Task, TopicStatus } from './types';
import { fromDateStr, pct, toDateStr, todayStr } from './utils';

const W: Record<TopicStatus, number> = { not_started: 0, learning: 0.5, revised: 1 };

export const sessionDay = (s: StudySession) => s.day || toDateStr(parseISO(s.start));
/** Only completed sessions count as focus/study time. Cancelled ones are history only. */
export const isCounted = (s: StudySession) => s.status !== 'cancelled';

export function studyMinutesOn(sessions: StudySession[], day: DateStr) {
  return sessions.reduce((a, s) => (isCounted(s) && sessionDay(s) === day ? a + s.minutes : a), 0);
}
export function studyMinutesBetween(sessions: StudySession[], from: DateStr, to: DateStr) {
  return sessions.reduce((a, s) => { const d = sessionDay(s); return isCounted(s) && d >= from && d <= to ? a + s.minutes : a; }, 0);
}

export const completedOn = (tasks: Task[], day: DateStr) =>
  tasks.filter((t) => t.status === 'done' && t.completedAt && toDateStr(parseISO(t.completedAt)) === day);

/** Tasks that belong to "today": due today, overdue, or pinned to My Day — plus anything completed today. */
export function todaysTasks(tasks: Task[], day = todayStr()) {
  return tasks.filter((t) =>
    t.status !== 'done'
      ? (t.due !== null && t.due <= day) || t.myDay === day
      : (t.completedAt && toDateStr(parseISO(t.completedAt)) === day) && ((t.due !== null && t.due <= day) || t.myDay === day),
  );
}

export const habitScheduled = (h: Habit, day: DateStr) =>
  !h.archived && h.days.includes(getDay(fromDateStr(day))) && toDateStr(parseISO(h.createdAt)) <= day;

export function habitStats(h: Habit, today = todayStr()) {
  const set = new Set(h.log);
  // Current streak: consecutive scheduled days completed, ending today (today may still be pending).
  let cur = 0;
  let d = fromDateStr(today);
  if (!set.has(today)) d = subDays(d, 1);
  for (let i = 0; i < 3650; i++) {
    const ds = toDateStr(d);
    if (h.days.includes(getDay(d))) {
      if (set.has(ds)) cur++;
      else break;
    }
    if (ds < toDateStr(parseISO(h.createdAt)) && !set.has(ds)) break;
    d = subDays(d, 1);
  }
  // Best streak across the log
  let best = 0;
  if (h.log.length) {
    const sorted = [...h.log].sort();
    let run = 0;
    let cursor = fromDateStr(sorted[0]);
    const end = fromDateStr(sorted[sorted.length - 1]);
    while (cursor <= end) {
      const ds = toDateStr(cursor);
      if (h.days.includes(getDay(cursor))) {
        if (set.has(ds)) { run++; best = Math.max(best, run); } else run = 0;
      }
      cursor = addDays(cursor, 1);
    }
  }
  best = Math.max(best, cur);
  // Completion rate over last 30 days (only scheduled days since creation)
  let sched = 0, done = 0;
  for (let i = 0; i < 30; i++) {
    const ds = toDateStr(subDays(fromDateStr(today), i));
    if (habitScheduled(h, ds)) { sched++; if (set.has(ds)) done++; }
  }
  return { current: cur, best, rate: pct(done, sched), scheduled30: sched, done30: done };
}

export function chapterProgress(topics: { status: TopicStatus }[]) {
  if (!topics.length) return 0;
  return Math.round((topics.reduce((a, t) => a + W[t.status], 0) / topics.length) * 100);
}
export function subjectProgress(s: Subject) {
  const topics = s.chapters.flatMap((c) => c.topics);
  const counts = { not_started: 0, learning: 0, revised: 0 } as Record<TopicStatus, number>;
  topics.forEach((t) => counts[t.status]++);
  return { total: topics.length, counts, pct: chapterProgress(topics) };
}
export function syllabusProgress(subjects: Subject[]) {
  const topics = subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics));
  const counts = { not_started: 0, learning: 0, revised: 0 } as Record<TopicStatus, number>;
  topics.forEach((t) => counts[t.status]++);
  return { total: topics.length, counts, pct: chapterProgress(topics) };
}

/**
 * Exam readiness = transparent coverage measure, NOT a prediction.
 * 80% weight on syllabus coverage (revised = 1, learning = 0.5) and 20% on the revision checklist.
 * When a component is empty its weight goes to the other.
 */
export const examTopics = (e: Exam) => e.subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics));

export function examReadiness(e: Exam) {
  const topics = examTopics(e);
  const coverage = topics.length ? chapterProgress(topics) : null;
  const check = e.checklist.length ? pct(e.checklist.filter((c) => c.done).length, e.checklist.length) : null;
  let score: number | null = null;
  if (coverage !== null && check !== null) score = Math.round(coverage * 0.8 + check * 0.2);
  else score = coverage ?? check;
  const label = score === null ? 'Add topics to track' : score >= 85 ? 'Well prepared' : score >= 60 ? 'On track' : score >= 30 ? 'Needs work' : 'Just starting';
  return { score, coverage, check, label };
}

export function projectProgress(p: Project, tasks: Task[]) {
  const pt = tasks.filter((t) => t.projectId === p.id);
  const units = pt.length + p.milestones.length;
  if (!units) return { pct: p.status === 'completed' ? 100 : 0, tasks: pt.length, done: 0 };
  const done = pt.filter((t) => t.status === 'done').length + p.milestones.filter((m) => m.done).length;
  return { pct: pct(done, units), tasks: pt.length, done: pt.filter((t) => t.status === 'done').length };
}

/**
 * Daily productivity score (0-100). Transparent and based only on real activity:
 *  - Tasks: share of today's tasks completed (weight 45)
 *  - Study: minutes studied vs daily target, capped at 100% (weight 35)
 *  - Habits: share of today's scheduled habits completed (weight 20)
 * Components with nothing scheduled are excluded and the weights re-normalised.
 */
export function productivityScore(d: Pick<Data, 'tasks' | 'sessions' | 'habits' | 'profile'>, day = todayStr()) {
  const tt = todaysTasks(d.tasks, day);
  const tDone = tt.filter((t) => t.status === 'done').length;
  const extraDone = completedOn(d.tasks, day).length - tDone; // finished early / unscheduled
  const taskTotal = tt.length + Math.max(0, extraDone);
  const taskDone = tDone + Math.max(0, extraDone);
  const mins = studyMinutesOn(d.sessions, day);
  const target = d.profile.dailyStudyTargetMin || 0;
  const hs = d.habits.filter((h) => habitScheduled(h, day));
  const hDone = hs.filter((h) => h.log.includes(day)).length;

  const parts: { key: string; label: string; value: number; weight: number; detail: string }[] = [];
  if (taskTotal) parts.push({ key: 'tasks', label: 'Tasks', value: taskDone / taskTotal, weight: 45, detail: `${taskDone}/${taskTotal} done` });
  if (target) parts.push({ key: 'study', label: 'Study', value: Math.min(1, mins / target), weight: 35, detail: `${Math.round(mins)} of ${target} min` });
  if (hs.length) parts.push({ key: 'habits', label: 'Habits', value: hDone / hs.length, weight: 20, detail: `${hDone}/${hs.length} done` });
  const wsum = parts.reduce((a, p) => a + p.weight, 0);
  const score = wsum ? Math.round(parts.reduce((a, p) => a + p.value * p.weight, 0) / wsum * 100) : 0;
  return { score, parts, hasData: parts.length > 0 && (taskDone > 0 || mins > 0 || hDone > 0 || taskTotal > 0) };
}

export function lastNDays(n: number, end = new Date()): DateStr[] {
  return Array.from({ length: n }, (_, i) => toDateStr(subDays(end, n - 1 - i)));
}
