import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import {
  Archive, ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, Clock, Flag, FolderKanban, ImagePlus, Link2, MoreHorizontal, Pencil, Play, Plus,
  Repeat, RotateCcw, Trash2, Unlink, X,
} from 'lucide-react';
import type { Goal, GoalMilestone, GoalStatus, Priority, ProgressMode, Task } from '@/lib/types';
import { useData } from '@/store/data';
import { confirm, toast, useUI } from '@/store/ui';
import {
  createGoalTask, deleteGoal, linkHabit, linkProject, linkTask, moveMilestone, removeMilestone, setGoalStatus, setManualProgress, setMilestones,
  toggleMilestone, updateGoal,
} from '@/store/vision';
import {
  GOAL_STATUSES, PROGRESS_MODES, whenLabel, daysLeft, goalLinks, goalProgressInfo, goalTimeline, habitRate, milestoneOverdue, newMilestone, tokenColor,
} from '@/lib/vision';
import { habitStats, projectProgress } from '@/lib/metrics';
import { cn, fmtMinutes, fromDateStr, relDay, todayStr } from '@/lib/utils';
import { Button, Card, Checkbox, Empty, Input, Menu, Modal, Select, Textarea, buttonClass } from '@/components/ui';
import { GoalEditor } from '@/components/vision/GoalEditor';
import { CategoryChip, ImagePicker, StatusPill, VisionImage, goalColor } from '@/components/vision/parts';

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'urgent'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function GoalDetail() {
  const { id } = useParams();
  const g = useData((s) => s.goals.find((x) => x.id === id));
  const nav = useNavigate();
  if (!g) {
    return (
      <div className="card"><Empty icon={Flag} title="Goal not found" body="It may have been deleted." action={<Link to="/vision/goals" className={buttonClass('secondary')}>Back to goals</Link>} /></div>
    );
  }
  return <GoalWorkspace g={g} onDeleted={() => nav('/vision/goals')} />;
}

function GoalWorkspace({ g, onDeleted }: { g: Goal; onDeleted: () => void }) {
  const tasks = useData((s) => s.tasks);
  const habits = useData((s) => s.habits);
  const sessions = useData((s) => s.sessions);
  const projects = useData((s) => s.projects);
  const [editor, setEditor] = useState(false);
  const [cover, setCover] = useState(false);
  const links = useMemo(() => goalLinks(g, tasks, habits, sessions), [g, tasks, habits, sessions]);
  const info = goalProgressInfo(g, links);
  const color = goalColor(g);
  const left = daysLeft(g.deadline);

  const del = async () => {
    if (await confirm({ title: 'Delete this goal?', body: `“${g.title}” and its milestones and reflections will be deleted. Linked tasks are kept.`, confirmLabel: 'Delete goal', danger: true })) {
      deleteGoal(g.id); toast('Goal deleted'); onDeleted();
    }
  };

  return (
    <div>
      <Link to="/vision/goals" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink mb-3"><ArrowLeft size={14} />My Goals</Link>

      {/* Header */}
      <header className="card overflow-hidden mb-6">
        <div className="relative h-40 sm:h-52">
          <VisionImage image={g.cover} className="absolute inset-0" rounded={false} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          <button type="button" onClick={() => setCover(true)} className="absolute right-3 top-3 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-surface/90 text-[12.5px] font-medium hover:bg-surface transition-colors">
            <ImagePlus size={14} />Change cover
          </button>
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-start gap-4 justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <CategoryChip category={g.category} />
                <StatusPill status={g.status} />
                <span className="text-[11.5px] text-muted">{cap(g.priority)} priority</span>
              </div>
              <h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] mt-2" style={{ fontFamily: 'var(--font-display)' }}>{g.title}</h1>
              <p className="text-[13px] text-muted mt-1.5 flex flex-wrap gap-x-3">
                {g.startDate && <span>Started {format(fromDateStr(g.startDate), 'd MMM yyyy')}</span>}
                {g.deadline && <span>Target {format(fromDateStr(g.deadline), 'd MMM yyyy')}</span>}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Select className="h-9 w-auto text-[13px]" value={g.status} onChange={(e) => setGoalStatus(g.id, e.target.value as GoalStatus)} aria-label="Goal status">
                {GOAL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
              <Button icon={Pencil} onClick={() => setEditor(true)}>Edit</Button>
              <Menu trigger={(p) => <Button size="icon" variant="ghost" icon={MoreHorizontal} aria-label="More goal actions" {...p} />} items={[
                g.status === 'archived' ? { label: 'Restore from archive', icon: RotateCcw, onClick: () => setGoalStatus(g.id, 'in_progress') } : { label: 'Archive', icon: Archive, onClick: () => setGoalStatus(g.id, 'archived') },
                'sep',
                { label: 'Delete goal', icon: Trash2, danger: true, onClick: del },
              ]} />
            </div>
          </div>

          {/* Overview */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            <div className="rounded-xl bg-sunken/50 p-4 lg:col-span-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="eyebrow">Progress</p>
                <Select className="h-7 w-auto text-xs" value={g.progressMode} aria-label="How progress is measured"
                  onChange={(e) => updateGoal(g.id, { progressMode: e.target.value as ProgressMode }, { kind: 'edit', text: `Progress now measured by ${PROGRESS_MODES.find((m) => m.value === e.target.value)!.label.toLowerCase()}` })}>
                  {PROGRESS_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </Select>
              </div>
              <div className="flex items-end gap-3 mt-1.5">
                <span className="text-[34px] leading-none font-semibold num tracking-tight" style={{ color: tokenColor(color) }}>{info.empty ? '—' : `${info.value}%`}</span>
                <span className="text-xs text-muted pb-1">{info.empty ? emptyHint(g.progressMode) : info.detail}</span>
              </div>
              <div className="h-2 rounded-full bg-sunken overflow-hidden mt-3"><div className="h-full rounded-full transition-[width] duration-reveal" style={{ width: `${info.empty ? 0 : info.value}%`, background: tokenColor(color) }} /></div>
              {g.progressMode === 'manual' && (
                <input type="range" min={0} max={100} step={5} value={g.progress} aria-label="Set progress" onChange={(e) => setManualProgress(g.id, Number(e.target.value))}
                  className="w-full mt-3 h-1.5" style={{ accentColor: tokenColor(color) }} />
              )}
              <p className="text-[11px] text-muted mt-2">{PROGRESS_MODES.find((m) => m.value === g.progressMode)!.hint}. Goals are only marked complete when you say so.</p>
            </div>
            <div className="rounded-xl bg-sunken/50 p-4">
              <p className="eyebrow">Time</p>
              <p className="text-[26px] leading-none font-semibold num mt-2">{left === null ? '—' : left >= 0 ? left : 0}</p>
              <p className="text-xs text-muted mt-1">{left === null ? 'No target date' : left >= 0 ? `day${left === 1 ? '' : 's'} remaining` : `Target passed ${relDay(g.deadline!)}`}</p>
              <p className="text-xs text-muted mt-3 inline-flex items-center gap-1"><Clock size={12} />{fmtMinutes(links.focusMin)} focused on linked tasks</p>
            </div>
            <div className="rounded-xl bg-sunken/50 p-4">
              <p className="eyebrow">Connected</p>
              <ul className="mt-2 space-y-1 text-[13px]">
                <li><b className="num font-semibold">{links.tasks.filter((t) => t.status === 'done').length}</b><span className="text-muted">/{links.tasks.length} tasks done</span></li>
                <li><b className="num font-semibold">{g.milestones.filter((m) => m.done).length}</b><span className="text-muted">/{g.milestones.length} milestones</span></li>
                <li><b className="num font-semibold">{links.habits.length}</b><span className="text-muted"> habit{links.habits.length === 1 ? '' : 's'} · </span><b className="num font-semibold">{g.projectIds.length}</b><span className="text-muted"> project{g.projectIds.length === 1 ? '' : 's'}</span></li>
              </ul>
            </div>
          </div>
          {(g.motivation || g.successCriteria) && (
            <div className="grid sm:grid-cols-2 gap-4 mt-4">
              {g.motivation && <div className="border-l-2 pl-3" style={{ borderColor: tokenColor(color) }}><p className="eyebrow">Why it matters</p><p className="text-[14px] mt-1 leading-relaxed" style={{ fontFamily: 'var(--font-display)' }}>{g.motivation}</p></div>}
              {g.successCriteria && <div className="border-l-2 border-line pl-3"><p className="eyebrow">Success looks like</p><p className="text-[14px] mt-1 leading-relaxed">{g.successCriteria}</p></div>}
            </div>
          )}
        </div>
      </header>

      <div className="grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <Milestones g={g} tasks={links.tasks} />
          <LinkedTasks g={g} tasks={links.tasks} />
          <Reflection g={g} />
        </div>
        <div className="space-y-6 min-w-0">
          <LinkedHabits g={g} />
          <LinkedProjects g={g} projects={projects} tasks={tasks} />
          <Activity g={g} tasks={tasks} />
          <Card title="Notes">
            <NotesField g={g} />
          </Card>
        </div>
      </div>

      <GoalEditor open={editor} onClose={() => setEditor(false)} goal={g} />
      <ImagePicker open={cover} onClose={() => setCover(false)} value={g.cover} title="Goal cover" onChange={(v) => updateGoal(g.id, { cover: v })} />
    </div>
  );
}

const emptyHint = (m: ProgressMode) => (m === 'milestones' ? 'Add milestones to measure progress' : m === 'tasks' ? 'Link tasks to measure progress' : m === 'habits' ? 'Link habits with scheduled days' : '');

/* Milestones ---------------------------------------------------------------- */

function Milestones({ g, tasks }: { g: Goal; tasks: Task[] }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const color = goalColor(g);
  const add = () => {
    if (!title.trim()) return;
    setMilestones(g.id, [...g.milestones, newMilestone({ title: title.trim().slice(0, 200), date: date || null })], { kind: 'edit', text: `Added milestone “${title.trim()}”` });
    setTitle(''); setDate('');
  };
  const patch = (m: GoalMilestone, p: Partial<GoalMilestone>) => setMilestones(g.id, g.milestones.map((x) => (x.id === m.id ? { ...x, ...p } : x)));
  return (
    <Card title="Milestones" action={<span className="text-xs text-muted num">{g.milestones.filter((m) => m.done).length} of {g.milestones.length}</span>}>
      {g.milestones.length === 0 && <p className="text-[13px] text-muted mb-3">Break the goal into a few checkpoints. Each one can have its own tasks.</p>}
      <ol className="relative">
        {g.milestones.map((m, i) => {
          const mt = tasks.filter((t) => t.milestoneId === m.id);
          const overdue = milestoneOverdue(m);
          const expanded = open === m.id;
          return (
            <li key={m.id} className="relative pl-8 pb-4 last:pb-1 group">
              {i < g.milestones.length - 1 && <span className="absolute left-[9px] top-6 bottom-0 w-px" style={{ background: m.done ? tokenColor(color, 0.5) : 'rgb(var(--line))' }} />}
              <span className="absolute left-0 top-0.5"><Checkbox checked={m.done} onChange={() => toggleMilestone(g.id, m.id)} label={m.title} size={20} color={tokenColor(color)} /></span>
              <div className="flex items-start gap-2">
                <button type="button" onClick={() => setOpen(expanded ? null : m.id)} aria-expanded={expanded} className="flex-1 min-w-0 text-left">
                  <p className={cn('text-[14px] font-medium leading-snug', m.done && 'line-through text-muted')}>{m.title}</p>
                  <p className="text-xs text-muted mt-0.5 flex flex-wrap gap-x-2">
                    {m.done && m.completedAt ? <span className="text-success">Completed {format(parseISO(m.completedAt), 'd MMM')}</span>
                      : m.date ? <span className={overdue ? 'text-warn' : ''}>{overdue ? `Planned for ${format(fromDateStr(m.date), 'd MMM')} — still open` : `Due ${format(fromDateStr(m.date), 'd MMM yyyy')}`}</span> : <span>No date</span>}
                    {mt.length > 0 && <span>{mt.filter((t) => t.status === 'done').length}/{mt.length} tasks</span>}
                    {m.priority !== 'medium' && <span>{cap(m.priority)} priority</span>}
                  </p>
                </button>
                <div className="flex items-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                  <Button size="icon-sm" variant="ghost" icon={ArrowUp} aria-label="Move milestone up" disabled={i === 0} onClick={() => moveMilestone(g.id, m.id, -1)} />
                  <Button size="icon-sm" variant="ghost" icon={ArrowDown} aria-label="Move milestone down" disabled={i === g.milestones.length - 1} onClick={() => moveMilestone(g.id, m.id, 1)} />
                  <Button size="icon-sm" variant="ghost" icon={ChevronDown} aria-label={expanded ? 'Collapse milestone' : 'Edit milestone details'} onClick={() => setOpen(expanded ? null : m.id)} className={cn('transition-transform', expanded && 'rotate-180')} />
                </div>
              </div>
              {expanded && (
                <div className="mt-3 space-y-2.5 rounded-lg border border-line p-3 animate-fade-in">
                  <Input value={m.title} aria-label="Milestone title" maxLength={200} onChange={(e) => patch(m, { title: e.target.value })} className="h-8 text-[13px]" />
                  <div className="grid grid-cols-2 gap-2">
                    <Input type="date" value={m.date ?? ''} aria-label="Due date" onChange={(e) => patch(m, { date: e.target.value || null })} className="h-8 text-[13px]" />
                    <Select value={m.priority} aria-label="Priority" onChange={(e) => patch(m, { priority: e.target.value as Priority })} className="h-8 text-[13px]">{PRIORITIES.map((p) => <option key={p} value={p}>{cap(p)} priority</option>)}</Select>
                  </div>
                  <Textarea rows={2} value={m.description} aria-label="Description" placeholder="Description" onChange={(e) => patch(m, { description: e.target.value })} className="text-[13px]" />
                  <Textarea rows={2} value={m.notes} aria-label="Notes" placeholder="Notes" onChange={(e) => patch(m, { notes: e.target.value })} className="text-[13px]" />
                  {mt.length > 0 && <ul className="text-xs text-muted space-y-0.5">{mt.map((t) => <li key={t.id} className={cn(t.status === 'done' && 'line-through')}>· {t.title}</li>)}</ul>}
                  <div className="flex justify-between">
                    <Button size="sm" variant="ghost" icon={Plus} onClick={() => { createGoalTask(g.id, `Work on: ${m.title}`, { milestoneId: m.id }); toast('Task added to your planner', { tone: 'success' }); }}>Add a task for this</Button>
                    <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={async () => { if (await confirm({ title: 'Remove milestone?', body: m.title, confirmLabel: 'Remove', danger: true })) removeMilestone(g.id, m.id); }}>Remove</Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <form className="flex gap-2 mt-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a milestone" aria-label="New milestone" maxLength={200} className="h-8 text-[13px]" />
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="New milestone due date" className="h-8 text-[13px] w-[140px] shrink-0" />
        <Button type="submit" size="sm" icon={Plus} disabled={!title.trim()} aria-label="Add milestone">Add</Button>
      </form>
    </Card>
  );
}

/* Tasks ----------------------------------------------------------------- */

function LinkedTasks({ g, tasks }: { g: Goal; tasks: Task[] }) {
  const toggleTask = useData((s) => s.toggleTask);
  const openTask = useUI((s) => s.openTask);
  const [title, setTitle] = useState('');
  const [ms, setMs] = useState('');
  const [picker, setPicker] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const today = todayStr();
  const open = tasks.filter((t) => t.status !== 'done').sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));
  const done = tasks.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const overdue = open.filter((t) => t.due && t.due < today).length;
  const row = (t: Task) => (
    <li key={t.id} className="flex items-center gap-2.5 py-2 group">
      <Checkbox checked={t.status === 'done'} onChange={() => toggleTask(t.id)} label={t.title} size={17} />
      <button type="button" onClick={() => openTask(t.id)} className="flex-1 min-w-0 text-left">
        <p className={cn('text-[13.5px] truncate', t.status === 'done' && 'line-through text-muted')}>{t.title}</p>
        <p className="text-xs text-muted truncate">
          {t.due ? <span className={t.status !== 'done' && t.due < today ? 'text-warn' : ''}>{t.status !== 'done' && t.due < today ? 'Past due · ' : ''}{whenLabel(t.due)}</span> : 'No due date'}
          {t.milestoneId && <> · {g.milestones.find((m) => m.id === t.milestoneId)?.title}</>}
        </p>
      </button>
      {t.status !== 'done' && <Link to={`/focus?task=${t.id}`} className={buttonClass('ghost', 'icon-sm')} aria-label={`Start focus on ${t.title}`} data-tip="Focus"><Play size={14} /></Link>}
      <Button size="icon-sm" variant="ghost" icon={Unlink} aria-label={`Unlink ${t.title}`} data-tip="Unlink" onClick={() => linkTask(t.id, null)} className="sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100" />
    </li>
  );
  return (
    <Card title="Linked tasks" action={<Button size="sm" variant="ghost" icon={Link2} onClick={() => setPicker(true)}>Link existing</Button>}>
      <p className="text-xs text-muted mb-2">{open.length} open{overdue ? ` (${overdue} past due)` : ''} · {done.length} done. Tasks live in your planner — completing them here or there is the same.</p>
      {open.length > 0 && <ul className="divide-y divide-line">{open.map(row)}</ul>}
      <form className="flex flex-col sm:flex-row gap-2 mt-3" onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        createGoalTask(g.id, title, { milestoneId: ms || null }); setTitle(''); toast('Task added to your planner', { tone: 'success' });
      }}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New task for this goal" aria-label="New task title" maxLength={200} className="h-8 text-[13px]" />
        {g.milestones.length > 0 && <Select value={ms} onChange={(e) => setMs(e.target.value)} aria-label="Milestone" className="h-8 text-[13px] sm:w-44 shrink-0"><option value="">No milestone</option>{g.milestones.filter((m) => !m.done).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</Select>}
        <Button type="submit" size="sm" icon={Plus} disabled={!title.trim()}>Add task</Button>
      </form>
      {done.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="text-xs text-muted hover:text-ink inline-flex items-center gap-1">
            <ChevronDown size={12} className={cn('transition-transform', showDone && 'rotate-180')} />Completed ({done.length})
          </button>
          {showDone && <ul className="divide-y divide-line mt-1">{done.map(row)}</ul>}
        </div>
      )}
      <TaskLinker open={picker} onClose={() => setPicker(false)} g={g} />
    </Card>
  );
}

function TaskLinker({ open, onClose, g }: { open: boolean; onClose: () => void; g: Goal }) {
  const tasks = useData((s) => s.tasks);
  const goals = useData((s) => s.goals);
  const [q, setQ] = useState('');
  const [ms, setMs] = useState('');
  useEffect(() => { if (open) { setQ(''); setMs(''); } }, [open]);
  const list = tasks.filter((t) => t.goalId !== g.id && t.status !== 'done' && (!q || t.title.toLowerCase().includes(q.toLowerCase()))).slice(0, 60);
  return (
    <Modal open={open} onClose={onClose} title="Link existing tasks" description="Linking moves nothing in your planner — it just connects the task to this goal.">
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search open tasks" aria-label="Search tasks" data-autofocus />
          {g.milestones.length > 0 && <Select value={ms} onChange={(e) => setMs(e.target.value)} aria-label="Attach to milestone" className="w-44 shrink-0"><option value="">No milestone</option>{g.milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</Select>}
        </div>
        {list.length === 0 ? <p className="text-[13px] text-muted py-4 text-center">No open tasks to link.</p> : (
          <ul className="divide-y divide-line max-h-[50dvh] overflow-y-auto scroll-thin -mx-1">
            {list.map((t) => {
              const other = t.goalId ? goals.find((x) => x.id === t.goalId) : null;
              return (
                <li key={t.id} className="flex items-center gap-3 py-2 px-1">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] truncate">{t.title}</p>
                    <p className="text-xs text-muted truncate">{t.due ? relDay(t.due) : 'No due date'}{other ? ` · linked to “${other.title}”` : ''}</p>
                  </div>
                  <Button size="sm" variant="soft" icon={Link2} onClick={() => { linkTask(t.id, g.id, ms || null); toast(`Linked “${t.title}”`, { tone: 'success' }); }}>{other ? 'Move here' : 'Link'}</Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}

/* Habits & projects --------------------------------------------------------- */

function LinkedHabits({ g }: { g: Goal }) {
  const habits = useData((s) => s.habits);
  const [open, setOpen] = useState(false);
  const linked = habits.filter((h) => g.habitIds.includes(h.id));
  const rate = habitRate(linked, g.startDate);
  return (
    <Card title="Linked habits" action={<Button size="sm" variant="ghost" icon={Link2} onClick={() => setOpen(true)}>Manage</Button>}>
      {linked.length === 0 ? <p className="text-[13px] text-muted">Connect the routines that move this goal forward.</p> : (
        <>
          <ul className="space-y-2.5">
            {linked.map((h) => {
              const st = habitStats(h);
              return (
                <li key={h.id} className="flex items-center gap-3">
                  <span className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${h.color}22`, color: h.color }}><Repeat size={13} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] truncate">{h.name}</p>
                    <p className="text-xs text-muted">{st.done30}/{st.scheduled30} check-ins in 30 days · {st.current}-day streak</p>
                  </div>
                  {h.log.includes(todayStr()) && <Check size={14} className="text-success shrink-0" aria-label="Done today" />}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted mt-3 pt-3 border-t border-line">Together: {rate.done} of {rate.sched} scheduled check-ins ({rate.pct}%) since {format(fromDateStr(rate.from), 'd MMM')}. From your real habit log.</p>
        </>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Linked habits" size="sm">
        {habits.filter((h) => !h.archived).length === 0 ? <p className="text-[13px] text-muted">You don’t have any habits yet. <Link to="/habits" className="text-primary hover:underline">Create one</Link>.</p> : (
          <ul className="space-y-1">
            {habits.filter((h) => !h.archived || g.habitIds.includes(h.id)).map((h) => (
              <li key={h.id}>
                <label className="flex items-center gap-3 h-9 px-2 rounded-md hover:bg-hover-surface cursor-pointer text-[13.5px]">
                  <input type="checkbox" checked={g.habitIds.includes(h.id)} onChange={(e) => linkHabit(g.id, h.id, e.target.checked)} className="h-4 w-4" style={{ accentColor: h.color }} />
                  <span className="h-2 w-2 rounded-full" style={{ background: h.color }} />{h.name}
                </label>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </Card>
  );
}

function LinkedProjects({ g, projects, tasks }: { g: Goal; projects: import('@/lib/types').Project[]; tasks: Task[] }) {
  const [open, setOpen] = useState(false);
  const linked = projects.filter((p) => g.projectIds.includes(p.id));
  return (
    <Card title="Linked projects" action={<Button size="sm" variant="ghost" icon={Link2} onClick={() => setOpen(true)}>Manage</Button>}>
      {linked.length === 0 ? <p className="text-[13px] text-muted">Connect projects from your workspace that serve this goal.</p> : (
        <ul className="space-y-2.5">
          {linked.map((p) => {
            const pr = projectProgress(p, tasks);
            return (
              <li key={p.id}>
                <Link to="/projects" className="flex items-center gap-2 text-[13.5px] hover:underline"><FolderKanban size={13} style={{ color: p.color }} />{p.name}</Link>
                <div className="flex items-center gap-2 mt-1"><div className="flex-1 h-1 rounded-full bg-sunken overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pr.pct}%`, background: p.color }} /></div><span className="text-xs text-muted num">{pr.pct}%</span></div>
              </li>
            );
          })}
        </ul>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Linked projects" size="sm">
        {projects.length === 0 ? <p className="text-[13px] text-muted">No projects yet. <Link to="/projects" className="text-primary hover:underline">Create one</Link>.</p> : (
          <ul className="space-y-1">
            {projects.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-3 h-9 px-2 rounded-md hover:bg-hover-surface cursor-pointer text-[13.5px]">
                  <input type="checkbox" checked={g.projectIds.includes(p.id)} onChange={(e) => linkProject(g.id, p.id, e.target.checked)} className="h-4 w-4" />
                  {p.name}
                </label>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </Card>
  );
}

/* Activity, notes, reflection ---------------------------------------------- */

function Activity({ g, tasks }: { g: Goal; tasks: Task[] }) {
  const [all, setAll] = useState(false);
  const rows = goalTimeline(g, tasks);
  const shown = all ? rows : rows.slice(0, 8);
  return (
    <Card title="Activity">
      <ol className="space-y-3">
        {shown.map((r) => (
          <li key={r.id} className="flex gap-3">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0" style={{ background: r.kind === 'milestone' || r.kind === 'task' ? tokenColor(goalColor(g)) : 'rgb(var(--faint))' }} />
            <div className="min-w-0">
              <p className="text-[13px] leading-snug">{r.text}</p>
              <p className="text-[11px] text-muted mt-0.5">{format(parseISO(r.at), 'd MMM yyyy, HH:mm')}</p>
            </div>
          </li>
        ))}
      </ol>
      {rows.length > 8 && <button type="button" onClick={() => setAll((v) => !v)} className="text-xs text-muted hover:text-ink mt-3">{all ? 'Show less' : `Show all ${rows.length}`}</button>}
    </Card>
  );
}

function NotesField({ g }: { g: Goal }) {
  const [v, setV] = useState(g.notes);
  useEffect(() => setV(g.notes), [g.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Textarea rows={4} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== g.notes) updateGoal(g.id, { notes: v }); }} placeholder="Ideas, resources, links…" aria-label="Goal notes" className="text-[13px]" />;
}

const REFLECT = [
  { key: 'working', q: 'What is working?' },
  { key: 'difficult', q: 'What is difficult?' },
  { key: 'change', q: 'What should I change?' },
  { key: 'next', q: 'What is my next step?' },
] as const;
function Reflection({ g }: { g: Goal }) {
  const [d, setD] = useState(g.reflection);
  useEffect(() => setD(g.reflection), [g.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = REFLECT.some((r) => d[r.key] !== g.reflection[r.key]);
  return (
    <Card title="Reflection" action={g.reflection.updatedAt ? <span className="text-xs text-muted">Saved {format(parseISO(g.reflection.updatedAt), 'd MMM, HH:mm')}</span> : undefined}>
      <div className="grid sm:grid-cols-2 gap-3">
        {REFLECT.map((r) => (
          <label key={r.key} className="block">
            <span className="text-[12.5px] font-medium">{r.q}</span>
            <Textarea rows={3} value={d[r.key]} onChange={(e) => setD({ ...d, [r.key]: e.target.value })} className="mt-1 text-[13px]" />
          </label>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 mt-3">
        <p className="text-xs text-muted">Private — stored only on this device.</p>
        <div className="flex gap-2">
          {dirty && <Button size="sm" variant="ghost" icon={X} onClick={() => setD(g.reflection)}>Discard</Button>}
          <Button size="sm" variant="primary" disabled={!dirty} onClick={() => { updateGoal(g.id, { reflection: { ...d, updatedAt: new Date().toISOString() } }, { kind: 'reflection', text: 'Reflection updated' }); toast('Reflection saved', { tone: 'success' }); }}>Save reflection</Button>
        </div>
      </div>
    </Card>
  );
}
