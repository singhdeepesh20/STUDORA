import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { Task } from '@/lib/types';
import { useData, newTask } from '@/store/data';
import { useUI, toast } from '@/store/ui';
import { PRIORITIES, RECURRENCE } from '@/lib/meta';
import { uid, fmtMinutes, relDay, pct } from '@/lib/utils';
import { taskFocusMap } from '@/lib/focus';
import { useNavigate } from 'react-router-dom';
import { Timer } from 'lucide-react';
import { Progress } from '../ui';
import { useTimer, isFocusPhase } from '@/store/timer';
import { format, parseISO } from 'date-fns';

/** Focus time tracked against this task, from linked focus sessions. */
function TaskFocusStats({ taskId, estimate, onFocus }: { taskId: string; estimate: number | null; onFocus: () => void }) {
  const sessions = useData((s) => s.sessions);
  const navigate = useNavigate();
  const busy = useTimer((s) => s.status !== 'idle' && isFocusPhase(s.phase) && s.taskId !== taskId);
  const f = taskFocusMap(sessions).get(taskId);
  const actual = f?.minutes ?? 0;
  return (
    <div className="rounded-md border border-line bg-bg/60 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-ink/75 flex items-center gap-1.5"><Timer size={13} className="text-muted" />Focus time</p>
        <button type="button" disabled={busy} title={busy ? 'Another focus session is running' : undefined}
          className="text-xs font-medium text-primary hover:underline underline-offset-2 disabled:opacity-50 disabled:no-underline"
          onClick={() => { onFocus(); navigate(`/focus?task=${taskId}`); }}>Focus on this task →</button>
      </div>
      {!f ? <p className="text-[13px] text-muted mt-2">No focus sessions yet{estimate ? ` · estimated ${fmtMinutes(estimate)}` : ''}.</p> : (
        <>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2.5">
            <div><dt className="text-2xs text-muted">Total</dt><dd className="text-[15px] font-semibold num">{fmtMinutes(actual)}</dd></div>
            <div><dt className="text-2xs text-muted">Sessions</dt><dd className="text-[15px] font-semibold num">{f.sessions}</dd></div>
            <div><dt className="text-2xs text-muted">Average</dt><dd className="text-[15px] font-semibold num">{fmtMinutes(actual / f.sessions)}</dd></div>
            <div><dt className="text-2xs text-muted">Last focused</dt><dd className="text-[15px] font-semibold">{f.last ? relDay(format(parseISO(f.last), 'yyyy-MM-dd')) : '—'}</dd></div>
          </dl>
          {estimate ? (
            <div className="mt-3">
              <div className="flex justify-between text-2xs text-muted mb-1"><span>Actual vs estimate</span><span className={actual > estimate ? 'text-warn' : ''}>{fmtMinutes(actual)} / {fmtMinutes(estimate)} · {pct(actual, estimate)}%</span></div>
              <Progress size="sm" value={pct(actual, estimate)} color={actual > estimate ? 'rgb(var(--warn))' : undefined} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
import { Button, Field, Input, Modal, Select, Textarea, Checkbox } from '../ui';
import { deleteTaskWithUndo } from './TaskRow';

export function TaskEditor() {
  const { open, id, defaults } = useUI((s) => s.taskEditor);
  const close = useUI((s) => s.closeTask);
  const existing = useData((s) => (id ? s.tasks.find((t) => t.id === id) : undefined));
  const subjects = useData((s) => s.subjects);
  const projects = useData((s) => s.projects);
  const goals = useData((s) => s.goals);
  const allTasks = useData((s) => s.tasks);
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const [draft, setDraft] = useState<Task>(() => newTask());
  const [error, setError] = useState('');
  const [newSub, setNewSub] = useState('');

  useEffect(() => {
    if (!open) return;
    setDraft(existing ? { ...existing } : newTask(defaults));
    setError('');
    setNewSub('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);

  const set = (p: Partial<Task>) => setDraft((d) => ({ ...d, ...p }));
  const categories = Array.from(new Set(allTasks.map((t) => t.category).filter(Boolean))).sort();

  const save = () => {
    const title = draft.title.trim();
    if (!title) { setError('Give your task a title.'); return; }
    if (draft.time && !draft.due) { setError('Add a due date to use a time.'); return; }
    if (draft.recurrence !== 'none' && !draft.due) { setError('Recurring tasks need a start date.'); return; }
    const pendingSub = newSub.trim() ? [{ id: uid(), title: newSub.trim(), done: false }] : [];
    const t: Task = { ...draft, title, category: draft.category.trim(), subtasks: [...draft.subtasks, ...pendingSub] };
    if (t.status === 'done' && !t.completedAt) t.completedAt = new Date().toISOString();
    if (t.status !== 'done') t.completedAt = null;
    if (existing) update('tasks', t.id, t);
    else { add('tasks', t); toast('Task created', { tone: 'success' }); }
    close();
  };

  const addSub = () => {
    const v = newSub.trim();
    if (!v) return;
    set({ subtasks: [...draft.subtasks, { id: uid(), title: v, done: false }] });
    setNewSub('');
  };

  return (
    <Modal
      open={open} onClose={close} title={existing ? 'Edit task' : 'New task'} size="lg"
      footer={
        <>
          {existing && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger hover:text-danger" onClick={() => { deleteTaskWithUndo(existing.id); close(); }}>Delete</Button>}
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={save}>{existing ? 'Save changes' : 'Create task'}</Button>
        </>
      }
    >
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-4">
        <Field label="Title" error={error}>
          {(fid) => <Input id={fid} data-autofocus value={draft.title} onChange={(e) => { set({ title: e.target.value }); setError(''); }} placeholder="e.g. Finish physics lab report" maxLength={200} />}
        </Field>
        <Field label="Description">
          {(fid) => <Textarea id={fid} rows={3} value={draft.description} onChange={(e) => set({ description: e.target.value })} placeholder="Add details, links or context" />}
        </Field>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Due date">{(fid) => <Input id={fid} type="date" value={draft.due ?? ''} onChange={(e) => set({ due: e.target.value || null })} />}</Field>
          <Field label="Time">{(fid) => <Input id={fid} type="time" value={draft.time ?? ''} onChange={(e) => set({ time: e.target.value || null })} />}</Field>
          <Field label="Priority">
            {(fid) => <Select id={fid} value={draft.priority} onChange={(e) => set({ priority: e.target.value as Task['priority'] })}>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>}
          </Field>
          <Field label="Status">
            {(fid) => (
              <Select id={fid} value={draft.status} onChange={(e) => set({ status: e.target.value as Task['status'] })}>
                <option value="todo">To do</option><option value="doing">In progress</option><option value="done">Done</option>
              </Select>
            )}
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Subject">
            {(fid) => (
              <Select id={fid} value={draft.subjectId ?? ''} onChange={(e) => set({ subjectId: e.target.value || null })}>
                <option value="">No subject</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Project">
            {(fid) => (
              <Select id={fid} value={draft.projectId ?? ''} onChange={(e) => set({ projectId: e.target.value || null })}>
                <option value="">No project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Goal">
            {(fid) => (
              <Select id={fid} value={draft.goalId ?? ''} onChange={(e) => set({ goalId: e.target.value || null, milestoneId: null })}>
                <option value="">No goal</option>
                {goals.filter((g) => g.status !== 'archived' || g.id === draft.goalId).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </Select>
            )}
          </Field>
          {(goals.find((g) => g.id === draft.goalId)?.milestones.length ?? 0) > 0 && (
            <Field label="Milestone">
              {(fid) => (
                <Select id={fid} value={draft.milestoneId ?? ''} onChange={(e) => set({ milestoneId: e.target.value || null })}>
                  <option value="">No milestone</option>
                  {goals.find((g) => g.id === draft.goalId)!.milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </Select>
              )}
            </Field>
          )}
          <Field label="Category">
            {(fid) => (
              <>
                <Input id={fid} list="task-categories" value={draft.category} onChange={(e) => set({ category: e.target.value })} placeholder="e.g. Assignment, Reading" maxLength={40} />
                <datalist id="task-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </>
            )}
          </Field>
          <Field label="Repeat">
            {(fid) => <Select id={fid} value={draft.recurrence} onChange={(e) => set({ recurrence: e.target.value as Task['recurrence'] })}>{RECURRENCE.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>}
          </Field>
          <Field label="Plan for" hint="When you’ll work on it (shown on the Plan timeline)">
            {(fid) => (
              <div className="flex gap-2">
                <Input id={fid} type="date" value={draft.scheduledDate ?? ''} onChange={(e) => set({ scheduledDate: e.target.value || null, ...(e.target.value ? {} : { scheduledStart: null }) })} />
                <Input type="time" aria-label="Planned start time" value={draft.scheduledStart ?? ''} disabled={!draft.scheduledDate} onChange={(e) => set({ scheduledStart: e.target.value || null })} className="w-[120px]" />
              </div>
            )}
          </Field>
          <Field label="Time estimate" hint="Compared with your actual focus time">
            {(fid) => (
              <Select id={fid} value={draft.estimateMin ?? ''} onChange={(e) => set({ estimateMin: e.target.value ? Number(e.target.value) : null })}>
                <option value="">No estimate</option>
                {[15, 30, 45, 60, 90, 120, 180, 240, 360, 480].map((m) => <option key={m} value={m}>{fmtMinutes(m)}</option>)}
                {draft.estimateMin && ![15, 30, 45, 60, 90, 120, 180, 240, 360, 480].includes(draft.estimateMin) && <option value={draft.estimateMin}>{fmtMinutes(draft.estimateMin)}</option>}
              </Select>
            )}
          </Field>
        </div>
        {existing && <TaskFocusStats taskId={existing.id} estimate={draft.estimateMin} onFocus={close} />}
        <div>
          <p className="label">Subtasks</p>
          <div className="space-y-1">
            {draft.subtasks.map((st) => (
              <div key={st.id} className="flex items-center gap-2 group">
                <Checkbox size={16} checked={st.done} label={st.title} onChange={() => set({ subtasks: draft.subtasks.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)) })} />
                <input
                  className="flex-1 bg-transparent text-[13px] h-7 px-1 rounded focus:outline-none focus:bg-sunken"
                  value={st.title} aria-label="Subtask title"
                  onChange={(e) => set({ subtasks: draft.subtasks.map((x) => (x.id === st.id ? { ...x, title: e.target.value } : x)) })}
                />
                <Button variant="ghost" size="icon-sm" icon={X} aria-label="Remove subtask" onClick={() => set({ subtasks: draft.subtasks.filter((x) => x.id !== st.id) })} />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            <Input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Add a subtask" aria-label="New subtask"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } }} className="h-8" />
            <Button size="sm" icon={Plus} onClick={addSub}>Add</Button>
          </div>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
