import { memo, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { CalendarDays, Repeat, ListChecks, Folder, MoreHorizontal, Trash2, Pencil, Sun, Copy, Timer, Check, Target } from 'lucide-react';
import { taskFocusMap } from '@/lib/focus';
import type { Task } from '@/lib/types';
import { useData, isOverdue } from '@/store/data';
import { useUI, toast } from '@/store/ui';
import { usePrefs } from '@/store/prefs';
import { priorityMeta } from '@/lib/meta';
import { cn, fmtMinutes, fmtTime, relDay, todayStr, uid } from '@/lib/utils';
import { Checkbox, Menu, Button } from '../ui';

export function deleteTaskWithUndo(id: string) {
  const s = useData.getState();
  const idx = s.tasks.findIndex((t) => t.id === id);
  const t = s.remove('tasks', id);
  if (t) toast(`Deleted “${t.title}”`, { action: { label: 'Undo', run: () => useData.getState().restore('tasks', t, idx) } });
}

export const TaskRow = memo(function TaskRow({ task, showProject = true, compact, selected, onSelect }: { task: Task; showProject?: boolean; compact?: boolean; selected?: boolean; onSelect?: (id: string, shift: boolean) => void }) {
  const toggle = useData((s) => s.toggleTask);
  const update = useData((s) => s.update);
  const add = useData((s) => s.add);
  const subject = useData((s) => (task.subjectId ? s.subjects.find((x) => x.id === task.subjectId) : undefined));
  const project = useData((s) => (task.projectId ? s.projects.find((x) => x.id === task.projectId) : undefined));
  const goal = useData((s) => (task.goalId ? s.goals.find((x) => x.id === task.goalId) : undefined));
  const openTask = useUI((s) => s.openTask);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  // Completing plays a short check + strike-through before the task moves to its new list position.
  const [completing, setCompleting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const done = task.status === 'done' || completing;
  const onToggle = () => {
    if (completing) return;
    const finishing = task.status !== 'done';
    const commit = () => { setCompleting(false); toggle(task.id); if (finishing && task.recurrence !== 'none') toast('Done — next occurrence scheduled', { tone: 'success' }); };
    if (finishing && !prefersReducedMotion()) { setCompleting(true); timer.current = setTimeout(commit, 320); }
    else commit();
  };
  const overdue = isOverdue(task);
  const pm = priorityMeta(task.priority);
  const subDone = task.subtasks.filter((s) => s.done).length;
  const inMyDay = task.myDay === todayStr();
  const focus = useData((s) => taskFocusMap(s.sessions).get(task.id)?.minutes ?? 0);

  return (
    <div
      role="button" tabIndex={0}
      aria-selected={onSelect ? !!selected : undefined}
      onClick={(e) => (onSelect ? onSelect(task.id, e.shiftKey) : openTask(task.id))}
      onKeyDown={(e) => { if (e.key === 'Enter') openTask(task.id); if (e.key === ' ' && onSelect) { e.preventDefault(); onSelect(task.id, e.shiftKey); } }}
      className={cn(
        selected && 'bg-soft/60 hover:bg-soft/80',
        'group flex items-start gap-3 px-3 rounded-md hover:bg-sunken/70 cursor-pointer transition-[background-color,opacity] duration-micro ease-out focus-visible:bg-sunken',
        completing && 'opacity-70',
        compact ? 'py-2' : 'py-2.5',
      )}
    >
      {onSelect && (
        <span aria-hidden="true" className={cn('mt-0.5 h-4 w-4 rounded-[4px] border-[1.5px] shrink-0 flex items-center justify-center transition-colors duration-micro',
          selected ? 'bg-primary border-primary text-primary-fg' : 'border-muted/50 bg-surface')}>{selected && <Check size={10} strokeWidth={3} />}</span>
      )}
      <div className="pt-px">
        <Checkbox
          checked={done}
          onChange={onToggle}
          label={done ? `Mark “${task.title}” incomplete` : `Complete “${task.title}”`}
          color={done ? undefined : undefined}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          {task.priority !== 'low' && task.priority !== 'medium' && !done && (
            <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: pm.color }} aria-label={`${pm.label} priority`} />
          )}
          <p className={cn('text-[13.5px] leading-5 truncate transition-colors duration-btn ease-out', done ? 'line-through decoration-muted/60 text-muted' : 'text-ink')}>{task.title}</p>
        </div>
        {!compact && (task.due || task.subtasks.length > 0 || focus > 0 || task.estimateMin || subject || (project && showProject) || task.recurrence !== 'none' || task.category || goal) && (
          <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-xs text-muted">
            {task.due && (
              <span className={cn('inline-flex items-center gap-1', overdue && 'text-danger', !overdue && task.due === todayStr() && !done && 'text-primary')}>
                <CalendarDays size={12} />{relDay(task.due)}{task.time && `, ${fmtTime(task.time, h24)}`}
              </span>
            )}
            {task.recurrence !== 'none' && <span className="inline-flex items-center gap-1"><Repeat size={12} />{task.recurrence}</span>}
            {task.subtasks.length > 0 && <span className="inline-flex items-center gap-1 num"><ListChecks size={12} />{subDone}/{task.subtasks.length}</span>}
            {(focus > 0 || task.estimateMin) && <span className="inline-flex items-center gap-1 num" title="Focus time tracked / estimate"><Timer size={12} />{fmtMinutes(focus)}{task.estimateMin ? ` / ${fmtMinutes(task.estimateMin)}` : ''}</span>}
            {subject && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: subject.color }} />{subject.name}</span>}
            {project && showProject && <span className="inline-flex items-center gap-1"><Folder size={12} />{project.name}</span>}
            {goal && <span className="inline-flex items-center gap-1 max-w-[180px]" title={`Goal: ${goal.title}`}><Target size={12} className="shrink-0" /><span className="truncate">{goal.title}</span></span>}
            {task.category && <span>#{task.category}</span>}
          </div>
        )}
      </div>
      <div className="opacity-100 sm:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <Menu
          trigger={(p) => <Button variant="ghost" size="icon-sm" icon={MoreHorizontal} aria-label="Task actions" {...p} />}
          items={[
            { label: 'Edit', icon: Pencil, onClick: () => openTask(task.id) },
            { label: inMyDay ? 'Remove from My Day' : 'Add to My Day', icon: Sun, onClick: () => update('tasks', task.id, { myDay: inMyDay ? null : todayStr() }) },
            { label: 'Duplicate', icon: Copy, onClick: () => add('tasks', { ...task, id: uid(), status: 'todo', completedAt: null, createdAt: new Date().toISOString(), subtasks: task.subtasks.map((s) => ({ ...s, id: uid() })) }) },
            'sep',
            { label: 'Delete', icon: Trash2, danger: true, onClick: () => deleteTaskWithUndo(task.id) },
          ]}
        />
      </div>
    </div>
  );
});
