import { addDays, differenceInCalendarDays, format, parseISO, startOfMonth, startOfWeek, subDays } from 'date-fns';
import type {
  BoardItem, BoardItemSize, BoardItemType, BoardLayout, DateStr, Goal, GoalActivity, GoalActivityKind, GoalArea, GoalMilestone, GoalReflection,
  GoalReview, GoalStatus, Habit, ID, ImageRef, Priority, ProgressMode, StudySession, Task, VisionBoard,
} from './types';
import { habitScheduled, isCounted } from './metrics';
import { fromDateStr, pct, relDay, toDateStr, todayStr, uid } from './utils';

/* Categories ---------------------------------------------------------- */

export interface CategoryMeta { id: string; label: string; color: string; art: string }
/** Colours are theme tokens so categories adapt to every theme. */
export const VISION_CATEGORIES: CategoryMeta[] = [
  { id: 'career', label: 'Career', color: 'chart-1', art: 'summit' },
  { id: 'academic', label: 'Academic', color: 'chart-2', art: 'library' },
  { id: 'fitness', label: 'Fitness & Health', color: 'chart-3', art: 'stride' },
  { id: 'growth', label: 'Personal Growth', color: 'chart-4', art: 'bloom' },
  { id: 'financial', label: 'Financial', color: 'chart-5', art: 'horizon' },
  { id: 'relationships', label: 'Relationships', color: 'chart-6', art: 'orbit' },
  { id: 'lifestyle', label: 'Lifestyle', color: 'brand-2', art: 'sunrise' },
  { id: 'travel', label: 'Travel & Experiences', color: 'accent', art: 'ocean' },
];
export const categoryMeta = (c: string): CategoryMeta =>
  VISION_CATEGORIES.find((x) => x.id === c) ?? { id: c, label: c || 'Uncategorised', color: 'muted', art: 'path' };
export const categoryLabel = (c: string) => categoryMeta(c).label;
/** Preset categories plus any custom ones the user has typed into goals or boards. */
export function allCategories(goals: Goal[], boards: VisionBoard[] = []): CategoryMeta[] {
  const custom = new Set<string>();
  for (const g of goals) if (g.category && !VISION_CATEGORIES.some((c) => c.id === g.category)) custom.add(g.category);
  for (const b of boards) for (const c of b.categories) if (c && !VISION_CATEGORIES.some((x) => x.id === c)) custom.add(c);
  return [...VISION_CATEGORIES, ...[...custom].sort().map(categoryMeta)];
}
const AREA_OF: Record<string, GoalArea> = { career: 'career', academic: 'academic', fitness: 'health', growth: 'personal', financial: 'personal', relationships: 'personal', lifestyle: 'personal', travel: 'personal' };
export const areaFor = (category: string): GoalArea => AREA_OF[category] ?? 'personal';
const CATEGORY_OF_AREA: Record<GoalArea, string> = { career: 'career', academic: 'academic', health: 'fitness', personal: 'growth' };

export const GOAL_STATUSES: { value: GoalStatus; label: string }[] = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];
export const statusLabel = (s: GoalStatus) => GOAL_STATUSES.find((x) => x.value === s)!.label;
export const isActiveGoal = (g: Goal) => g.status === 'not_started' || g.status === 'in_progress';

export const BOARD_COLORS = ['primary', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6', 'brand-2'];
export const tokenColor = (t: string, a?: number) => (a === undefined ? `rgb(var(--${t}))` : `rgb(var(--${t}) / ${a})`);

/* Factories ----------------------------------------------------------- */

const now = () => new Date().toISOString();
export const emptyReflection = (): GoalReflection => ({ working: '', difficult: '', change: '', next: '', updatedAt: null });
export const activity = (kind: GoalActivityKind, text: string): GoalActivity => ({ id: uid(), at: now(), kind, text });

export function newGoal(p: Partial<Goal> = {}): Goal {
  const t = now();
  const category = p.category ?? 'growth';
  return {
    id: uid(), title: '', description: '', horizon: 'long', area: areaFor(category), deadline: null, milestones: [], progress: 0,
    completedAt: null, createdAt: t, category, cover: null, startDate: todayStr(), priority: 'medium', status: 'not_started',
    progressMode: 'milestones', motivation: '', successCriteria: '', notes: '', boardId: null, habitIds: [], projectIds: [],
    activity: [{ id: uid(), at: t, kind: 'created', text: 'Goal created' }], reflection: emptyReflection(), updatedAt: t,
    ...p,
  };
}
export function newMilestone(p: Partial<GoalMilestone> = {}): GoalMilestone {
  return { id: uid(), title: '', date: null, done: false, description: '', priority: 'medium', notes: '', completedAt: null, ...p };
}
export function newBoard(p: Partial<VisionBoard> = {}): VisionBoard {
  const t = now();
  return { id: uid(), name: '', description: '', cover: null, color: 'primary', layout: 'collage', categories: [], items: [], archived: false, createdAt: t, updatedAt: t, ...p };
}
export function newItem(type: BoardItemType, p: Partial<BoardItem> = {}): BoardItem {
  const size: BoardItemSize = type === 'image' ? 'm' : type === 'goal' ? 'w' : 's';
  return { id: uid(), type, text: '', caption: '', image: null, goalId: null, milestoneId: null, date: null, pinned: false, size, ...p };
}
export const artRef = (id: string, alt = ''): ImageRef => ({ kind: 'art', ref: id, alt, x: 50, y: 50 });

/* Validation (imports, older saves) ----------------------------------- */

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, d = '', max = 5000) => (typeof v === 'string' ? v.slice(0, max) : d);
const date = (v: unknown): DateStr | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const iso = (v: unknown, d: string | null = null) => (typeof v === 'string' && !isNaN(Date.parse(v)) ? v : d);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);

export function cleanImage(v: unknown): ImageRef | null {
  if (!isObj(v)) return null;
  const kind = oneOf(v.kind, ['asset', 'url', 'art'] as const, 'art');
  const ref = str(v.ref, '', 2048);
  if (!ref) return null;
  if (kind === 'url' && !/^https:\/\//i.test(ref)) return null;
  const n = (x: unknown) => (typeof x === 'number' && isFinite(x) ? Math.max(0, Math.min(100, x)) : 50);
  return { kind, ref, alt: str(v.alt, '', 300), x: n(v.x), y: n(v.y) };
}

export function cleanGoal(raw: Record<string, unknown>): Goal {
  const legacyArea = oneOf(raw.area, ['academic', 'career', 'personal', 'health'] as const, 'personal');
  const category = str(raw.category, '', 40).trim() || CATEGORY_OF_AREA[legacyArea];
  const completedAt = iso(raw.completedAt);
  const msRaw = Array.isArray(raw.milestones) ? raw.milestones.filter(isObj) : [];
  const milestones: GoalMilestone[] = msRaw.filter((m) => typeof m.id === 'string').map((m) => ({
    id: m.id as string, title: str(m.title, 'Milestone', 200), date: date(m.date), done: !!m.done, description: str(m.description),
    priority: oneOf(m.priority, PRIORITIES, 'medium'), notes: str(m.notes), completedAt: iso(m.completedAt, m.done ? iso(raw.createdAt, now()) : null),
  }));
  // Pre-Vision goals: completedAt was the only status signal; manual progress applied when there were no milestones.
  const status = oneOf(raw.status, ['not_started', 'in_progress', 'paused', 'completed', 'archived'] as const,
    completedAt ? 'completed' : milestones.some((m) => m.done) || (Number(raw.progress) || 0) > 0 ? 'in_progress' : 'not_started');
  const refl = isObj(raw.reflection) ? raw.reflection : {};
  const created = iso(raw.createdAt, now())!;
  const act = Array.isArray(raw.activity) ? raw.activity.filter(isObj).filter((a) => typeof a.id === 'string').map((a) => ({
    id: a.id as string, at: iso(a.at, created)!, kind: oneOf(a.kind, ['created', 'milestone', 'progress', 'status', 'link', 'edit', 'reflection'] as const, 'edit'), text: str(a.text, '', 300),
  })) : [{ id: uid(), at: created, kind: 'created' as const, text: 'Goal created' }];
  return {
    id: raw.id as string,
    title: str(raw.title, 'Untitled goal', 200),
    description: str(raw.description),
    horizon: oneOf(raw.horizon, ['daily', 'weekly', 'monthly', 'long'] as const, 'long'),
    area: areaFor(category),
    deadline: date(raw.deadline),
    milestones,
    progress: Math.max(0, Math.min(100, Math.round(Number(raw.progress) || 0))),
    completedAt,
    createdAt: created,
    category,
    cover: cleanImage(raw.cover),
    startDate: date(raw.startDate),
    priority: oneOf(raw.priority, PRIORITIES, 'medium'),
    status,
    progressMode: oneOf(raw.progressMode, ['manual', 'milestones', 'tasks', 'habits'] as const, milestones.length ? 'milestones' : 'manual'),
    motivation: str(raw.motivation),
    successCriteria: str(raw.successCriteria),
    notes: str(raw.notes, '', 20000),
    boardId: typeof raw.boardId === 'string' ? raw.boardId : null,
    habitIds: ids(raw.habitIds),
    projectIds: ids(raw.projectIds),
    activity: act.slice(-200),
    reflection: { working: str(refl.working), difficult: str(refl.difficult), change: str(refl.change), next: str(refl.next), updatedAt: iso(refl.updatedAt) },
    updatedAt: iso(raw.updatedAt, created)!,
  };
}

export function cleanBoard(raw: Record<string, unknown>): VisionBoard {
  const created = iso(raw.createdAt, now())!;
  const items: BoardItem[] = (Array.isArray(raw.items) ? raw.items.filter(isObj) : []).filter((i) => typeof i.id === 'string').map((i) => ({
    id: i.id as string,
    type: oneOf(i.type, ['image', 'note', 'affirmation', 'quote', 'goal', 'milestone', 'reminder'] as const, 'note'),
    text: str(i.text, '', 2000), caption: str(i.caption, '', 300), image: cleanImage(i.image),
    goalId: typeof i.goalId === 'string' ? i.goalId : null, milestoneId: typeof i.milestoneId === 'string' ? i.milestoneId : null,
    date: date(i.date), pinned: !!i.pinned, size: oneOf(i.size, ['s', 'm', 'l', 'w'] as const, 's'),
  }));
  return {
    id: raw.id as string, name: str(raw.name, 'Untitled board', 120), description: str(raw.description, '', 1000), cover: cleanImage(raw.cover),
    color: BOARD_COLORS.includes(raw.color as string) ? (raw.color as string) : 'primary',
    layout: oneOf<BoardLayout>(raw.layout, ['collage', 'grid', 'columns'] as const, 'collage'),
    categories: ids(raw.categories).slice(0, 12), items, archived: !!raw.archived, createdAt: created, updatedAt: iso(raw.updatedAt, created)!,
  };
}

export function cleanReview(raw: Record<string, unknown>): GoalReview | null {
  const kind = oneOf(raw.kind, ['weekly', 'monthly'] as const, 'weekly');
  const period = str(raw.period, '', 10);
  if (!(kind === 'weekly' ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}$/).test(period)) return null;
  const answers: Record<string, string> = {};
  if (isObj(raw.answers)) for (const [k, v] of Object.entries(raw.answers)) if (typeof v === 'string') answers[k.slice(0, 40)] = v.slice(0, 5000);
  const created = iso(raw.createdAt, now())!;
  return { id: raw.id as string, kind, period, answers, createdAt: created, updatedAt: iso(raw.updatedAt, created)! };
}

/* Progress — transparent, derived only from stored records ------------- */

export interface GoalLinks {
  tasks: Task[];
  habits: Habit[];
  sessions: StudySession[];
  focusMin: number;
}
export function goalLinks(g: Goal, tasks: Task[], habits: Habit[], sessions: StudySession[]): GoalLinks {
  const gt = tasks.filter((t) => t.goalId === g.id);
  const tids = new Set(gt.map((t) => t.id));
  const gs = sessions.filter((s) => s.taskId && tids.has(s.taskId) && isCounted(s));
  return { tasks: gt, habits: habits.filter((h) => g.habitIds.includes(h.id)), sessions: gs, focusMin: gs.reduce((a, s) => a + s.minutes, 0) };
}

/** Linked-habit check-ins completed / scheduled over the last 30 days (or since the goal started). */
export function habitRate(habits: Habit[], since: DateStr | null, today = todayStr()) {
  const from = [since, toDateStr(subDays(fromDateStr(today), 29))].filter(Boolean).sort().pop()!;
  let sched = 0, done = 0;
  for (const h of habits) {
    const log = new Set(h.log);
    for (let d = fromDateStr(from); toDateStr(d) <= today; d = addDays(d, 1)) {
      const ds = toDateStr(d);
      if (habitScheduled(h, ds)) { sched++; if (log.has(ds)) done++; }
    }
  }
  return { sched, done, from, pct: pct(done, sched) };
}

export interface ProgressInfo { value: number; mode: ProgressMode; label: string; detail: string; empty: boolean }
export function goalProgressInfo(g: Goal, links?: Pick<GoalLinks, 'tasks' | 'habits'>): ProgressInfo {
  switch (g.progressMode) {
    case 'milestones': {
      const done = g.milestones.filter((m) => m.done).length;
      return { value: pct(done, g.milestones.length), mode: 'milestones', label: 'From milestones', detail: `${done} of ${g.milestones.length} milestones complete`, empty: !g.milestones.length };
    }
    case 'tasks': {
      const t = links?.tasks ?? [];
      const done = t.filter((x) => x.status === 'done').length;
      return { value: pct(done, t.length), mode: 'tasks', label: 'From linked tasks', detail: `${done} of ${t.length} linked tasks done`, empty: !t.length };
    }
    case 'habits': {
      const r = habitRate(links?.habits ?? [], g.startDate);
      return { value: r.pct, mode: 'habits', label: 'From linked habits', detail: `${r.done} of ${r.sched} scheduled check-ins since ${format(fromDateStr(r.from), 'd MMM')}`, empty: !r.sched };
    }
    default:
      return { value: g.progress, mode: 'manual', label: 'Set manually', detail: 'You update this yourself', empty: false };
  }
}
export const PROGRESS_MODES: { value: ProgressMode; label: string; hint: string }[] = [
  { value: 'milestones', label: 'Milestones', hint: 'Completed milestones ÷ all milestones' },
  { value: 'tasks', label: 'Linked tasks', hint: 'Completed linked tasks ÷ all linked tasks' },
  { value: 'habits', label: 'Linked habits', hint: 'Check-ins done ÷ scheduled, last 30 days' },
  { value: 'manual', label: 'Manual', hint: 'You set the percentage' },
];

/** “Today · 11 Dec”, “Tue 15 Dec”, “3d ago · 8 Dec” — never the same date twice. */
export function whenLabel(d: DateStr): string {
  const r = relDay(d), f = format(fromDateStr(d), 'd MMM');
  if (/^(Today|Tomorrow|Yesterday)$/.test(r) || r.endsWith('ago')) return `${r} · ${f}`;
  return format(fromDateStr(d), daysLeft(d)! > 300 ? 'd MMM yyyy' : 'EEE d MMM');
}
export const daysLeft = (d: DateStr | null) => (d ? differenceInCalendarDays(fromDateStr(d), new Date()) : null);
export const milestoneOverdue = (m: GoalMilestone) => !m.done && !!m.date && m.date < todayStr();
export const needsAttention = (g: Goal, info: ProgressInfo) => {
  if (!isActiveGoal(g)) return false;
  const left = daysLeft(g.deadline);
  if (g.milestones.some(milestoneOverdue)) return true;
  if (left !== null && left < 0) return true;
  if (left !== null && left <= 14 && info.value < 50) return true;
  return differenceInCalendarDays(new Date(), parseISO(g.updatedAt)) > 21;
};

/* Activity timeline: stored events + genuine task completions ---------- */

export interface ActivityRow { id: string; at: string; kind: GoalActivityKind | 'task'; text: string }
export function goalTimeline(g: Goal, tasks: Task[]): ActivityRow[] {
  const rows: ActivityRow[] = [...g.activity];
  for (const t of tasks) if (t.goalId === g.id && t.status === 'done' && t.completedAt) rows.push({ id: `t-${t.id}`, at: t.completedAt, kind: 'task', text: `Completed task “${t.title}”` });
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

/* Your Next Step — deterministic suggestions from real data ------------ */

export type NextStep =
  | { kind: 'task'; id: string; goal: Goal; task: Task; reason: string }
  | { kind: 'milestone'; id: string; goal: Goal; milestone: GoalMilestone; reason: string }
  | { kind: 'habit'; id: string; goal: Goal; habit: Habit; reason: string }
  | { kind: 'deadline'; id: string; goal: Goal; reason: string };

const PRI: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
export function nextSteps(goals: Goal[], tasks: Task[], habits: Habit[], limit = 4, today = todayStr()): NextStep[] {
  const out: (NextStep & { score: number })[] = [];
  for (const g of goals.filter(isActiveGoal)) {
    const open = tasks.filter((t) => t.goalId === g.id && t.status !== 'done')
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || PRI[a.priority] - PRI[b.priority]);
    const gp = PRI[g.priority];
    if (open.length) {
      const t = open[0];
      const reason = t.due ? (t.due < today ? 'Overdue — pick it back up when you can' : t.due === today ? 'Due today' : `Due ${format(fromDateStr(t.due), 'EEE d MMM')}`) : 'Next open task for this goal';
      const urgency = t.due ? Math.max(-5, differenceInCalendarDays(fromDateStr(t.due), fromDateStr(today))) : 30;
      out.push({ kind: 'task', id: `t-${t.id}`, goal: g, task: t, reason, score: urgency + gp * 3 });
    } else {
      const m = g.milestones.find((x) => !x.done);
      if (m) {
        const urgency = m.date ? differenceInCalendarDays(fromDateStr(m.date), fromDateStr(today)) : 40;
        out.push({ kind: 'milestone', id: `m-${m.id}`, goal: g, milestone: m, reason: 'No task planned for the next milestone yet', score: urgency + gp * 3 + 2 });
      }
    }
    for (const h of habits.filter((x) => g.habitIds.includes(x.id) && habitScheduled(x, today) && !x.log.includes(today)).slice(0, 1))
      out.push({ kind: 'habit', id: `h-${h.id}-${g.id}`, goal: g, habit: h, reason: 'Scheduled today', score: 6 + gp * 3 });
    const left = daysLeft(g.deadline);
    if (left !== null && left >= 0 && left <= 7) out.push({ kind: 'deadline', id: `d-${g.id}`, goal: g, reason: left === 0 ? 'Target date is today' : `Target date in ${left} day${left === 1 ? '' : 's'}`, score: left + gp });
  }
  const seen = new Set<string>();
  return out.sort((a, b) => a.score - b.score).filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true))).slice(0, limit);
}

/* Reviews --------------------------------------------------------------- */

export const weekStart = (d = new Date(), weekStartsOn: 0 | 1 = 1) => toDateStr(startOfWeek(d, { weekStartsOn }));
export const monthKey = (d = new Date()) => format(startOfMonth(d), 'yyyy-MM');
export const REVIEW_PROMPTS = {
  weekly: [
    { key: 'progress', label: 'What progress did I make?' },
    { key: 'milestones', label: 'Which milestones did I complete?' },
    { key: 'blocked', label: 'What blocked my progress?' },
    { key: 'attention', label: 'Which goals need attention?' },
    { key: 'next', label: 'What should I do next week?' },
  ],
  monthly: [
    { key: 'completed', label: 'Goals completed' },
    { key: 'progress', label: 'Progress made' },
    { key: 'changed', label: 'Goals I changed' },
    { key: 'milestones', label: 'Milestones achieved' },
    { key: 'lessons', label: 'Lessons learned' },
    { key: 'priorities', label: 'Next month’s priorities' },
  ],
} as const;

/** Facts for a review period, from stored records only. */
export function periodFacts(goals: Goal[], tasks: Task[], sessions: StudySession[], from: DateStr, to: DateStr) {
  const inRange = (at: string | null) => !!at && toDateStr(parseISO(at)) >= from && toDateStr(parseISO(at)) <= to;
  const milestones = goals.flatMap((g) => g.milestones.filter((m) => m.done && inRange(m.completedAt)).map((m) => ({ goal: g, m })));
  const completedGoals = goals.filter((g) => g.status === 'completed' && inRange(g.completedAt));
  const goalTaskIds = new Set(tasks.filter((t) => t.goalId).map((t) => t.id));
  const tasksDone = tasks.filter((t) => t.goalId && t.status === 'done' && inRange(t.completedAt)).length;
  const focusMin = sessions.filter((s) => s.taskId && goalTaskIds.has(s.taskId) && isCounted(s) && s.day >= from && s.day <= to).reduce((a, s) => a + s.minutes, 0);
  return { milestones, completedGoals, tasksDone, focusMin };
}

/* Templates — editable starting points; they never create tasks ---------- */

export interface GoalTemplate { id: string; category: string; title: string; motivation: string; success: string; milestones: string[]; mode: ProgressMode }
export const GOAL_TEMPLATES: GoalTemplate[] = [
  { id: 'internship', category: 'career', title: 'Get an internship', motivation: 'Real experience and a head start on my career.', success: 'An offer letter for a role I want.', milestones: ['Polish my résumé', 'Build one portfolio project', 'Apply to 15 companies', 'Practise interviews', 'Accept an offer'], mode: 'milestones' },
  { id: 'skill', category: 'career', title: 'Learn a new skill', motivation: '', success: 'I can build something real with it, unaided.', milestones: ['Pick a course or resource', 'Finish the fundamentals', 'Build a small project', 'Teach it to someone'], mode: 'milestones' },
  { id: 'portfolio', category: 'career', title: 'Build a portfolio', motivation: 'Show my work instead of just describing it.', success: 'A live site with three finished projects.', milestones: ['Choose three projects', 'Write case studies', 'Design and publish the site', 'Share it for feedback'], mode: 'milestones' },
  { id: 'interviews', category: 'career', title: 'Prepare for interviews', motivation: '', success: 'Confident answers to common questions and problems.', milestones: ['Review fundamentals', 'Solve 50 practice problems', 'Two mock interviews', 'Prepare my stories'], mode: 'milestones' },
  { id: 'syllabus', category: 'academic', title: 'Complete the syllabus', motivation: '', success: 'Every chapter studied and revised once.', milestones: ['First half studied', 'Second half studied', 'Full revision', 'Practice papers'], mode: 'milestones' },
  { id: 'exam', category: 'academic', title: 'Prepare for an exam', motivation: '', success: 'Walk in confident, with every topic revised.', milestones: ['Make a revision plan', 'Cover all topics', 'Three timed mock tests', 'Final revision'], mode: 'tasks' },
  { id: 'grades', category: 'academic', title: 'Improve my grades', motivation: '', success: 'A higher average than last term.', milestones: ['Identify weak subjects', 'Weekly study blocks', 'Ask for feedback', 'Track test scores'], mode: 'milestones' },
  { id: 'assignment', category: 'academic', title: 'Finish a major assignment', motivation: '', success: 'Submitted on time, work I’m proud of.', milestones: ['Research', 'Outline', 'First draft', 'Edit and submit'], mode: 'milestones' },
  { id: 'routine', category: 'fitness', title: 'Build an exercise routine', motivation: 'More energy and a clearer head.', success: 'Exercise three times a week for two months.', milestones: ['Choose a plan', 'First full week', 'One month consistent', 'Two months consistent'], mode: 'habits' },
  { id: 'strength', category: 'fitness', title: 'Improve my strength', motivation: '', success: 'A measurable lift or rep target.', milestones: ['Record a baseline', 'Follow the plan for 4 weeks', 'Re-test', 'Hit my target'], mode: 'milestones' },
  { id: 'read', category: 'growth', title: 'Read more', motivation: '', success: 'Twelve books this year.', milestones: ['Pick my first three books', 'Read 20 minutes a day for a month', 'Finish six books', 'Finish twelve books'], mode: 'manual' },
  { id: 'consistent', category: 'growth', title: 'Build a consistent routine', motivation: '', success: 'Mornings and evenings that run on autopilot.', milestones: ['Design my ideal day', 'One week following it', 'Adjust what isn’t working', 'One month consistent'], mode: 'habits' },
  { id: 'save', category: 'financial', title: 'Save for something that matters', motivation: '', success: 'Reach my savings target.', milestones: ['Set the target amount', 'Make a monthly budget', 'Reach 50%', 'Reach 100%'], mode: 'manual' },
];

/** Guided prompts shown while creating a goal (SMART thinking without any AI). */
export const PLANNING_PROMPTS = [
  { key: 'title', q: 'What exactly do I want to achieve?' },
  { key: 'motivation', q: 'Why does this matter to me?' },
  { key: 'successCriteria', q: 'How will I know I’ve succeeded?' },
  { key: 'deadline', q: 'When do I want to achieve it?' },
  { key: 'milestones', q: 'What milestones get me there?' },
  { key: 'firstStep', q: 'What can I do this week?' },
] as const;

/** Light checks on a draft goal — phrased as suggestions, never blocking. */
export function goalHints(d: { title: string; successCriteria: string; deadline: string; milestones: string[] }): string[] {
  const h: string[] = [];
  if (d.title && d.title.trim().split(/\s+/).length < 3) h.push('A slightly more specific title makes the goal easier to act on.');
  if (!d.successCriteria.trim()) h.push('Add how you’ll measure success — it makes “done” unambiguous.');
  if (!d.deadline) h.push('A target date helps you pace milestones.');
  else if (d.deadline < todayStr()) h.push('The target date is in the past.');
  if (!d.milestones.filter(Boolean).length) h.push('Break it into 3–6 milestones to see progress along the way.');
  return h;
}

export const priorityRank = PRI;
export type { ID };
