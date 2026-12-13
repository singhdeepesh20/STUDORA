import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays } from 'date-fns';
import { CheckCheck, Inbox as InboxIcon, Trash2, Sun, CalendarPlus, Flag, ListChecks } from 'lucide-react';
import { Menu } from '@/components/ui';
import { toast } from '@/store/ui';
import { addMonths, format, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, LayoutList, Columns3, CalendarDays, Plus, Search, CheckSquare, X, ArrowUpDown } from 'lucide-react';
import type { Priority, Task } from '@/lib/types';
import { useData, isOverdue } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { useUI } from '@/store/ui';
import { PRIORITIES, priorityMeta } from '@/lib/meta';
import { cn, daysUntil, relDay, todayStr, toDateStr } from '@/lib/utils';
import { parseISO } from 'date-fns';
import { Button, Empty, PageHeader, Segmented, Select } from '@/components/ui';
import { TaskRow } from '@/components/tasks/TaskRow';
import { TaskBoard } from '@/components/tasks/TaskBoard';
import { MonthGrid } from '@/components/MonthGrid';

type Scope = 'inbox' | 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';
const isInbox = (t: Task) => t.status !== 'done' && !t.due && !t.scheduledDate;
type Sort = 'due' | 'priority' | 'created' | 'title';

function bucket(t: Task): string {
  if (!t.due) return 'No date';
  const n = daysUntil(t.due);
  if (n < 0) return 'Overdue';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n < 7) return 'Next 7 days';
  return 'Later';
}
const ORDER = ['Overdue', 'Today', 'Tomorrow', 'Next 7 days', 'Later', 'No date'];

export default function Tasks() {
  const tasks = useData((s) => s.tasks);
  const subjects = useData((s) => s.subjects);
  const projects = useData((s) => s.projects);
  const view = usePrefs((s) => s.taskView);
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const setPrefs = usePrefs((s) => s.set);
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const openTask = useUI((s) => s.openTask);
  const [scope, setScope] = useState<Scope>('all');
  const [q, setQ] = useState('');
  const [prio, setPrio] = useState<Priority | ''>('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('');
  const [project, setProject] = useState('');
  const [sort, setSort] = useState<Sort>('due');
  const [month, setMonth] = useState(new Date());
  const [monthDir, setMonthDir] = useState<-1 | 0 | 1>(0);
  // Multi-select & bulk actions
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const lastSel = useRef<string | null>(null);
  const update = useData((s) => s.update);
  const toggleTask = useData((s) => s.toggleTask);
  const restore = useData((s) => s.restore);
  const exitSelect = () => { setSelecting(false); setSel(new Set()); lastSel.current = null; };

  const categories = useMemo(() => Array.from(new Set(tasks.map((t) => t.category).filter(Boolean))).sort(), [tasks]);
  const today = todayStr();
  const counts = useMemo(() => ({
    inbox: tasks.filter(isInbox).length,
    all: tasks.filter((t) => t.status !== 'done').length,
    today: tasks.filter((t) => t.status !== 'done' && t.due === today).length,
    upcoming: tasks.filter((t) => t.status !== 'done' && t.due && t.due > today).length,
    overdue: tasks.filter(isOverdue).length,
    completed: tasks.filter((t) => t.status === 'done').length,
  }), [tasks, today]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    let list = tasks.filter((t) => {
      if (ql && !(t.title.toLowerCase().includes(ql) || t.description.toLowerCase().includes(ql) || t.category.toLowerCase().includes(ql))) return false;
      if (prio && t.priority !== prio) return false;
      if (subject && t.subjectId !== subject) return false;
      if (category && t.category !== category) return false;
      if (project && (project === '_none' ? t.projectId : t.projectId !== project)) return false;
      return true;
    });
    if (view !== 'board') {
      list = list.filter((t) => {
        switch (scope) {
          case 'inbox': return isInbox(t);
          case 'today': return t.status !== 'done' && t.due === today || (t.status === 'done' && t.due === today);
          case 'upcoming': return t.status !== 'done' && !!t.due && t.due > today;
          case 'overdue': return isOverdue(t);
          case 'completed': return t.status === 'done';
          default: return view === 'calendar' ? true : t.status !== 'done';
        }
      });
    }
    const cmp: Record<Sort, (a: Task, b: Task) => number> = {
      due: (a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || (a.time ?? '99').localeCompare(b.time ?? '99') || priorityMeta(b.priority).rank - priorityMeta(a.priority).rank,
      priority: (a, b) => priorityMeta(b.priority).rank - priorityMeta(a.priority).rank || (a.due ?? '9999').localeCompare(b.due ?? '9999'),
      created: (a, b) => b.createdAt.localeCompare(a.createdAt),
      title: (a, b) => a.title.localeCompare(b.title),
    };
    if (scope === 'completed') return list.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    return list.sort(cmp[sort]);
  }, [tasks, q, prio, subject, category, project, scope, sort, view, today]);

  const groups = useMemo(() => {
    if (scope === 'completed') {
      const m = new Map<string, Task[]>();
      filtered.forEach((t) => {
        const k = t.completedAt ? relDay(format(parseISO(t.completedAt), 'yyyy-MM-dd')) : 'Earlier';
        m.set(k, [...(m.get(k) ?? []), t]);
      });
      return [...m.entries()];
    }
    if (sort !== 'due') return [['', filtered]] as [string, Task[]][];
    const m = new Map<string, Task[]>();
    filtered.forEach((t) => { const b = bucket(t); m.set(b, [...(m.get(b) ?? []), t]); });
    return ORDER.filter((k) => m.has(k)).map((k) => [k, m.get(k)!] as [string, Task[]]);
  }, [filtered, scope, sort]);

  const hasFilters = !!(q || prio || subject || category || project);

  // Selection: click toggles, Shift+click selects a range in the visible order.
  const flat = useMemo(() => groups.flatMap(([, items]) => items.map((t) => t.id)), [groups]);
  const onSelect = (id: string, shift: boolean) => {
    const anchor = lastSel.current; // capture before the (deferred) state updater runs
    setSel((cur) => {
      const next = new Set(cur);
      if (shift && anchor && flat.includes(anchor)) {
        const [a, b] = [flat.indexOf(anchor), flat.indexOf(id)].sort((x, y) => x - y);
        flat.slice(a, b + 1).forEach((x) => next.add(x));
      } else if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    lastSel.current = id;
  };
  useEffect(() => {
    if (!selecting) return;
    const k = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'Escape') exitSelect();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !(e.target as HTMLElement).closest('input,textarea')) { e.preventDefault(); setSel(new Set(flat)); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [selecting, flat]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (view !== 'list') exitSelect(); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  const ids = [...sel];
  const bulk = {
    complete: () => { ids.forEach((id) => { const t = tasks.find((x) => x.id === id); if (t && t.status !== 'done') toggleTask(id); }); toast(`Completed ${ids.length}`, { tone: 'success' }); exitSelect(); },
    due: (d: string | null, label: string) => { ids.forEach((id) => update('tasks', id, { due: d, ...(d ? {} : { scheduledDate: null, scheduledStart: null }) })); toast(`${ids.length} moved to ${label}`, { tone: 'success' }); exitSelect(); },
    priority: (p: Priority) => { ids.forEach((id) => update('tasks', id, { priority: p })); toast(`Priority set for ${ids.length}`, { tone: 'success' }); exitSelect(); },
    remove: () => {
      const all = useData.getState().tasks;
      const removed = ids.map((id) => ({ t: all.find((x) => x.id === id)!, idx: all.findIndex((x) => x.id === id) })).filter((x) => x.t).sort((a, b) => a.idx - b.idx);
      removed.forEach(({ t }) => useData.getState().remove('tasks', t.id));
      toast(`Deleted ${removed.length} task${removed.length === 1 ? '' : 's'}`, { action: { label: 'Undo', run: () => removed.forEach(({ t, idx }) => restore('tasks', t, idx)) } });
      exitSelect();
    },
  };
  const clearFilters = () => { setQ(''); setPrio(''); setSubject(''); setCategory(''); setProject(''); };

  return (
    <div>
      <PageHeader
        title="Tasks"
        subtitle={`${counts.all} open · ${counts.completed} completed`}
        actions={<>
          <Segmented value={view} onChange={(v) => setPrefs({ taskView: v })} options={[
            { value: 'list', label: 'List', icon: LayoutList }, { value: 'board', label: 'Board', icon: Columns3 }, { value: 'calendar', label: 'Calendar', icon: CalendarDays },
          ]} />
          {view === 'list' && <Button icon={ListChecks} variant={selecting ? 'soft' : 'secondary'} onClick={() => (selecting ? exitSelect() : setSelecting(true))} aria-pressed={selecting}>{selecting ? 'Done' : 'Select'}</Button>}
          <Button variant="primary" icon={Plus} onClick={() => openQuickAdd(scope === 'inbox' ? {} : undefined)}>Add task</Button>
        </>}
      />

      {view !== 'board' && (
        <div className="flex gap-1 overflow-x-auto scroll-thin -mx-1 px-1 mb-3 border-b border-line">
          {([['inbox', 'Inbox'], ['all', 'All open'], ['today', 'Today'], ['upcoming', 'Upcoming'], ['overdue', 'Overdue'], ['completed', 'Completed']] as [Scope, string][]).map(([k, l]) => (
            <button key={k} onClick={() => setScope(k)}
              className={cn('relative h-9 px-3 text-[13px] font-medium whitespace-nowrap transition-colors', scope === k ? 'text-ink' : 'text-muted hover:text-ink')}>
              {l} <span className={cn('num text-xs ml-0.5', k === 'overdue' && counts.overdue ? 'text-danger' : 'text-muted')}>{counts[k]}</span>
              {scope === k && <span className="absolute left-2 right-2 -bottom-px h-0.5 bg-primary rounded-full" />}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-8 h-8" placeholder="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tasks" />
        </div>
        <Select className="h-8 w-auto text-[13px]" value={prio} onChange={(e) => setPrio(e.target.value as Priority | '')} aria-label="Filter by priority">
          <option value="">Any priority</option>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </Select>
        {subjects.length > 0 && (
          <Select className="h-8 w-auto text-[13px]" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject">
            <option value="">Any subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        )}
        {categories.length > 0 && (
          <Select className="h-8 w-auto text-[13px]" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">Any category</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        )}
        {projects.length > 0 && (
          <Select className="h-8 w-auto text-[13px]" value={project} onChange={(e) => setProject(e.target.value)} aria-label="Filter by project">
            <option value="">Any project</option><option value="_none">No project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        )}
        {view === 'list' && scope !== 'completed' && (
          <label className="inline-flex items-center gap-1.5 text-xs text-muted">
            <ArrowUpDown size={13} />
            <select className="bg-transparent text-[13px] text-ink focus:outline-none cursor-pointer" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort tasks">
              <option value="due">Due date</option><option value="priority">Priority</option><option value="created">Newest</option><option value="title">Title</option>
            </select>
          </label>
        )}
        {hasFilters && <Button size="sm" variant="ghost" icon={X} onClick={clearFilters}>Clear</Button>}
      </div>

      {view === 'list' && (
        filtered.length === 0 ? (
          <div className="card">
            {hasFilters ? <Empty icon={Search} title="No tasks match these filters" action={<Button size="sm" onClick={clearFilters}>Clear filters</Button>} />
              : scope === 'completed' ? <Empty icon={CheckSquare} title="Nothing completed yet" body="Completed tasks will show up here." />
              : scope === 'inbox' ? <Empty icon={InboxIcon} title="Inbox zero" body="Tasks without a date land here. Capture anything with N, then give it a day when you plan." />
              : scope === 'overdue' ? <Empty icon={CheckSquare} title="Nothing overdue" body="You’re on top of everything. Keep it up." />
              : <Empty icon={CheckSquare} title="No tasks here" body="Capture assignments, readings and to-dos. Press N anywhere to add one." action={<Button variant="primary" size="sm" icon={Plus} onClick={() => openQuickAdd(scope === 'today' ? { due: today } : undefined)}>Add your first task</Button>} />}
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map(([label, items]) => (
              <section key={label || 'all'} className="card py-1.5 px-1.5">
                {label && <h3 className={cn('px-3 pt-2 pb-1 text-xs font-semibold', label === 'Overdue' ? 'text-danger' : 'text-muted')}>{label} <span className="font-normal num">{items.length}</span></h3>}
                <div className="divide-y divide-line/60">{items.map((t) => <TaskRow key={t.id} task={t} selected={sel.has(t.id)} onSelect={selecting ? onSelect : undefined} />)}</div>
              </section>
            ))}
          </div>
        )
      )}

      {view === 'board' && <TaskBoard tasks={filtered} />}

      {view === 'calendar' && (
        <>
          <div className="flex items-center gap-2 mb-3">
            <Button size="icon-sm" icon={ChevronLeft} aria-label="Previous month" onClick={() => { setMonthDir(-1); setMonth((m) => subMonths(m, 1)); }} />
            <Button size="icon-sm" icon={ChevronRight} aria-label="Next month" onClick={() => { setMonthDir(1); setMonth((m) => addMonths(m, 1)); }} />
            <h2 className="text-[15px] font-semibold ml-1">{format(month, 'MMMM yyyy')}</h2>
            <Button size="sm" variant="ghost" onClick={() => { setMonthDir(0); setMonth(new Date()); }}>Today</Button>
            <p className="text-xs text-muted ml-auto hidden sm:block">Click a day to add a task</p>
          </div>
          <div key={format(month, 'yyyy-MM')} className={monthDir > 0 ? 'animate-slide-left' : monthDir < 0 ? 'animate-slide-right' : ''}>
          <MonthGrid
            month={month} weekStartsOn={weekStartsOn}
            onDayClick={(d) => openQuickAdd({ due: d })}
            render={(d) => {
              const items = filtered.filter((t) => t.due === d);
              return (
                <>
                  {items.slice(0, 3).map((t) => (
                    <button key={t.id} onClick={(e) => { e.stopPropagation(); openTask(t.id); }}
                      className={cn('w-full text-left truncate text-[11px] leading-4 px-1.5 py-0.5 rounded',
                        t.status === 'done' ? 'line-through text-muted bg-sunken' : isOverdue(t) ? 'bg-danger/10 text-danger' : 'bg-soft text-primary')}
                      style={t.status !== 'done' && !isOverdue(t) ? { boxShadow: `inset 2px 0 0 ${priorityMeta(t.priority).color}` } : undefined}>
                      {t.title}
                    </button>
                  ))}
                  {items.length > 3 && <p className="text-[10px] text-muted px-1">+{items.length - 3} more</p>}
                </>
              );
            }}
          />
          </div>
        </>
      )}
      {selecting && (
        <div role="toolbar" aria-label="Bulk actions" className="fixed z-30 left-1/2 -translate-x-1/2 bottom-20 lg:bottom-6 w-[calc(100%-24px)] max-w-[720px] animate-rise">
          <div className="flex items-center gap-1 flex-wrap rounded-xl border border-line bg-surface shadow-pop px-2 py-1.5">
            <span className="text-[13px] font-medium px-2 num">{sel.size} selected</span>
            <button className="text-xs text-muted hover:text-ink px-2 h-8" onClick={() => setSel(new Set(flat))}>Select all ({flat.length})</button>
            <span className="flex-1" />
            <Button size="sm" variant="ghost" icon={CheckCheck} disabled={!sel.size} onClick={bulk.complete}>Complete</Button>
            <Button size="sm" variant="ghost" icon={Sun} disabled={!sel.size} onClick={() => bulk.due(todayStr(), 'today')}>Today</Button>
            <Button size="sm" variant="ghost" icon={CalendarPlus} disabled={!sel.size} onClick={() => bulk.due(toDateStr(addDays(new Date(), 1)), 'tomorrow')}>Tomorrow</Button>
            <Button size="sm" variant="ghost" icon={InboxIcon} disabled={!sel.size} onClick={() => bulk.due(null, 'Inbox')} aria-label="Remove date (move to Inbox)"><span className="hidden sm:inline">Inbox</span></Button>
            <Menu align="right" trigger={(p) => <Button size="sm" variant="ghost" icon={Flag} disabled={!sel.size} {...p}><span className="hidden sm:inline">Priority</span></Button>}
              items={PRIORITIES.map((pr) => ({ label: pr.label, onClick: () => bulk.priority(pr.value) }))} />
            <Button size="sm" variant="ghost" icon={Trash2} disabled={!sel.size} className="text-danger hover:text-danger" onClick={bulk.remove} aria-label="Delete selected" />
            <Button size="sm" variant="ghost" icon={X} onClick={exitSelect} aria-label="Exit selection" />
          </div>
        </div>
      )}
    </div>
  );
}
