import { useMemo, useState } from 'react';
import { Search, Plus, Check, Lock, Timer, CalendarDays } from 'lucide-react';
import { useData, newTask, isOverdue } from '@/store/data';
import { useTimer, isFocusPhase } from '@/store/timer';
import { toast } from '@/store/ui';
import { priorityMeta, PRIORITIES } from '@/lib/meta';
import { taskFocusMap } from '@/lib/focus';
import type { Priority } from '@/lib/types';
import { cn, fmtMinutes, relDay, todayStr } from '@/lib/utils';
import { Empty, Segmented } from '../ui';

type Scope = 'today' | 'upcoming' | 'all';

export function TaskPicker() {
  const tasks = useData((s) => s.tasks);
  const sessions = useData((s) => s.sessions);
  const subjects = useData((s) => s.subjects);
  const projects = useData((s) => s.projects);
  const add = useData((s) => s.add);
  const taskId = useTimer((s) => s.taskId);
  const locked = useTimer((s) => s.status !== 'idle' && isFocusPhase(s.phase));
  const selectTask = useTimer((s) => s.selectTask);
  const [scope, setScope] = useState<Scope>('today');
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [project, setProject] = useState('');
  const [prio, setPrio] = useState<Priority | ''>('');
  const [draft, setDraft] = useState('');
  const focusMap = taskFocusMap(sessions);
  const today = todayStr();

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return tasks
      .filter((t) => t.status !== 'done')
      .filter((t) => scope === 'all' ? true : scope === 'today' ? (t.due !== null && t.due <= today) || t.myDay === today : !!t.due && t.due > today)
      .filter((t) => !ql || t.title.toLowerCase().includes(ql) || t.category.toLowerCase().includes(ql))
      .filter((t) => (!subject || t.subjectId === subject) && (!project || t.projectId === project) && (!prio || t.priority === prio))
      .sort((a, b) => (a.id === taskId ? -1 : b.id === taskId ? 1 : 0) || priorityMeta(b.priority).rank - priorityMeta(a.priority).rank || (a.due ?? '9').localeCompare(b.due ?? '9'));
  }, [tasks, scope, q, subject, project, prio, taskId, today]);

  const create = () => {
    const title = draft.trim();
    if (!title) return;
    const t = newTask({ title, due: scope === 'upcoming' ? null : today, subjectId: subject || null, projectId: project || null });
    add('tasks', t);
    selectTask(t.id);
    setDraft('');
    toast('Task added to your planner and selected', { tone: 'success' });
  };

  const selectCls = 'h-8 rounded-md border border-line bg-surface text-[12.5px] px-2 min-w-0 flex-1 focus:outline-none focus:border-primary/50';

  return (
    <section className="card flex flex-col min-h-0" aria-labelledby="picker-title">
      <header className="px-4 pt-4 pb-3 space-y-3 border-b border-line">
        <div className="flex items-center justify-between gap-2">
          <h2 id="picker-title" className="eyebrow text-ink/80">What are you working on?</h2>
          {taskId && !locked && <button className="text-xs text-muted hover:text-ink" onClick={() => selectTask(null)}>Clear</button>}
        </div>
        <Segmented size="sm" value={scope} onChange={setScope} className="w-full [&>button]:flex-1 [&>button]:justify-center"
          options={[{ value: 'today', label: 'Today' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'all', label: 'All open' }]} />
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input h-8 pl-8 text-[13px]" placeholder="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tasks" />
        </div>
        <div className="flex gap-1.5">
          {subjects.length > 0 && <select className={selectCls} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject"><option value="">Subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
          {projects.length > 0 && <select className={selectCls} value={project} onChange={(e) => setProject(e.target.value)} aria-label="Filter by project"><option value="">Project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          <select className={selectCls} value={prio} onChange={(e) => setPrio(e.target.value as Priority | '')} aria-label="Filter by priority"><option value="">Priority</option>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select>
        </div>
      </header>

      {locked && (
        <p className="mx-4 mt-3 text-xs text-muted bg-sunken/70 rounded-md px-3 py-2 flex items-center gap-2"><Lock size={12} />Task is locked while this session runs, so time is tracked accurately.</p>
      )}

      <ul className="flex-1 overflow-y-auto scroll-thin p-2 max-h-[420px] min-h-[160px]" role="listbox" aria-label="Tasks">
        {list.length === 0 && (
          <Empty compact icon={Search} title={q || subject || project || prio ? 'No tasks match' : scope === 'today' ? 'Nothing due today' : 'No open tasks here'} body="Add one below, or switch to All open." />
        )}
        {list.map((t) => {
          const sel = t.id === taskId;
          const s = subjects.find((x) => x.id === t.subjectId);
          const p = projects.find((x) => x.id === t.projectId);
          const pm = priorityMeta(t.priority);
          const f = focusMap.get(t.id);
          return (
            <li key={t.id} role="option" aria-selected={sel}>
              <button disabled={locked && !sel} onClick={() => selectTask(sel ? null : t.id)}
                className={cn('w-full text-left flex gap-3 px-2.5 py-2.5 rounded-md transition-colors disabled:opacity-45 disabled:cursor-not-allowed',
                  sel ? 'bg-soft ring-1 ring-primary/25' : 'hover:bg-sunken/70')}>
                <span className={cn('mt-0.5 h-4 w-4 rounded-full border-[1.5px] shrink-0 flex items-center justify-center', sel ? 'bg-primary border-primary text-primary-fg' : 'border-muted/50')}>
                  {sel && <Check size={10} strokeWidth={3} />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-start gap-2">
                    <span className="text-[13.5px] leading-5 flex-1 min-w-0">{t.title}</span>
                    {t.status === 'doing' && <span className="text-2xs text-info shrink-0 mt-0.5">In progress</span>}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-2xs text-muted">
                    <span style={{ color: pm.color }} className="font-medium">{pm.label}</span>
                    {t.due && <span className={cn('inline-flex items-center gap-1', isOverdue(t) && 'text-danger')}><CalendarDays size={10} />{relDay(t.due)}</span>}
                    {s && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>}
                    {p && <span className="truncate max-w-[120px]">{p.name}</span>}
                    {(f || t.estimateMin) && (
                      <span className="inline-flex items-center gap-1 num"><Timer size={10} />{f ? fmtMinutes(f.minutes) : '0m'}{t.estimateMin ? ` / ${fmtMinutes(t.estimateMin)}` : ''}</span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <form className="flex items-center gap-2 px-4 h-11 border-t border-line" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <Plus size={15} className="text-muted shrink-0" />
        <input value={draft} onChange={(e) => setDraft(e.target.value)} disabled={locked} placeholder={locked ? 'Finish the session to add a task' : 'New task — add and focus on it'} aria-label="New task"
          className="flex-1 min-w-0 bg-transparent text-[13px] focus:outline-none placeholder:text-muted/70 disabled:opacity-60" maxLength={200} />
        {draft && <button type="submit" className="text-xs font-medium text-primary">Add</button>}
      </form>
    </section>
  );
}
