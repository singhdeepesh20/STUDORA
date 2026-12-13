import { getDay } from 'date-fns';
import type { Data, DateStr } from './types';
import { eventMeta } from './meta';
import { fromDateStr, minutesOf } from './utils';

export type AgendaKind = 'event' | 'study' | 'task' | 'exam' | 'deadline';
export interface AgendaItem {
  key: string;
  kind: AgendaKind;
  refId: string;
  title: string;
  date: DateStr;
  start: string | null;
  end: string | null;
  color: string;
  sub?: string;
  done?: boolean;
}

type Src = Pick<Data, 'events' | 'schedule' | 'subjects' | 'tasks' | 'exams' | 'projects'>;

export function agendaFor(d: Src, date: DateStr, opts: { includeSchedule?: boolean; includeTasks?: boolean } = {}): AgendaItem[] {
  const { includeSchedule = true, includeTasks = true } = opts;
  const out: AgendaItem[] = [];
  for (const e of d.events) if (e.date === date) {
    out.push({ key: `e${e.id}`, kind: 'event', refId: e.id, title: e.title, date, start: e.start, end: e.end, color: eventMeta(e.category).color, sub: e.location || eventMeta(e.category).label });
  }
  if (includeSchedule) {
    const wd = getDay(fromDateStr(date));
    for (const s of d.schedule) if (s.weekday === wd) {
      const subj = d.subjects.find((x) => x.id === s.subjectId);
      if (!subj) continue;
      out.push({ key: `s${s.id}${date}`, kind: 'study', refId: s.id, title: `Study: ${subj.name}`, date, start: s.start, end: s.end, color: subj.color, sub: 'Timetable' });
    }
  }
  if (includeTasks) {
    for (const t of d.tasks) if (t.due === date) {
      out.push({ key: `t${t.id}`, kind: 'task', refId: t.id, title: t.title, date, start: t.time, end: null, color: '#8A968F', sub: 'Task', done: t.status === 'done' });
    }
  }
  for (const x of d.exams) if (x.date === date) {
    out.push({ key: `x${x.id}`, kind: 'exam', refId: x.id, title: x.name, date, start: x.time, end: null, color: '#C83B3B', sub: x.location || 'Exam' });
  }
  for (const p of d.projects) {
    if (p.deadline === date && p.status !== 'completed') out.push({ key: `p${p.id}`, kind: 'deadline', refId: p.id, title: `${p.name} due`, date, start: null, end: null, color: p.color, sub: 'Project deadline' });
    for (const m of p.milestones) if (m.date === date && !m.done) out.push({ key: `m${m.id}`, kind: 'deadline', refId: p.id, title: m.title, date, start: null, end: null, color: p.color, sub: `Milestone · ${p.name}` });
  }
  return out.sort((a, b) => {
    if (!a.start && b.start) return -1;
    if (a.start && !b.start) return 1;
    if (a.start && b.start) return minutesOf(a.start) - minutesOf(b.start);
    return a.title.localeCompare(b.title);
  });
}
