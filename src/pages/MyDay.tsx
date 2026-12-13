import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Sun, Plus, Timer, CalendarClock, Repeat, NotebookPen, Check } from 'lucide-react';
import { useData, isOverdue } from '@/store/data';
import { useUI } from '@/store/ui';
import { usePrefs } from '@/store/prefs';
import { agendaFor } from '@/lib/agenda';
import { habitScheduled, studyMinutesOn, completedOn } from '@/lib/metrics';
import { priorityMeta } from '@/lib/meta';
import { cn, daysUntil, fmtMinutes, fmtTime, pct, relDay, todayStr, uid } from '@/lib/utils';
import { Button, Card, Checkbox, Empty, PageHeader, Progress } from '@/components/ui';
import { TaskRow } from '@/components/tasks/TaskRow';

function Reflection() {
  const today = todayStr();
  const entry = useData((s) => s.notes.find((n) => n.kind === 'journal' && n.date === today));
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const [text, setText] = useState(entry?.body ?? '');
  const [saved, setSaved] = useState(true);
  useEffect(() => { setText(entry?.body ?? ''); }, [entry?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (saved) return;
    const t = setTimeout(() => {
      const now = new Date().toISOString();
      if (entry) update('notes', entry.id, { body: text, updatedAt: now });
      else if (text.trim()) add('notes', { id: uid(), title: `Journal — ${format(new Date(), 'd MMM yyyy')}`, body: text, subjectId: null, tags: [], pinned: false, links: [], kind: 'journal', date: today, createdAt: now, updatedAt: now });
      setSaved(true);
    }, 600);
    return () => clearTimeout(t);
  }, [text, saved, entry, add, update, today]);
  return (
    <Card title="Daily reflection" icon={NotebookPen} action={<span className="text-2xs text-muted inline-flex items-center gap-1">{saved ? <><Check size={11} />Saved to journal</> : 'Saving…'}</span>}>
      <textarea
        value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }}
        placeholder="What went well today? What will you do differently tomorrow?"
        aria-label="Daily reflection"
        rows={4} className="input resize-none text-[13px]"
      />
    </Card>
  );
}

export default function MyDay() {
  const tasks = useData((s) => s.tasks);
  const sessions = useData((s) => s.sessions);
  const habits = useData((s) => s.habits);
  const profile = useData((s) => s.profile);
  const toggleHabit = useData((s) => s.toggleHabit);
  const update = useData((s) => s.update);
  const data = useData();
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const today = todayStr();

  const overdue = useMemo(() => tasks.filter(isOverdue).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '')), [tasks]);
  const todayList = useMemo(() => tasks
    .filter((t) => t.status !== 'done' && (t.due === today || (t.myDay === today && !isOverdue(t))))
    .sort((a, b) => priorityMeta(b.priority).rank - priorityMeta(a.priority).rank || (a.time ?? '99').localeCompare(b.time ?? '99')), [tasks, today]);
  const doneToday = useMemo(() => completedOn(tasks, today), [tasks, today]);
  const suggestions = useMemo(() => tasks
    .filter((t) => t.status !== 'done' && t.myDay !== today && t.due && t.due > today && daysUntil(t.due) <= 4)
    .sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '') || priorityMeta(b.priority).rank - priorityMeta(a.priority).rank)
    .slice(0, 4), [tasks, today]);
  const agenda = useMemo(() => agendaFor(data, today, { includeTasks: false }), [data, today]);
  const mins = studyMinutesOn(sessions, today);
  const target = profile.dailyStudyTargetMin;
  const hs = habits.filter((h) => habitScheduled(h, today));
  const total = overdue.length + todayList.length + doneToday.length;

  return (
    <div>
      <PageHeader
        title="My Day"
        subtitle={`${format(new Date(), 'EEEE, d MMMM')} · ${doneToday.length} of ${total} done`}
        actions={<Button variant="primary" icon={Plus} onClick={() => openQuickAdd({ due: today })}>Add to today</Button>}
      />
      {total > 0 && <Progress value={pct(doneToday.length, total)} className="mb-6" />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {overdue.length > 0 && (
            <section className="card py-1.5 px-1.5">
              <div className="flex items-center justify-between px-3 pt-2 pb-1">
                <h3 className="text-xs font-semibold text-danger">Overdue <span className="font-normal num">{overdue.length}</span></h3>
                <button className="text-xs text-muted hover:text-primary" onClick={() => overdue.forEach((t) => update('tasks', t.id, { due: today }))}>Move all to today</button>
              </div>
              <div className="divide-y divide-line/60">{overdue.map((t) => <TaskRow key={t.id} task={t} />)}</div>
            </section>
          )}
          <section className="card py-1.5 px-1.5">
            <h3 className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">Today <span className="font-normal num">{todayList.length}</span></h3>
            {todayList.length === 0 ? (
              <Empty compact icon={Sun} title={doneToday.length ? 'Everything for today is done' : 'Plan your day'} body={doneToday.length ? 'Take a break, or pull something forward from below.' : 'Add tasks due today, or pin upcoming tasks to My Day.'} />
            ) : <div className="divide-y divide-line/60">{todayList.map((t) => <TaskRow key={t.id} task={t} />)}</div>}
          </section>
          {suggestions.length > 0 && (
            <section className="card p-4">
              <h3 className="section-title mb-2">Coming up — get ahead</h3>
              <ul className="space-y-0.5 -mx-2">
                {suggestions.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-2 py-1.5 rounded-md hover:bg-sunken">
                    <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: priorityMeta(t.priority).color }} />
                    <span className="flex-1 min-w-0 text-[13px] truncate">{t.title}</span>
                    <span className="text-xs text-muted">{relDay(t.due!)}</span>
                    <Button size="sm" variant="soft" icon={Plus} onClick={() => update('tasks', t.id, { myDay: today })}>My Day</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {doneToday.length > 0 && (
            <section className="card py-1.5 px-1.5">
              <h3 className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">Completed today <span className="font-normal num">{doneToday.length}</span></h3>
              <div className="divide-y divide-line/60">{doneToday.map((t) => <TaskRow key={t.id} task={t} compact />)}</div>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <Card title="Study time" icon={Timer} action={<Link to="/focus"><Button size="sm" variant="soft">Start focus</Button></Link>}>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold num tracking-tight">{fmtMinutes(mins)}</span>
              {target > 0 && <span className="text-xs text-muted">of {fmtMinutes(target)} target</span>}
            </div>
            {target > 0 && <Progress value={pct(mins, target)} className="mt-2.5" />}
          </Card>
          <Card title="Schedule" icon={CalendarClock}>
            {agenda.length === 0 ? <p className="text-[13px] text-muted">No classes or study blocks today.</p> : (
              <ol className="space-y-2">
                {agenda.map((it) => (
                  <li key={it.key} className="flex gap-3">
                    <span className="w-[62px] shrink-0 text-xs text-muted num pt-0.5 whitespace-nowrap">{it.start ? fmtTime(it.start, h24) : 'All day'}</span>
                    <span className="w-0.5 rounded-full shrink-0" style={{ background: it.color }} />
                    <div className="min-w-0"><p className="text-[13px] truncate">{it.title}</p><p className="text-2xs text-muted">{it.sub}</p></div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Habits" icon={Repeat}>
            {hs.length === 0 ? <p className="text-[13px] text-muted">No habits scheduled today. <Link to="/habits" className="text-primary hover:underline">Create one</Link></p> : (
              <ul className="space-y-0.5 -mx-2">
                {hs.map((h) => {
                  const done = h.log.includes(today);
                  return (
                    <li key={h.id} className="flex items-center gap-3 px-2 py-1.5 rounded-md hover:bg-sunken cursor-pointer" onClick={() => toggleHabit(h.id, today)}>
                      <Checkbox checked={done} onChange={() => toggleHabit(h.id, today)} label={h.name} color={h.color} />
                      <span className={cn('text-[13px] flex-1', done && 'line-through text-muted')}>{h.name}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Reflection />
        </div>
      </div>
    </div>
  );
}
