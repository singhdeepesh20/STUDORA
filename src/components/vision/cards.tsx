import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertCircle, ArrowRight, CalendarDays, Check, Flag, ListPlus, Play, Repeat, Sun, Target } from 'lucide-react';
import type { Goal, VisionBoard } from '@/lib/types';
import { useData } from '@/store/data';
import { toast, useUI } from '@/store/ui';
import { addToToday, createGoalTask } from '@/store/vision';
import { daysLeft, goalLinks, goalProgressInfo, needsAttention, nextSteps, tokenColor, type NextStep } from '@/lib/vision';
import { cn, fromDateStr, todayStr } from '@/lib/utils';
import { Button, buttonClass } from '../ui';
import { CategoryChip, GoalProgress, StatusPill, VisionImage, goalColor } from './parts';

export function useGoalInfo(g: Goal) {
  const tasks = useData((s) => s.tasks);
  const habits = useData((s) => s.habits);
  const sessions = useData((s) => s.sessions);
  return useMemo(() => { const links = goalLinks(g, tasks, habits, sessions); return { links, info: goalProgressInfo(g, links) }; }, [g, tasks, habits, sessions]);
}

export function DaysLeft({ date, done, className }: { date: string | null; done?: boolean; className?: string }) {
  if (!date) return <span className={cn('text-muted', className)}>No target date</span>;
  const n = daysLeft(date)!;
  const label = done ? format(fromDateStr(date), 'd MMM yyyy') : n < 0 ? `${-n} day${n === -1 ? '' : 's'} past target` : n === 0 ? 'Target is today' : `${n} day${n === 1 ? '' : 's'} left`;
  return <span className={cn('inline-flex items-center gap-1', !done && n < 0 ? 'text-warn' : 'text-muted', className)}><CalendarDays size={12} />{label}</span>;
}

export function GoalCard({ g, className }: { g: Goal; className?: string }) {
  const { info } = useGoalInfo(g);
  const attention = needsAttention(g, info);
  return (
    <Link to={`/vision/goals/${g.id}`} className={cn('group card overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-pop transition-[transform,box-shadow] duration-btn ease-out focus-visible:outline-offset-2', g.status === 'archived' && 'opacity-75', className)}>
      <div className="relative h-28">
        <VisionImage image={g.cover} className="absolute inset-0 transition-transform duration-reveal ease-out group-hover:scale-[1.03]" rounded={false} />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/35 to-transparent" />
        <div className="absolute left-3 top-3"><StatusPill status={g.status} className="bg-surface/92 backdrop-blur-sm" /></div>
        {attention && <span className="absolute right-3 top-3 inline-flex items-center gap-1 h-5 px-2 rounded-full bg-surface/92 text-warn text-[11px] font-medium"><AlertCircle size={11} />Needs attention</span>}
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <CategoryChip category={g.category} />
        <h3 className="text-[15px] font-semibold leading-snug mt-1.5 line-clamp-2">{g.title}</h3>
        {g.motivation && <p className="text-xs text-muted mt-1 line-clamp-2">{g.motivation}</p>}
        <div className="mt-auto pt-4 space-y-2.5">
          <GoalProgress info={info} color={goalColor(g)} compact />
          <div className="flex items-center justify-between text-[11.5px]">
            <DaysLeft date={g.deadline} done={g.status === 'completed'} />
            {g.milestones.length > 0 && <span className="text-muted num">{g.milestones.filter((m) => m.done).length}/{g.milestones.length} milestones</span>}
          </div>
        </div>
      </div>
    </Link>
  );
}

export function BoardCard({ b }: { b: VisionBoard }) {
  const imgs = b.items.filter((i) => i.type === 'image' && i.image).slice(0, 3);
  return (
    <Link to={`/vision/boards/${b.id}`} className={cn('group card overflow-hidden block hover:-translate-y-0.5 hover:shadow-pop transition-[transform,box-shadow] duration-btn', b.archived && 'opacity-70')}>
      <div className="relative h-36 grid grid-cols-3 grid-rows-2 gap-0.5 bg-line">
        <VisionImage image={b.cover ?? imgs[0]?.image ?? null} className={cn(imgs.length > 1 ? 'col-span-2 row-span-2' : 'col-span-3 row-span-2')} rounded={false} />
        {imgs.length > 1 && imgs.slice(b.cover ? 0 : 1, b.cover ? 2 : 3).map((i) => <VisionImage key={i.id} image={i.image} rounded={false} />)}
        <span className="absolute left-0 inset-y-0 w-1" style={{ background: tokenColor(b.color) }} />
      </div>
      <div className="p-4">
        <h3 className="text-[15px] font-semibold flex items-center gap-2">{b.name}{b.archived && <span className="text-[11px] font-normal text-muted">Archived</span>}</h3>
        {b.description && <p className="text-xs text-muted mt-0.5 line-clamp-1">{b.description}</p>}
        <p className="text-[11.5px] text-muted mt-2 num">{b.items.length} item{b.items.length === 1 ? '' : 's'} · {b.items.filter((i) => i.type === 'goal').length} goals</p>
      </div>
    </Link>
  );
}

/* Your Next Step ----------------------------------------------------------- */

function StepIcon({ s }: { s: NextStep }) {
  const I = s.kind === 'task' ? Target : s.kind === 'milestone' ? Flag : s.kind === 'habit' ? Repeat : CalendarDays;
  return <span className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: tokenColor(goalColor(s.goal), 0.14), color: tokenColor(goalColor(s.goal)) }}><I size={15} /></span>;
}

export function NextSteps({ goals, limit = 4, empty }: { goals: Goal[]; limit?: number; empty?: React.ReactNode }) {
  const tasks = useData((s) => s.tasks);
  const habits = useData((s) => s.habits);
  const toggleHabit = useData((s) => s.toggleHabit);
  const remove = useData((s) => s.remove);
  const openTask = useUI((s) => s.openTask);
  const steps = useMemo(() => nextSteps(goals, tasks, habits, limit), [goals, tasks, habits, limit]);
  const today = todayStr();
  if (!steps.length) return <>{empty ?? null}</>;
  return (
    <ul className="divide-y divide-line">
      {steps.map((s) => (
        <li key={s.id} className="flex flex-col sm:flex-row sm:items-center gap-3 py-3 first:pt-0 last:pb-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <StepIcon s={s} />
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium leading-snug">
                {s.kind === 'task' ? s.task.title : s.kind === 'milestone' ? `Plan the next step for “${s.milestone.title}”` : s.kind === 'habit' ? s.habit.name : `Review “${s.goal.title}”`}
              </p>
              <p className="text-xs text-muted mt-0.5"><Link to={`/vision/goals/${s.goal.id}`} className="hover:text-ink hover:underline">{s.goal.title}</Link> · {s.reason}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 pl-11 sm:pl-0 shrink-0">
            {s.kind === 'task' && (<>
              {s.task.myDay !== today && <Button size="sm" variant="soft" icon={Sun} onClick={() => { addToToday(s.task.id); toast('Added to My Day', { tone: 'success' }); }}>Add to today</Button>}
              {s.task.myDay === today && <span className="text-xs text-success inline-flex items-center gap-1 mr-1"><Check size={12} />On today</span>}
              <Link to={`/focus?task=${s.task.id}`} className={buttonClass('ghost', 'sm')} aria-label={`Focus on ${s.task.title}`}><Play size={13} />Focus</Link>
              <Button size="sm" variant="ghost" onClick={() => openTask(s.task.id)}>Open</Button>
            </>)}
            {s.kind === 'milestone' && (
              <Button size="sm" variant="soft" icon={ListPlus} onClick={() => {
                const t = createGoalTask(s.goal.id, `Work on: ${s.milestone.title}`, { milestoneId: s.milestone.id, myDay: today });
                toast('Task added to today', { tone: 'success', action: { label: 'Undo', run: () => remove('tasks', t.id) } });
              }}>Add to planner</Button>
            )}
            {s.kind === 'habit' && <Button size="sm" variant="soft" icon={Check} onClick={() => { toggleHabit(s.habit.id, today); toast(`${s.habit.name} — checked in`, { tone: 'success' }); }}>Check in</Button>}
            {s.kind === 'deadline' && <Link to={`/vision/goals/${s.goal.id}`} className={buttonClass('soft', 'sm')}>Review<ArrowRight size={13} /></Link>}
          </div>
        </li>
      ))}
    </ul>
  );
}
