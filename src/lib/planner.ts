import { getDay } from 'date-fns';
import type { Data, DateStr, DayPlan, Task } from './types';
import { eventMeta, priorityMeta } from './meta';
import { fromDateStr, minutesOf, todayStr } from './utils';
import { isCounted, sessionDay } from './metrics';
import { parseISO } from 'date-fns';

/** A block of time on the planner timeline (minutes from midnight). */
export interface Block {
  key: string;
  kind: 'task' | 'event' | 'study' | 'exam';
  refId: string;
  title: string;
  start: number;
  end: number;
  color: string;
  done?: boolean;
}

export const toHHMM = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const snap = (m: number, step = 15) => Math.round(m / step) * step;
export const taskMinutes = (t: Pick<Task, 'estimateMin'>, defaultMin: number) => Math.max(5, t.estimateMin ?? defaultMin);

type Src = Pick<Data, 'tasks' | 'events' | 'schedule' | 'subjects' | 'exams'>;

/** Fixed commitments that tasks shouldn't be planned over. */
export function fixedBlocks(d: Src, date: DateStr): Block[] {
  const out: Block[] = [];
  for (const e of d.events) if (e.date === date && e.start) {
    const s = minutesOf(e.start);
    out.push({ key: `e${e.id}`, kind: 'event', refId: e.id, title: e.title, start: s, end: e.end ? Math.max(minutesOf(e.end), s + 15) : s + 60, color: eventMeta(e.category).color });
  }
  const wd = getDay(fromDateStr(date));
  for (const sl of d.schedule) if (sl.weekday === wd) {
    const subj = d.subjects.find((x) => x.id === sl.subjectId);
    if (subj) out.push({ key: `s${sl.id}`, kind: 'study', refId: sl.id, title: `Study: ${subj.name}`, start: minutesOf(sl.start), end: minutesOf(sl.end), color: subj.color });
  }
  for (const x of d.exams) if (x.date === date && x.time) {
    const s = minutesOf(x.time);
    out.push({ key: `x${x.id}`, kind: 'exam', refId: x.id, title: x.name, start: s, end: s + 180, color: '#C83B3B' });
  }
  return out.sort((a, b) => a.start - b.start);
}

export function taskBlocks(d: Pick<Data, 'tasks' | 'subjects'>, date: DateStr, defaultMin: number): Block[] {
  return d.tasks
    .filter((t) => t.scheduledDate === date && t.scheduledStart)
    .map((t) => {
      const s = minutesOf(t.scheduledStart!);
      const subj = d.subjects.find((x) => x.id === t.subjectId);
      return { key: `t${t.id}`, kind: 'task' as const, refId: t.id, title: t.title, start: s, end: s + taskMinutes(t, defaultMin), color: subj?.color ?? 'rgb(var(--primary))', done: t.status === 'done' };
    })
    .sort((a, b) => a.start - b.start);
}

/** Keys of blocks that overlap another block (only overlaps involving a planned task count). */
export function conflicts(blocks: Block[]): Set<string> {
  const bad = new Set<string>();
  const sorted = [...blocks].sort((a, b) => a.start - b.start);
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
    const a = sorted[i], b = sorted[j];
    if (b.start >= a.end) break;
    if (a.kind === 'task' || b.kind === 'task') { bad.add(a.key); bad.add(b.key); }
  }
  return bad;
}

/** Free intervals inside [from, to] not covered by any block. */
export function freeGaps(blocks: Block[], from: number, to: number): [number, number][] {
  const busy = blocks.map((b) => [Math.max(from, b.start), Math.min(to, b.end)] as [number, number]).filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  const gaps: [number, number][] = [];
  let cur = from;
  for (const [s, e] of busy) { if (s > cur) gaps.push([cur, s]); cur = Math.max(cur, e); }
  if (to > cur) gaps.push([cur, to]);
  return gaps;
}

/** Working window for a date; for today it starts at "now" (rounded up to 15 min). */
export function window_(date: DateStr, workStart: string, workEnd: string, now = new Date()) {
  let from = minutesOf(workStart);
  const to = Math.max(from + 60, minutesOf(workEnd));
  if (date === todayStr()) from = Math.max(from, Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15);
  return { from: Math.min(from, to), to };
}

export function workload(d: Src, date: DateStr, workStart: string, workEnd: string, defaultMin: number) {
  const fixed = fixedBlocks(d, date);
  const tasks = taskBlocks(d, date, defaultMin);
  const full = { from: minutesOf(workStart), to: Math.max(minutesOf(workStart) + 60, minutesOf(workEnd)) };
  const available = freeGaps(fixed, full.from, full.to).reduce((a, [s, e]) => a + (e - s), 0);
  const planned = tasks.reduce((a, b) => a + (b.end - b.start), 0);
  return { available, planned, free: Math.max(0, available - planned), over: planned > available, fixed, tasks };
}

/** Planned (scheduled task) vs actual (completed focus) minutes for a day. */
export function plannedVsActual(d: Pick<Data, 'tasks' | 'sessions' | 'subjects'>, date: DateStr, defaultMin: number) {
  const planned = taskBlocks(d, date, defaultMin).reduce((a, b) => a + (b.end - b.start), 0);
  const actual = d.sessions.filter((s) => isCounted(s) && sessionDay(s) === date).reduce((a, s) => a + s.minutes, 0);
  return { planned, actual };
}

/** Score used to order tasks: overdue, today's picks and urgency first; deadlines next. */
export function taskScore(t: Task, date: DateStr, plan?: DayPlan) {
  let s = priorityMeta(t.priority).rank * 10;
  if (t.due && t.due < date) s += 60;
  else if (t.due === date) s += 40;
  else if (t.due) s += Math.max(0, 20 - (fromDateStr(t.due).getTime() - fromDateStr(date).getTime()) / 86_400_000 * 4);
  if (plan?.top.includes(t.id)) s += 80;
  if (t.myDay === date) s += 15;
  if (t.status === 'doing') s += 8;
  return s;
}

/** Tasks worth considering for a day (open, not already scheduled that day). */
export function candidates(tasks: Task[], date: DateStr, plan?: DayPlan) {
  const soon = (t: Task) => !!t.due && (fromDateStr(t.due).getTime() - fromDateStr(date).getTime()) / 86_400_000 <= 3;
  return tasks
    .filter((t) => t.status !== 'done' && !(t.scheduledDate === date && t.scheduledStart))
    .filter((t) => (t.due !== null && t.due <= date) || t.myDay === date || plan?.top.includes(t.id) || t.scheduledDate === date || ((t.priority === 'high' || t.priority === 'urgent') && soon(t)))
    .sort((a, b) => taskScore(b, date, plan) - taskScore(a, date, plan));
}

export interface Proposal { placed: { taskId: string; start: number; minutes: number }[]; unplaced: Task[] }

/**
 * Proposes (never applies) a realistic schedule: highest-priority tasks first, into free time inside
 * working hours, respecting estimates, with a 10-minute break after ~90 minutes of continuous work.
 */
export function suggestPlan(d: Src, date: DateStr, opts: { workStart: string; workEnd: string; defaultMin: number; plan?: DayPlan; now?: Date }): Proposal {
  const { from, to } = window_(date, opts.workStart, opts.workEnd, opts.now);
  const busy: Block[] = [...fixedBlocks(d, date), ...taskBlocks(d, date, opts.defaultMin)];
  const list = candidates(d.tasks, date, opts.plan);
  const placed: Proposal['placed'] = [];
  const unplaced: Task[] = [];
  let streak = 0, lastEnd = -1;
  for (const t of list) {
    const need = taskMinutes(t, opts.defaultMin);
    const gaps = freeGaps(busy, from, to);
    let spot: number | null = null;
    for (const [s, e] of gaps) {
      let start = s;
      // Insert a short break if this would extend a long run of back-to-back work.
      if (start === lastEnd && streak + need > 90) start += 10;
      if (start + need <= e) { spot = start; break; }
    }
    if (spot === null) { unplaced.push(t); continue; }
    streak = spot === lastEnd ? streak + need : need;
    lastEnd = spot + need;
    placed.push({ taskId: t.id, start: spot, minutes: need });
    busy.push({ key: `p${t.id}`, kind: 'task', refId: t.id, title: t.title, start: spot, end: spot + need, color: '' });
  }
  return { placed, unplaced };
}

/** "What should I work on now?" — the current/next planned block, otherwise the best candidate. */
export function upNext(d: Src & Pick<Data, 'days'>, opts: { defaultMin: number; now?: Date }) {
  const now = opts.now ?? new Date();
  const date = todayStr();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const plan = d.days.find((x) => x.id === date);
  const blocks = taskBlocks(d, date, opts.defaultMin).filter((b) => !b.done);
  const current = blocks.find((b) => b.start <= nowMin && b.end > nowMin);
  const next = blocks.find((b) => b.start > nowMin);
  const pick = current ?? next;
  if (pick) {
    const task = d.tasks.find((t) => t.id === pick.refId)!;
    return { task, reason: current ? `Planned now · until ${toHHMM(pick.end)}` : `Planned at ${toHHMM(pick.start)}`, block: pick };
  }
  const best = candidates(d.tasks, date, plan)[0];
  if (!best) return null;
  const why: string[] = [];
  if (plan?.top.includes(best.id)) why.push('One of today’s top 3');
  if (best.due && best.due < date) why.push('Overdue');
  else if (best.due === date) why.push('Due today');
  if (best.priority === 'urgent' || best.priority === 'high') why.push(`${priorityMeta(best.priority).label} priority`);
  return { task: best, reason: why.join(' · ') || 'Next in your list', block: null };
}

export const nowMinutes = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
export const sessionsOn = (d: Pick<Data, 'sessions'>, date: DateStr) =>
  d.sessions.filter((s) => isCounted(s) && sessionDay(s) === date).map((s) => {
    const st = parseISO(s.start);
    const start = st.getHours() * 60 + st.getMinutes();
    return { id: s.id, start, end: start + Math.max(5, Math.round(s.minutes)), title: s.taskTitle || s.label || 'Focus' };
  });
