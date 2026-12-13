import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowDown, ArrowUp, SlidersHorizontal, Plus, X, Info, Sun, BookOpen, GraduationCap, Repeat, FolderKanban, Sunrise, Moon, Play } from 'lucide-react';
import { upNext } from '@/lib/planner';
import { focusByDay, streaks } from '@/lib/focus';
import type { Task } from '@/lib/types';
import { useData, newTask, isOverdue } from '@/store/data';
import { usePrefs, WIDGET_LABELS, WIDGET_COLUMN, type WidgetId } from '@/store/prefs';
import { useUI, toast, confirm } from '@/store/ui';
import { agendaFor } from '@/lib/agenda';
import {
  completedOn, examReadiness, habitScheduled, lastNDays, productivityScore, projectProgress, studyMinutesOn, todaysTasks,
} from '@/lib/metrics';
import { priorityMeta } from '@/lib/meta';
import { cn, countdown, daysUntil, fmtMinutes, fmtTime, fromDateStr, hours1, minutesOf, pct, relDay, todayStr } from '@/lib/utils';
import { Button, Checkbox, Empty, Progress, Ring, SectionHeader, Toggle } from '@/components/ui';
import { TaskRow } from '@/components/tasks/TaskRow';
import { parseQuick } from '@/components/tasks/QuickAdd';
import { CountUp } from '@/lib/motion';

const Bars = lazy(() => import('@/components/charts').then((m) => ({ default: m.Bars })));

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

const ViewAll = ({ to, children = 'View all' }: { to: string; children?: ReactNode }) => (
  <Link to={to} className="text-xs text-muted hover:text-ink transition-colors">{children}</Link>
);

/* ------------------------------ Summary strip ------------------------------ */

function StatsWidget() {
  const tasks = useData((s) => s.tasks);
  const sessions = useData((s) => s.sessions);
  const habits = useData((s) => s.habits);
  const profile = useData((s) => s.profile);
  const today = todayStr();
  const score = productivityScore({ tasks, sessions, habits, profile }, today);
  const tt = todaysTasks(tasks, today);
  const done = tt.filter((t) => t.status === 'done').length;
  const mins = studyMinutesOn(sessions, today);
  const hs = habits.filter((h) => habitScheduled(h, today));
  const hd = hs.filter((h) => h.log.includes(today)).length;
  const overdue = tasks.filter(isOverdue).length;
  const [showInfo, setShowInfo] = useState(false);

  return (
    <section className="card">
      <div className="grid grid-cols-3 md:grid-cols-[1.3fr_1fr_1fr_1fr] divide-x divide-line">
        <div className="col-span-3 md:col-span-1 flex items-center gap-4 p-4 md:p-5 border-b md:border-b-0 border-line !border-l-0">
          <Ring value={score.score} size={52} stroke={5} raised><span className="text-[15px] font-semibold num"><CountUp id="ov-score" value={score.score} /></span></Ring>
          <div className="min-w-0">
            <p className="text-xs text-muted flex items-center gap-1">
              Productivity score
              <button className="text-muted/70 hover:text-ink" aria-label="How is this calculated?" data-tip="How it’s calculated" onClick={() => setShowInfo((v) => !v)}><Info size={12} /></button>
            </p>
            <p className="text-[14px] font-medium mt-0.5">{!score.hasData ? 'Nothing logged yet' : score.score >= 80 ? 'Excellent day' : score.score >= 50 ? 'Solid progress' : 'Getting started'}</p>
          </div>
        </div>
        <Metric label="Tasks today" to="/my-day" value={<><CountUp id="ov-done" value={done} /><span className="text-muted font-normal">/{tt.length}</span></>}
          sub={overdue ? <span className="text-danger">{overdue} overdue</span> : tt.length ? `${tt.length - done} remaining` : 'Nothing due'} />
        <Metric label="Studied" to="/focus" value={<CountUp id="ov-mins" value={mins} format={(n) => fmtMinutes(n)} />}
          sub={profile.dailyStudyTargetMin ? <span className="flex items-center gap-2"><Progress size="sm" value={pct(mins, profile.dailyStudyTargetMin)} className="w-12 hidden lg:block" />{pct(mins, profile.dailyStudyTargetMin)}% of {hours1(profile.dailyStudyTargetMin)}h</span> : 'No target set'} />
        <Metric label="Habits" to="/habits" value={<><CountUp id="ov-habits" value={hd} /><span className="text-muted font-normal">/{hs.length}</span></>} sub={hs.length ? `${pct(hd, hs.length)}% complete` : 'None today'} />
      </div>
      {showInfo && (
        <p className="mx-4 mb-4 md:mx-5 text-xs text-muted bg-sunken/70 rounded-md px-3 py-2.5 leading-relaxed animate-fade-in">
          Based only on today’s activity: completed tasks (45%), study time against your target (35%) and scheduled habits (20%). Parts with nothing scheduled are left out.
          {score.parts.length > 0 && <> Today — {score.parts.map((p) => `${p.label}: ${p.detail}`).join(' · ')}.</>}
        </p>
      )}
    </section>
  );
}

function Metric({ label, value, sub, to, className }: { label: string; value: ReactNode; sub: ReactNode; to: string; className?: string }) {
  return (
    <Link to={to} className={cn('block min-w-0 p-3.5 md:p-5 hover:bg-sunken/40 transition-colors', className)}>
      <p className="text-xs text-muted truncate">{label}</p>
      <p className="text-[19px] md:text-[22px] leading-7 font-semibold num mt-1">{value}</p>
      <div className="text-xs text-muted mt-1 truncate">{sub}</div>
    </Link>
  );
}


/* ------------------------------ Today's focus ------------------------------ */

function PlanWidget() {
  const data = useData();
  const toggle = useData((s) => s.toggleTask);
  const defaultMin = usePrefs((s) => s.defaultTaskMin);
  const openReset = useUI((s) => s.openReset);
  const navigate = useNavigate();
  const today = todayStr();
  const plan = data.days.find((d) => d.id === today);
  const next = useMemo(() => upNext(data, { defaultMin }), [data, defaultMin]);
  const evening = new Date().getHours() >= 17;
  const topTasks = (plan?.top ?? []).map((id) => data.tasks.find((t) => t.id === id)).filter(Boolean) as Task[];
  return (
    <section className="card">
      <SectionHeader title="Today’s focus" action={<ViewAll to="/plan">Open plan</ViewAll>} />
      <div className="px-4 pb-4 space-y-4">
        {!plan?.plannedAt && !evening && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg bg-soft/60 border border-accent/25 px-3.5 py-3">
            <Sunrise size={18} className="text-primary shrink-0" />
            <div className="flex-1"><p className="text-[13.5px] font-medium">Plan your day</p><p className="text-xs text-muted">Pick your top 3 and get a realistic schedule — about two minutes.</p></div>
            <Button size="sm" variant="primary" onClick={() => openReset('morning')}>Start</Button>
          </div>
        )}
        {evening && !plan?.reviewedAt && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg bg-sunken/70 border border-line px-3.5 py-3">
            <Moon size={18} className="text-muted shrink-0" />
            <div className="flex-1"><p className="text-[13.5px] font-medium">Close your day</p><p className="text-xs text-muted">See what you did, move what’s left, and set up tomorrow.</p></div>
            <Button size="sm" onClick={() => openReset('evening')}>Review</Button>
          </div>
        )}
        {plan?.intention && <p className="text-[15px] leading-snug text-ink/85 border-l-2 border-accent pl-3">{plan.intention}</p>}
        {topTasks.length > 0 && (
          <div>
            <p className="eyebrow mb-1.5">Top priorities</p>
            <ul className="-mx-2">
              {topTasks.map((t, i) => (
                <li key={t.id}>
                  <label className="flex items-center gap-3 px-2 h-9 rounded-md hover:bg-sunken/70 cursor-pointer transition-colors">
                    <span className="w-4 text-2xs text-muted num">{i + 1}</span>
                    <Checkbox checked={t.status === 'done'} onChange={() => toggle(t.id)} label={t.title} size={17} />
                    <span className={cn('text-[13.5px] truncate flex-1 transition-colors', t.status === 'done' && 'line-through text-muted')}>{t.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        {next ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-line px-3.5 py-3">
            <div className="flex-1 min-w-0">
              <p className="eyebrow">Up next</p>
              <p className="text-[14.5px] font-medium mt-0.5 truncate">{next.task.title}</p>
              <p className="text-xs text-muted mt-0.5">{next.reason}{next.task.estimateMin ? ` · ${fmtMinutes(next.task.estimateMin)}` : ''}</p>
            </div>
            <Button size="sm" variant="primary" icon={Play} onClick={() => navigate(`/focus?task=${next.task.id}`)}>Start focus</Button>
          </div>
        ) : (
          <p className="text-[13px] text-muted">Nothing pressing. Capture a task, or enjoy the space.</p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------ Main column ------------------------------ */

function PrioritiesWidget() {
  const tasks = useData((s) => s.tasks);
  const add = useData((s) => s.add);
  const [v, setV] = useState('');
  const list = useMemo(() => todaysTasks(tasks, todayStr())
    .sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || priorityMeta(b.priority).rank - priorityMeta(a.priority).rank || (a.time ?? '99').localeCompare(b.time ?? '99')), [tasks]);
  const open = list.filter((t) => t.status !== 'done').length;
  const submit = () => {
    const p = parseQuick(v);
    if (!p.title) return;
    add('tasks', newTask({ due: todayStr(), ...p }));
    toast('Added to today', { tone: 'success' });
    setV('');
  };
  return (
    <section className="card">
      <SectionHeader title={<>Today <span className="text-muted font-normal num ml-1">{open}</span></>} action={<ViewAll to="/my-day">Open My Day</ViewAll>} />
      <div className="px-1.5">
        {list.length === 0 ? (
          <Empty compact icon={Sun} title="Your day is clear" body="Add something below, or pin upcoming tasks from My Day." />
        ) : (
          <div className="divide-y divide-line/60">
            {list.slice(0, 8).map((t) => <TaskRow key={t.id} task={t} />)}
          </div>
        )}
        {list.length > 8 && <Link to="/my-day" className="block text-center text-xs text-muted hover:text-ink py-2">Show {list.length - 8} more</Link>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-3 px-4 h-11 border-t border-line">
        <Plus size={16} className="text-muted shrink-0" />
        <input value={v} onChange={(e) => setV(e.target.value)} aria-label="Add a task for today"
          placeholder="Add a task for today"
          className="flex-1 bg-transparent text-[13.5px] focus:outline-none placeholder:text-muted/70 min-w-0" />
        {v && <span className="text-2xs text-muted hidden sm:inline">Enter to add</span>}
      </form>
    </section>
  );
}

function WeeklyWidget() {
  const tasks = useData((s) => s.tasks);
  const sessions = useData((s) => s.sessions);
  const data = useMemo(() => lastNDays(7).map((d) => ({
    day: format(fromDateStr(d), 'EEE'),
    tasks: completedOn(tasks, d).length,
    hours: hours1(studyMinutesOn(sessions, d)),
  })), [tasks, sessions]);
  const totalT = data.reduce((a, x) => a + x.tasks, 0);
  const totalH = Math.round(data.reduce((a, x) => a + x.hours, 0) * 10) / 10;
  return (
    <section className="card">
      <SectionHeader title="Last 7 days" action={<ViewAll to="/analytics">Analytics</ViewAll>} />
      <div className="px-4 pb-4">
        <div className="flex gap-8 mb-3">
          <div><p className="text-xs text-muted flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-primary" />Tasks completed</p><p className="text-lg font-semibold num mt-0.5"><CountUp id="ov-wk-t" value={totalT} /></p></div>
          <div><p className="text-xs text-muted flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-accent" />Hours studied</p><p className="text-lg font-semibold num mt-0.5"><CountUp id="ov-wk-h" value={totalH} format={(n) => (Math.round(n * 10) / 10).toString()} /></p></div>
        </div>
        {totalT === 0 && totalH === 0 ? (
          <div className="h-[180px] flex items-center justify-center text-[13px] text-muted border border-dashed border-line rounded-md text-center px-6">Complete tasks and log study time — your week will chart here.</div>
        ) : (
          <Suspense fallback={<div className="skeleton h-[180px]" />}>
            <Bars data={data} x="day" height={180} legend={false} series={[
              { key: 'tasks', label: 'Tasks', color: 'rgb(var(--primary))' },
              { key: 'hours', label: 'Study hours', color: 'rgb(var(--accent))', axis: 'right', fmt: (v) => `${v}h` },
            ]} />
          </Suspense>
        )}
      </div>
    </section>
  );
}

function ProjectsWidget() {
  const projects = useData((s) => s.projects);
  const tasks = useData((s) => s.tasks);
  const list = projects.filter((p) => p.status === 'active').slice(0, 4);
  return (
    <section className="card">
      <SectionHeader title="Active projects" action={<ViewAll to="/projects" />} />
      {list.length === 0 ? <Empty compact icon={FolderKanban} title="No active projects" /> : (
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-4 px-4 pb-4">
          {list.map((p) => {
            const pr = projectProgress(p, tasks);
            return (
              <li key={p.id}>
                <Link to={`/projects?id=${p.id}`} className="block group">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-medium truncate group-hover:text-primary transition-colors">{p.name}</p>
                    <span className="text-xs text-muted num">{pr.pct}%</span>
                  </div>
                  <Progress value={pr.pct} size="sm" className="mt-2" />
                  {p.deadline && <p className="text-2xs text-muted mt-1.5">Due {relDay(p.deadline)}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------ Side panel sections ------------------------------ */

function ScheduleSection() {
  const data = useData();
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const items = useMemo(() => agendaFor(data, todayStr()).filter((i) => i.kind !== 'task' || i.start), [data]);
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  return (
    <div>
      <SectionHeader title="Schedule" action={<ViewAll to="/calendar">Calendar</ViewAll>} />
      <div className="px-4 pb-4">
        {items.length === 0 ? <p className="text-[13px] text-muted">Nothing scheduled today.</p> : (
          <ol className="space-y-2.5">
            {items.slice(0, 6).map((it) => {
              const end = it.end ? minutesOf(it.end) : it.start ? minutesOf(it.start) + 30 : 0;
              const past = !!it.start && end < now;
              const live = !!it.start && minutesOf(it.start) <= now && end >= now;
              return (
                <li key={it.key} className={cn('flex gap-3 transition-opacity', past && 'opacity-45')}>
                  <span className="w-[62px] shrink-0 text-xs text-muted num pt-px whitespace-nowrap">{it.start ? fmtTime(it.start, h24) : 'All day'}</span>
                  <span className="w-[3px] rounded-full shrink-0" style={{ background: it.color }} />
                  <div className="min-w-0">
                    <p className={cn('text-[13px] leading-5 truncate', it.done && 'line-through text-muted')}>{it.title}</p>
                    <p className="text-2xs text-muted truncate">{live ? <span className="text-primary font-medium">Now · </span> : null}{it.sub}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

function DeadlinesSection() {
  const tasks = useData((s) => s.tasks);
  const projects = useData((s) => s.projects);
  const openTask = useUI((s) => s.openTask);
  const items = useMemo(() => {
    const today = todayStr();
    const arr: { key: string; title: string; date: string; color: string; onClick?: () => void; to?: string }[] = [];
    tasks.filter((t) => t.status !== 'done' && t.due && t.due > today && daysUntil(t.due) <= 14)
      .forEach((t) => arr.push({ key: t.id, title: t.title, date: t.due!, color: priorityMeta(t.priority).color, onClick: () => openTask(t.id) }));
    projects.filter((p) => p.status !== 'completed' && p.deadline && p.deadline >= today && daysUntil(p.deadline) <= 30)
      .forEach((p) => arr.push({ key: p.id, title: `${p.name}`, date: p.deadline!, color: p.color, to: `/projects?id=${p.id}` }));
    return arr.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [tasks, projects, openTask]);
  return (
    <div>
      <SectionHeader title="Upcoming" action={<ViewAll to="/tasks" />} />
      <div className="px-2 pb-3">
        {items.length === 0 ? <p className="text-[13px] text-muted px-2 pb-1">No deadlines in the next two weeks.</p> : (
          <ul>
            {items.map((it) => {
              const inner = (
                <>
                  <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: it.color }} />
                  <span className="flex-1 min-w-0 text-[13px] truncate">{it.title}</span>
                  <span className={cn('text-xs num shrink-0', daysUntil(it.date) <= 2 ? 'text-warn' : 'text-muted')}>{relDay(it.date)}</span>
                </>
              );
              const cls = 'w-full text-left flex items-center gap-2.5 px-2 h-8 rounded-md hover:bg-sunken/70 transition-colors';
              return <li key={it.key}>{it.to ? <Link to={it.to} className={cls}>{inner}</Link> : <button onClick={it.onClick} className={cls}>{inner}</button>}</li>;
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ExamsSection() {
  const exams = useData((s) => s.exams);
  const list = exams.filter((e) => e.date >= todayStr()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  return (
    <div>
      <SectionHeader title="Exams" action={<ViewAll to="/exams">Exam Center</ViewAll>} />
      <div className="px-4 pb-4">
        {list.length === 0 ? <p className="text-[13px] text-muted">No upcoming exams. <Link to="/exams" className="text-primary hover:underline underline-offset-2">Add one</Link></p> : (
          <ul className="space-y-3.5">
            {list.map((e) => {
              const r = examReadiness(e);
              const n = daysUntil(e.date);
              return (
                <li key={e.id}>
                  <Link to={`/exams?id=${e.id}`} className="block group">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[13px] font-medium truncate group-hover:text-primary transition-colors">{e.name}</p>
                      <span className={cn('text-xs num shrink-0', n <= 3 ? 'text-danger' : 'text-muted')}>{countdown(e.date)}</span>
                    </div>
                    <div className="flex items-center gap-2.5 mt-2">
                      <Progress value={r.score ?? 0} size="sm" className="flex-1" />
                      <span className="text-2xs text-muted num">{r.score === null ? '—' : `${r.score}% ready`}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function HabitsSection() {
  const habits = useData((s) => s.habits);
  const toggle = useData((s) => s.toggleHabit);
  const today = todayStr();
  const list = habits.filter((h) => habitScheduled(h, today));
  const done = list.filter((h) => h.log.includes(today)).length;
  return (
    <div>
      <SectionHeader title={<>Habits <span className="text-muted font-normal num ml-1">{done}/{list.length}</span></>} action={<ViewAll to="/habits" />} />
      <div className="px-2 pb-3">
        {list.length === 0 ? <p className="text-[13px] text-muted px-2 pb-1">No habits scheduled today. <Link to="/habits" className="text-primary hover:underline underline-offset-2">Create one</Link></p> : (
          <ul>
            {list.map((h) => {
              const d = h.log.includes(today);
              return (
                <li key={h.id}>
                  <label className="flex items-center gap-3 px-2 h-9 rounded-md hover:bg-sunken/70 cursor-pointer transition-colors">
                    <Checkbox checked={d} onChange={() => toggle(h.id, today)} label={h.name} size={17} />
                    <span className={cn('text-[13px] flex-1 truncate transition-colors', d && 'text-muted line-through')}>{h.name}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

const WIDGETS: Record<WidgetId, () => JSX.Element> = {
  stats: StatsWidget, plan: PlanWidget, priorities: PrioritiesWidget, weekly: WeeklyWidget, projects: ProjectsWidget,
  schedule: ScheduleSection, deadlines: DeadlinesSection, exams: ExamsSection, habits: HabitsSection,
};

/* --------------------------------- Page --------------------------------- */

function Customizer({ onDone }: { onDone: () => void }) {
  const widgets = usePrefs((s) => s.widgets);
  const setPrefs = usePrefs((s) => s.set);
  const resetWidgets = usePrefs((s) => s.resetWidgets);
  const move = (id: WidgetId, dir: -1 | 1) => {
    const arr = [...widgets];
    const col = WIDGET_COLUMN[id];
    const i = arr.findIndex((w) => w.id === id);
    let j = i + dir;
    while (j >= 0 && j < arr.length && WIDGET_COLUMN[arr[j].id] !== col) j += dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setPrefs({ widgets: arr });
  };
  const groups: [string, 'top' | 'main' | 'side'][] = [['Summary', 'top'], ['Main column', 'main'], ['Side panel', 'side']];
  return (
    <section className="card mb-6 animate-fade-in">
      <SectionHeader title="Customize dashboard" action={<div className="flex gap-1"><Button size="sm" variant="ghost" onClick={resetWidgets}>Reset</Button><Button size="sm" variant="primary" onClick={onDone}>Done</Button></div>} />
      <div className="grid sm:grid-cols-3 gap-6 px-4 pb-4">
        {groups.map(([label, col]) => {
          const items = widgets.filter((w) => WIDGET_COLUMN[w.id] === col);
          return (
            <div key={col}>
              <p className="eyebrow mb-2">{label}</p>
              <ul className="space-y-1">
                {items.map((w, i) => (
                  <li key={w.id} className="flex items-center gap-2 h-9 px-2.5 rounded-md border border-line">
                    <Toggle checked={w.visible} label={`Show ${WIDGET_LABELS[w.id]}`} onChange={() => setPrefs({ widgets: widgets.map((x) => (x.id === w.id ? { ...x, visible: !x.visible } : x)) })} />
                    <span className={cn('text-[13px] flex-1 truncate', !w.visible && 'text-muted')}>{WIDGET_LABELS[w.id]}</span>
                    {items.length > 1 && <>
                      <Button size="icon-sm" variant="ghost" icon={ArrowUp} aria-label={`Move ${WIDGET_LABELS[w.id]} up`} disabled={i === 0} onClick={() => move(w.id, -1)} />
                      <Button size="icon-sm" variant="ghost" icon={ArrowDown} aria-label={`Move ${WIDGET_LABELS[w.id]} down`} disabled={i === items.length - 1} onClick={() => move(w.id, 1)} />
                    </>}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function Overview() {
  const profile = useData((s) => s.profile);
  const demo = useData((s) => s.demo);
  const widgets = usePrefs((s) => s.widgets);
  const sampleLoaded = usePrefs((s) => s.sampleLoaded);
  const setPrefs = usePrefs((s) => s.set);
  const resetAll = useData((s) => s.resetAll);
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const [editing, setEditing] = useState(false);
  const isEmpty = useData((s) => s.tasks.length === 0 && s.subjects.length === 0 && s.habits.length === 0);
  const sessions = useData((s) => s.sessions);
  const streak = useMemo(() => streaks(focusByDay(sessions)).current, [sessions]);
  const vis = (col: 'top' | 'main' | 'side') => widgets.filter((w) => w.visible && WIDGET_COLUMN[w.id] === col);
  const top = vis('top'), main = vis('main'), side = vis('side');

  return (
    <div>
      {sampleLoaded && !demo && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3">
          <p className="text-[13px] text-muted flex-1"><span className="text-ink font-medium">You’re viewing sample data.</span> Clear it when you’re ready to use your own.</p>
          <div className="flex gap-1.5">
            <Button size="sm" onClick={async () => {
              if (await confirm({ title: 'Clear sample data?', body: 'All sample tasks, subjects, habits and other items will be removed. Your profile is kept.', confirmLabel: 'Clear and start fresh', danger: true })) {
                await resetAll(true); setPrefs({ sampleLoaded: false }); toast('Workspace cleared — it’s all yours now', { tone: 'success' });
              }
            }}>Start fresh</Button>
            <Button size="icon-sm" variant="ghost" icon={X} aria-label="Dismiss" className="h-8 w-8" onClick={() => setPrefs({ sampleLoaded: false })} />
          </div>
        </div>
      )}

      <div className="flex items-end justify-between gap-3 mb-6">
        <div className="min-w-0">
          <p className="text-[13px] text-muted">{format(new Date(), 'EEEE, d MMMM')}{streak > 0 && <> · <span className="text-ink/80">{streak}-day focus streak</span></>}</p>
          <h1 className="text-[22px] leading-8 font-semibold mt-0.5 truncate">{greeting()}{profile.name ? `, ${profile.name}` : ''}</h1>
        </div>
        {!editing && <Button size="sm" variant="ghost" icon={SlidersHorizontal} onClick={() => setEditing(true)} aria-label="Customize dashboard" data-tip="Customize"><span className="hidden sm:inline">Customize</span></Button>}
      </div>

      {editing && <Customizer onDone={() => setEditing(false)} />}

      {top.length > 0 && <div className="mb-6">{top.map((w) => { const W = WIDGETS[w.id]; return <W key={w.id} />; })}</div>}

      {main.length + side.length === 0 ? (
        <Empty icon={SlidersHorizontal} title="All widgets are hidden" action={<Button size="sm" onClick={() => setEditing(true)}>Customize</Button>} />
      ) : (
        <div className={cn('grid gap-6 items-start', main.length && side.length ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : '')}>
          {main.length > 0 && <div className="space-y-6 min-w-0">{main.map((w) => { const W = WIDGETS[w.id]; return <W key={w.id} />; })}</div>}
          {side.length > 0 && (
            <aside className="card panel-divide min-w-0">
              {side.map((w) => { const W = WIDGETS[w.id]; return <W key={w.id} />; })}
            </aside>
          )}
        </div>
      )}

      {!demo && isEmpty && (
        <section className="mt-6 card p-5">
          <p className="section-title">Set up your workspace</p>
          <p className="text-[13px] text-muted mt-1">A few quick steps make the dashboard useful from day one.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-4">
            {[
              { label: 'Add your first task', icon: Plus, onClick: () => openQuickAdd({ due: todayStr() }) },
              { label: 'Add your subjects', icon: BookOpen, to: '/study' },
              { label: 'Add an upcoming exam', icon: GraduationCap, to: '/exams' },
              { label: 'Start a habit', icon: Repeat, to: '/habits' },
            ].map((s) => {
              const cls = 'flex items-center gap-2.5 h-10 px-3 rounded-md border border-line text-[13px] hover:bg-sunken/60 hover:border-muted/30 transition-colors text-left';
              const inner = <><s.icon size={15} className="text-muted" />{s.label}</>;
              return s.to ? <Link key={s.label} to={s.to} className={cls}>{inner}</Link> : <button key={s.label} onClick={s.onClick} className={cls}>{inner}</button>;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
