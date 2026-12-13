import { addDays, format, getDay, parseISO, subDays } from 'date-fns';
import type { DateStr, StudySession, Task } from './types';
import { isCounted, sessionDay } from './metrics';
import { fromDateStr, pct, toDateStr, todayStr } from './utils';

/** Minimum completed focus on a day for it to count as an "active day" (streaks, heatmap stats). */
export const ACTIVE_DAY_MIN = 15;

export interface DayStat { minutes: number; sessions: number }

/** Completed focus minutes and session count per local day. */
export function focusByDay(sessions: StudySession[]): Map<DateStr, DayStat> {
  const m = new Map<DateStr, DayStat>();
  for (const s of sessions) {
    if (!isCounted(s)) continue;
    const d = sessionDay(s);
    const cur = m.get(d) ?? { minutes: 0, sessions: 0 };
    cur.minutes += s.minutes;
    cur.sessions += 1;
    m.set(d, cur);
  }
  return m;
}

export function tasksCompletedByDay(tasks: Task[]): Map<DateStr, number> {
  const m = new Map<DateStr, number>();
  for (const t of tasks) {
    if (t.status !== 'done' || !t.completedAt) continue;
    const d = toDateStr(parseISO(t.completedAt));
    m.set(d, (m.get(d) ?? 0) + 1);
  }
  return m;
}

export function heatLevel(min: number): 0 | 1 | 2 | 3 | 4 {
  if (min <= 0) return 0;
  if (min < 30) return 1;
  if (min < 60) return 2;
  if (min < 120) return 3;
  return 4;
}

/** Streaks over local calendar days. Today counts if active; an inactive today doesn't break the streak yet. */
export function streaks(byDay: Map<DateStr, DayStat>, today = todayStr()) {
  const active = (d: DateStr) => (byDay.get(d)?.minutes ?? 0) >= ACTIVE_DAY_MIN;
  let current = 0;
  let cursor = fromDateStr(today);
  if (!active(today)) cursor = subDays(cursor, 1);
  while (active(toDateStr(cursor))) { current++; cursor = subDays(cursor, 1); }

  const activeDays = [...byDay.keys()].filter(active).sort();
  let longest = 0, run = 0;
  let prev: Date | null = null;
  for (const d of activeDays) {
    const dt = fromDateStr(d);
    run = prev && toDateStr(addDays(prev, 1)) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = dt;
  }
  const month = today.slice(0, 7);
  return {
    current,
    longest: Math.max(longest, current),
    totalActive: activeDays.length,
    monthActive: activeDays.filter((d) => d.startsWith(month)).length,
    todayActive: active(today),
  };
}

export interface TaskFocus { minutes: number; sessions: number; last: string | null }
const taskCache = new WeakMap<StudySession[], Map<string, TaskFocus>>();
/** Completed focus per task id. Cached per sessions array, so rows can call it cheaply. */
export function taskFocusMap(sessions: StudySession[]): Map<string, TaskFocus> {
  const hit = taskCache.get(sessions);
  if (hit) return hit;
  const m = new Map<string, TaskFocus>();
  for (const s of sessions) {
    if (!s.taskId || !isCounted(s)) continue;
    const cur = m.get(s.taskId) ?? { minutes: 0, sessions: 0, last: null };
    cur.minutes += s.minutes;
    cur.sessions += 1;
    if (!cur.last || s.start > cur.last) cur.last = s.start;
    m.set(s.taskId, cur);
  }
  taskCache.set(sessions, m);
  return m;
}

export interface RangeStats {
  minutes: number; sessions: number; tasksCompleted: number; avgSession: number; dailyAvg: number;
  activeDays: number; days: number; bestDay: { day: DateStr; minutes: number } | null;
  topSubjectId: string | null | undefined; topSubjectMin: number;
}

/** Aggregates over [from, to] (inclusive, local days). Daily average uses elapsed days only. */
export function rangeStats(sessions: StudySession[], tasks: Task[], from: DateStr, to: DateStr): RangeStats {
  const end = to > todayStr() ? todayStr() : to;
  const inRange = sessions.filter((s) => isCounted(s) && sessionDay(s) >= from && sessionDay(s) <= end);
  const minutes = inRange.reduce((a, s) => a + s.minutes, 0);
  const byDay = focusByDay(inRange);
  const bySubject = new Map<string | null, number>();
  inRange.forEach((s) => bySubject.set(s.subjectId, (bySubject.get(s.subjectId) ?? 0) + s.minutes));
  const top = [...bySubject.entries()].sort((a, b) => b[1] - a[1])[0];
  const best = [...byDay.entries()].sort((a, b) => b[1].minutes - a[1].minutes)[0];
  const tasksCompleted = tasks.filter((t) => t.status === 'done' && t.completedAt && (() => { const d = toDateStr(parseISO(t.completedAt!)); return d >= from && d <= end; })()).length;
  const days = Math.max(1, Math.round((fromDateStr(end).getTime() - fromDateStr(from).getTime()) / 86_400_000) + 1);
  return {
    minutes,
    sessions: inRange.length,
    tasksCompleted,
    avgSession: inRange.length ? minutes / inRange.length : 0,
    dailyAvg: minutes / days,
    activeDays: [...byDay.values()].filter((d) => d.minutes >= ACTIVE_DAY_MIN).length,
    days,
    bestDay: best ? { day: best[0], minutes: best[1].minutes } : null,
    topSubjectId: top?.[0],
    topSubjectMin: top?.[1] ?? 0,
  };
}

export const weekdayName = (d: DateStr) => format(fromDateStr(d), 'EEEE');
export const dowIndex = (d: DateStr) => getDay(fromDateStr(d));
export const goalPct = (min: number, goal: number) => (goal ? Math.min(100, pct(min, goal)) : 0);
