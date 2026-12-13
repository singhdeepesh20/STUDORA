import { cleanBoard, cleanGoal, cleanReview } from '@/lib/vision';
import type { GoalReview, Data, DayPlan, Exam, Habit, Note, Profile, Project, StudySession, Subject, Task } from '@/lib/types';

/**
 * v2: task scheduling fields + daily plans (`days`).
 * v3: STUDORA Vision — richer goals, task↔goal links, vision boards and goal reviews.
 * Older data is upgraded in `normalize`.
 */
export const DATA_VERSION = 3;

export const defaultProfile: Profile = {
  name: '',
  level: 'college',
  institution: '',
  dailyStudyTargetMin: 180,
  dailyFocusTargetMin: 120,
  currency: 'INR',
  onboarded: false,
};

export const emptyData = (): Data => ({
  version: DATA_VERSION,
  profile: { ...defaultProfile },
  tasks: [],
  subjects: [],
  schedule: [],
  exams: [],
  events: [],
  projects: [],
  habits: [],
  sessions: [],
  notes: [],
  transactions: [],
  budget: { monthly: 0, categories: {} },
  savings: [],
  goals: [],
  days: [],
  boards: [],
  reviews: [],
});

export const DATA_KEYS = Object.keys(emptyData()) as (keyof Data)[];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Validate & normalise untrusted data (imports, older saves). Unknown keys are dropped,
 * missing ones are defaulted, array items that aren't objects with an id are discarded.
 */
export function normalize(raw: unknown): Data {
  if (!isObj(raw)) throw new Error('This file is not a STUDORA backup.');
  const base = emptyData();
  const src = isObj(raw.data) ? raw.data : raw; // accept {app,data} envelope or bare data
  const out: Record<string, unknown> = { ...base };
  for (const k of DATA_KEYS) {
    const v = (src as Record<string, unknown>)[k];
    const def = (base as unknown as Record<string, unknown>)[k];
    if (Array.isArray(def)) {
      if (v === undefined) continue;
      if (!Array.isArray(v)) throw new Error(`Invalid backup: "${k}" should be a list.`);
      out[k] = v.filter((x) => isObj(x) && typeof x.id === 'string');
    } else if (isObj(def)) {
      if (isObj(v)) out[k] = { ...def, ...v };
    }
  }
  out.version = DATA_VERSION;
  const d = out as unknown as Data;
  // Light per-item repairs for fields that UI code relies on.
  const fill = <T,>(def: Partial<T>, items: T[]): T[] => items.map((x) => ({ ...def, ...x }) as T);
  d.tasks = fill<Task>({ subtasks: [], description: '', category: '', recurrence: 'none', myDay: null, estimateMin: null, scheduledDate: null, scheduledStart: null, goalId: null, milestoneId: null, order: 0, subjectId: null, projectId: null, time: null, due: null, completedAt: null, priority: 'medium', status: 'todo' }, d.tasks);
  d.subjects = fill<Subject>({ chapters: [], weeklyGoalHours: 0, goal: '', color: '#174D35' }, d.subjects);
  d.exams = fill<Exam>({ subjects: [], questions: [], checklist: [], notes: '', location: '', time: null }, d.exams);
  d.projects = fill<Project>({ milestones: [], description: '' }, d.projects);
  d.habits = fill<Habit>({ log: [], days: [0, 1, 2, 3, 4, 5, 6], archived: false, category: 'General' }, d.habits);
  d.notes = fill<Note>({ tags: [], links: [], pinned: false, kind: 'note', date: null, subjectId: null, body: '' }, d.notes);
  d.goals = d.goals.map((g) => cleanGoal(g as unknown as Record<string, unknown>));
  d.boards = d.boards.map((b) => cleanBoard(b as unknown as Record<string, unknown>));
  d.reviews = d.reviews.map((r) => cleanReview(r as unknown as Record<string, unknown>)).filter((r): r is GoalReview => !!r);
  // Drop links that point at records that no longer exist.
  const goalIds = new Set(d.goals.map((g) => g.id));
  const msIds = new Set(d.goals.flatMap((g) => g.milestones.map((m) => m.id)));
  const habitIds = new Set(d.habits.map((h) => h.id));
  const projectIds = new Set(d.projects.map((p) => p.id));
  const boardIds = new Set(d.boards.map((b) => b.id));
  d.tasks = d.tasks.map((t) => (t.goalId && !goalIds.has(t.goalId) ? { ...t, goalId: null, milestoneId: null } : t.milestoneId && !msIds.has(t.milestoneId) ? { ...t, milestoneId: null } : t));
  d.goals = d.goals.map((g) => ({ ...g, habitIds: g.habitIds.filter((x) => habitIds.has(x)), projectIds: g.projectIds.filter((x) => projectIds.has(x)), boardId: g.boardId && boardIds.has(g.boardId) ? g.boardId : null }));
  d.sessions = d.sessions
    .filter((s) => typeof s.start === 'string' && typeof s.minutes === 'number' && isFinite(s.minutes) && s.minutes >= 0)
    .map((s) => {
      const st = new Date(s.start);
      const day = `${st.getFullYear()}-${String(st.getMonth() + 1).padStart(2, '0')}-${String(st.getDate()).padStart(2, '0')}`;
      return {
        subjectId: null, label: '', source: 'manual', plannedMin: null, kind: 'focus', status: 'completed', taskId: null, taskTitle: '', projectId: null,
        ...(s as Partial<StudySession>),
        day: s.day || day,
        end: s.end ?? new Date(st.getTime() + s.minutes * 60_000).toISOString(),
      } as StudySession;
    });
  d.days = d.days
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.id))
    .map((x) => {
      const d0 = x as Partial<DayPlan>;
      return { intention: '', focusGoalMin: null, plannedAt: null, review: null, reviewedAt: null, ...d0, id: x.id, top: Array.isArray(d0.top) ? d0.top.slice(0, 3) : [] } as DayPlan;
    });
  d.transactions = d.transactions.filter((t) => typeof t.amount === 'number' && isFinite(t.amount) && t.amount >= 0);
  return d;
}
