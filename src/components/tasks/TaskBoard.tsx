import { useState } from 'react';
import { CalendarDays, ListChecks, Plus, ArrowRight, ArrowLeft } from 'lucide-react';
import type { Task, TaskStatus } from '@/lib/types';
import { useData, isOverdue } from '@/store/data';
import { useUI } from '@/store/ui';
import { priorityMeta } from '@/lib/meta';
import { cn, relDay } from '@/lib/utils';
import { Checkbox } from '../ui';

const COLS: { status: TaskStatus; label: string; dot: string }[] = [
  { status: 'todo', label: 'To do', dot: 'bg-muted' },
  { status: 'doing', label: 'In progress', dot: 'bg-info' },
  { status: 'done', label: 'Done', dot: 'bg-accent' },
];

export function TaskBoard({ tasks, defaults }: { tasks: Task[]; defaults?: Partial<Task> }) {
  const update = useData((s) => s.update);
  const toggle = useData((s) => s.toggleTask);
  const openTask = useUI((s) => s.openTask);
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const [over, setOver] = useState<TaskStatus | null>(null);

  const move = (t: Task, status: TaskStatus) => {
    if (t.status === status) return;
    if (status === 'done' || t.status === 'done') toggle(t.id);
    if (status !== 'done') update('tasks', t.id, { status, completedAt: null });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
      {COLS.map((col, ci) => {
        const items = tasks.filter((t) => t.status === col.status)
          .sort((a, b) => priorityMeta(b.priority).rank - priorityMeta(a.priority).rank || (a.due ?? '9').localeCompare(b.due ?? '9'));
        return (
          <section
            key={col.status}
            onDragOver={(e) => { e.preventDefault(); setOver(col.status); }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault(); setOver(null);
              const id = e.dataTransfer.getData('text/task');
              const t = tasks.find((x) => x.id === id);
              if (t) move(t, col.status);
            }}
            className={cn('rounded-lg bg-sunken/60 border border-line p-2 min-h-[160px] transition-colors', over === col.status && 'border-accent bg-soft/50')}
            aria-label={`${col.label} column`}
          >
            <header className="flex items-center justify-between px-1.5 py-1 mb-1">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold"><span className={cn('h-2 w-2 rounded-full', col.dot)} />{col.label}<span className="text-muted font-normal num">{items.length}</span></h3>
              {col.status !== 'done' && (
                <button className="p-1 rounded text-muted hover:text-ink hover:bg-surface" aria-label={`Add task to ${col.label}`} onClick={() => openQuickAdd({ ...defaults, status: col.status })}><Plus size={15} /></button>
              )}
            </header>
            <div className="space-y-2">
              {items.map((t) => {
                const pm = priorityMeta(t.priority);
                const sd = t.subtasks.filter((s) => s.done).length;
                return (
                  <article
                    key={t.id} draggable
                    onDragStart={(e) => { e.dataTransfer.setData('text/task', t.id); e.dataTransfer.effectAllowed = 'move'; }}
                    onClick={() => openTask(t.id)}
                    className="group bg-surface border border-line rounded-md p-3 shadow-card cursor-grab active:cursor-grabbing hover:border-muted/40 transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="pt-px"><Checkbox size={16} checked={t.status === 'done'} onChange={() => toggle(t.id)} label={`Complete ${t.title}`} /></div>
                      <p className={cn('text-[13px] leading-5 flex-1 min-w-0', t.status === 'done' && 'line-through text-muted')}>{t.title}</p>
                    </div>
                    <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-2xs font-medium px-1.5 h-5 rounded" style={{ color: pm.color, background: `${pm.color}14` }}>{pm.label}</span>
                      {t.due && <span className={cn('inline-flex items-center gap-1 text-2xs text-muted', isOverdue(t) && 'text-danger')}><CalendarDays size={11} />{relDay(t.due)}</span>}
                      {t.subtasks.length > 0 && <span className="inline-flex items-center gap-1 text-2xs text-muted num"><ListChecks size={11} />{sd}/{t.subtasks.length}</span>}
                      <div className="ml-auto flex gap-0.5 md:opacity-0 group-hover:opacity-100 transition-opacity">
                        {ci > 0 && <button className="p-1 rounded text-muted hover:text-ink hover:bg-sunken" aria-label={`Move to ${COLS[ci - 1].label}`} onClick={(e) => { e.stopPropagation(); move(t, COLS[ci - 1].status); }}><ArrowLeft size={13} /></button>}
                        {ci < 2 && <button className="p-1 rounded text-muted hover:text-ink hover:bg-sunken" aria-label={`Move to ${COLS[ci + 1].label}`} onClick={(e) => { e.stopPropagation(); move(t, COLS[ci + 1].status); }}><ArrowRight size={13} /></button>}
                      </div>
                    </div>
                  </article>
                );
              })}
              {items.length === 0 && <p className="text-center text-xs text-muted py-6">Drop tasks here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
