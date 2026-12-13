import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays, format, parseISO } from 'date-fns';
import { Flag } from 'lucide-react';
import type { Goal, GoalMilestone } from '@/lib/types';
import { useData } from '@/store/data';
import { toggleMilestone } from '@/store/vision';
import { tokenColor, whenLabel } from '@/lib/vision';
import { cn, toDateStr, todayStr } from '@/lib/utils';
import { Checkbox, Empty, Segmented } from '@/components/ui';
import { VisionHeader, goalColor } from '@/components/vision/parts';

type Row = { g: Goal; m: GoalMilestone };
export default function VisionMilestones() {
  const goals = useData((s) => s.goals);
  const tasks = useData((s) => s.tasks);
  const [show, setShow] = useState<'open' | 'done'>('open');
  const groups = useMemo(() => {
    const today = todayStr(), week = toDateStr(addDays(new Date(), 7)), month = toDateStr(addDays(new Date(), 30));
    const rows: Row[] = goals.filter((g) => g.status !== 'archived').flatMap((g) => g.milestones.map((m) => ({ g, m })));
    if (show === 'done') {
      const done = rows.filter((r) => r.m.done).sort((a, b) => (b.m.completedAt ?? '').localeCompare(a.m.completedAt ?? ''));
      const by = new Map<string, Row[]>();
      for (const r of done) { const k = r.m.completedAt ? format(parseISO(r.m.completedAt), 'MMMM yyyy') : 'Earlier'; by.set(k, [...(by.get(k) ?? []), r]); }
      return [...by.entries()].map(([title, list]) => ({ title, list, tone: '' }));
    }
    const open = rows.filter((r) => !r.m.done).sort((a, b) => (a.m.date ?? '9999').localeCompare(b.m.date ?? '9999'));
    return [
      { title: 'Past their planned date', tone: 'warn', list: open.filter((r) => r.m.date && r.m.date < today) },
      { title: 'This week', tone: '', list: open.filter((r) => r.m.date && r.m.date >= today && r.m.date <= week) },
      { title: 'Next 30 days', tone: '', list: open.filter((r) => r.m.date && r.m.date > week && r.m.date <= month) },
      { title: 'Later', tone: '', list: open.filter((r) => r.m.date && r.m.date > month) },
      { title: 'No date yet', tone: '', list: open.filter((r) => !r.m.date) },
    ].filter((x) => x.list.length);
  }, [goals, show]);
  const total = goals.reduce((a, g) => a + g.milestones.length, 0);
  const doneN = goals.reduce((a, g) => a + g.milestones.filter((m) => m.done).length, 0);

  return (
    <div>
      <VisionHeader title="Milestones" subtitle={total ? `${doneN} of ${total} milestones complete across your goals` : 'Checkpoints on the way to every goal'} />
      <Segmented size="sm" className="mb-5" value={show} onChange={setShow} options={[{ value: 'open', label: 'Open' }, { value: 'done', label: `Completed ${doneN}` }]} />
      {groups.length === 0 ? (
        <div className="card"><Empty icon={Flag} title={show === 'open' ? 'No open milestones' : 'No completed milestones yet'} body={show === 'open' ? 'Add milestones from any goal to see them here.' : 'They’ll collect here as you tick them off.'} action={<Link to="/vision/goals" className="text-[13px] text-primary hover:underline">Go to My Goals</Link>} /></div>
      ) : (
        <div className="space-y-6">
          {groups.map((grp) => (
            <section key={grp.title}>
              <h2 className={cn('text-[13px] font-semibold mb-2 flex items-center gap-2', grp.tone === 'warn' && 'text-warn')}>{grp.title}<span className="text-muted font-normal num">{grp.list.length}</span></h2>
              {grp.tone === 'warn' && <p className="text-xs text-muted -mt-1 mb-2">Plans change — move the date, plan a task, or let it go. No pressure.</p>}
              <ul className="card divide-y divide-line">
                {grp.list.map(({ g, m }) => {
                  const mt = tasks.filter((t) => t.milestoneId === m.id);
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                      <Checkbox checked={m.done} onChange={() => toggleMilestone(g.id, m.id)} label={m.title} size={18} color={tokenColor(goalColor(g))} />
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-[13.5px] font-medium truncate', m.done && 'line-through text-muted')}>{m.title}</p>
                        <Link to={`/vision/goals/${g.id}`} className="text-xs text-muted hover:underline inline-flex items-center gap-1.5 max-w-full">
                          <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: tokenColor(goalColor(g)) }} /><span className="truncate">{g.title}</span>
                        </Link>
                      </div>
                      {mt.length > 0 && <span className="text-xs text-muted num hidden sm:inline">{mt.filter((t) => t.status === 'done').length}/{mt.length} tasks</span>}
                      <span className="text-xs text-muted whitespace-nowrap w-24 text-right">
                        {m.done && m.completedAt ? format(parseISO(m.completedAt), 'd MMM') : m.date ? whenLabel(m.date) : '—'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
