import { useMemo, useState } from 'react';
import { format, parseISO, subDays, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { BarChart3, CheckSquare, Clock, Timer, Repeat, Target, TrendingUp, Lightbulb } from 'lucide-react';
import { useData } from '@/store/data';
import { completedOn, habitScheduled, lastNDays, productivityScore, sessionDay, isCounted, studyMinutesBetween, studyMinutesOn } from '@/lib/metrics';
import { allCategories, goalLinks, goalProgressInfo } from '@/lib/vision';
import { fmtMinutes, fromDateStr, hours1, pct, toDateStr } from '@/lib/utils';
import { Card, Empty, PageHeader, Segmented, Progress } from '@/components/ui';
import { Bars, Lines, Donut } from '@/components/charts';

type Range = '7' | '30' | '90';

export default function Analytics() {
  const data = useData();
  const { tasks, sessions, habits, subjects, goals, profile } = data;
  const [range, setRange] = useState<Range>('30');
  const n = Number(range);
  const days = useMemo(() => lastNDays(n), [n]);
  const from = days[0];
  const to = days[days.length - 1];
  const label = (d: string) => format(fromDateStr(d), n <= 7 ? 'EEE' : 'd MMM');

  const daily = useMemo(() => days.map((d) => {
    const hs = habits.filter((h) => habitScheduled(h, d));
    const hd = hs.filter((h) => h.log.includes(d)).length;
    return {
      d, label: label(d),
      tasks: completedOn(tasks, d).length,
      minutes: studyMinutesOn(sessions, d),
      hours: hours1(studyMinutesOn(sessions, d)),
      focus: sessions.filter((s) => s.source === 'timer' && isCounted(s) && sessionDay(s) === d).length,
      habit: hs.length ? Math.round((hd / hs.length) * 100) : null,
      score: productivityScore({ tasks, sessions, habits, profile }, d).score,
    };
  }), [days, tasks, sessions, habits, profile]); // eslint-disable-line react-hooks/exhaustive-deps

  const totals = useMemo(() => {
    const t = daily.reduce((a, x) => a + x.tasks, 0);
    const m = daily.reduce((a, x) => a + x.minutes, 0);
    const f = daily.reduce((a, x) => a + x.focus, 0);
    const hv = daily.filter((x) => x.habit !== null);
    const habitAvg = hv.length ? Math.round(hv.reduce((a, x) => a + (x.habit ?? 0), 0) / hv.length) : null;
    const activeDays = daily.filter((x) => x.minutes > 0 || x.tasks > 0).length;
    const due = tasks.filter((x) => x.due && x.due >= from && x.due <= to);
    const onTime = due.filter((x) => x.status === 'done' && x.completedAt && toDateStr(parseISO(x.completedAt)) <= x.due!).length;
    return { t, m, f, habitAvg, activeDays, dueCount: due.length, onTime };
  }, [daily, tasks, from, to]);

  const bySubject = useMemo(() => {
    const m = new Map<string, number>();
    // Sessions from deleted subjects fold into “General” so it appears once.
    const known = new Set(subjects.map((x) => x.id));
    sessions.forEach((s) => { const d = sessionDay(s); if (isCounted(s) && d >= from && d <= to) { const k = s.subjectId && known.has(s.subjectId) ? s.subjectId : '_'; m.set(k, (m.get(k) ?? 0) + s.minutes); } });
    return [...m.entries()].map(([id, v]) => {
      const s = subjects.find((x) => x.id === id);
      return { id, name: s?.name ?? 'General', value: v, color: s?.color ?? 'rgb(var(--faint))' };
    }).sort((a, b) => b.value - a.value);
  }, [sessions, subjects, from, to]);

  const weekday = useMemo(() => {
    const arr = Array.from({ length: 7 }, (_, i) => ({ i, minutes: 0, tasks: 0, days: 0 }));
    daily.forEach((x) => { const w = fromDateStr(x.d).getDay(); arr[w].minutes += x.minutes; arr[w].tasks += x.tasks; arr[w].days++; });
    return arr.map((a) => ({ ...a, avg: a.days ? a.minutes / a.days : 0, name: format(new Date(2024, 0, 7 + a.i), 'EEE') }));
  }, [daily]);
  const bestDay = [...weekday].sort((a, b) => b.avg - a.avg)[0];

  const monthly = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = subMonths(new Date(), 5 - i);
    const a = toDateStr(startOfMonth(m)), b = toDateStr(endOfMonth(m));
    return {
      m: format(m, 'MMM'),
      tasks: tasks.filter((t) => t.completedAt && (() => { const d = toDateStr(parseISO(t.completedAt)); return d >= a && d <= b; })()).length,
      hours: hours1(sessions.reduce((acc, s) => { const d = sessionDay(s); return isCounted(s) && d >= a && d <= b ? acc + s.minutes : acc; }, 0)),
    };
  }), [tasks, sessions]);

  const goalStats = useMemo(() => {
    const live = goals.filter((g) => g.status !== 'archived');
    const done = live.filter((g) => g.status === 'completed').length;
    // Average of each goal's own progress (whatever method that goal uses); goals with nothing to measure yet are left out.
    const byArea = allCategories(live).map((c) => {
      const gs = live.filter((g) => g.category === c.id);
      const vals = gs.map((g) => goalProgressInfo(g, goalLinks(g, tasks, habits, sessions))).filter((i) => !i.empty).map((i) => i.value);
      return { name: c.label, count: gs.length, avg: vals.length ? Math.round(vals.reduce((a, v) => a + v, 0) / vals.length) : 0 };
    }).filter((x) => x.count);
    return { done, total: live.length, byArea };
  }, [goals, tasks, habits, sessions]);

  const hasAny = tasks.length || sessions.length || habits.length;
  const prevMinutes = useMemo(() => {
    const start = toDateStr(subDays(fromDateStr(from), n));
    const end = toDateStr(subDays(fromDateStr(from), 1));
    return studyMinutesBetween(sessions, start, end);
  }, [n, from, sessions]);
  const delta = prevMinutes ? Math.round(((totals.m - prevMinutes) / prevMinutes) * 100) : null;

  const kpis = [
    { icon: CheckSquare, label: 'Tasks completed', value: totals.t, sub: totals.dueCount ? `${pct(totals.onTime, totals.dueCount)}% of ${totals.dueCount} due on time` : 'No due dates in range' },
    { icon: Clock, label: 'Study time', value: `${hours1(totals.m)}h`, sub: delta === null ? `${fmtMinutes(totals.m / n)} per day` : `${delta >= 0 ? '+' : ''}${delta}% vs previous ${n} days` },
    { icon: Timer, label: 'Focus sessions', value: totals.f, sub: `${totals.activeDays} active days of ${n}` },
    { icon: Repeat, label: 'Habit consistency', value: totals.habitAvg === null ? '—' : `${totals.habitAvg}%`, sub: 'of scheduled check-ins' },
  ];

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Calculated only from what you’ve logged — nothing estimated or invented"
        actions={<Segmented value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />} />
      {!hasAny ? (
        <div className="card"><Empty icon={BarChart3} title="Not enough activity yet" body="Complete tasks, run focus sessions and check off habits — your trends will appear here." /></div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k) => (
              <div key={k.label} className="card p-4">
                <p className="text-xs text-muted flex items-center gap-1.5"><k.icon size={13} />{k.label}</p>
                <p className="text-2xl font-semibold num tracking-tight mt-1">{k.value}</p>
                <p className="text-2xs text-muted mt-0.5">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Daily task completion" icon={CheckSquare}>
              <Bars data={daily} x="label" series={[{ key: 'tasks', label: 'Tasks completed', color: 'rgb(var(--primary))' }]} />
            </Card>
            <Card title="Study hours" icon={Clock}>
              <Lines area data={daily} x="label" series={[{ key: 'hours', label: 'Hours', color: 'rgb(var(--accent))', fmt: (v) => `${v}h` }]} />
            </Card>
            <Card title="Productivity score trend" icon={TrendingUp} action={<span className="text-2xs text-muted">Tasks 45% · Study 35% · Habits 20%</span>}>
              <Lines data={daily} x="label" yDomain={[0, 100]} series={[{ key: 'score', label: 'Score', color: 'rgb(var(--primary))' }]} />
            </Card>
            <Card title="Habit consistency" icon={Repeat}>
              {daily.every((x) => x.habit === null) ? <Empty compact icon={Repeat} title="No habits scheduled in this range" /> :
                <Lines area data={daily.map((x) => ({ ...x, habit: x.habit ?? undefined }))} x="label" yDomain={[0, 100]} yFmt={(v) => `${v}%`} series={[{ key: 'habit', label: 'Completed', color: 'rgb(var(--chart-5))', fmt: (v) => `${v}%` }]} />}
            </Card>
            <Card title="Focus sessions" icon={Timer}>
              <Bars data={daily} x="label" series={[{ key: 'focus', label: 'Sessions', color: 'rgb(var(--info))' }]} />
            </Card>
            <Card title="Study by subject" icon={Clock}>
              {bySubject.length === 0 ? <Empty compact icon={Clock} title="No study time in this range" /> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <Donut data={bySubject} height={200} fmt={(v) => fmtMinutes(v)} center={<div className="text-center"><p className="text-2xs text-muted">Total</p><p className="text-sm font-semibold num">{hours1(totals.m)}h</p></div>} />
                  <ul className="space-y-2">
                    {bySubject.map((s) => (
                      <li key={s.id} className="text-[13px]">
                        <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: s.color }} /><span className="flex-1 truncate">{s.name}</span><span className="num text-muted text-xs">{fmtMinutes(s.value)}</span></div>
                        <Progress size="sm" value={pct(s.value, totals.m)} color={s.color} className="mt-1" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Monthly productivity" icon={BarChart3} className="lg:col-span-2">
              <Bars data={monthly} x="m" height={240} series={[
                { key: 'tasks', label: 'Tasks completed', color: 'rgb(var(--primary))' },
                { key: 'hours', label: 'Study hours', color: 'rgb(var(--accent))', axis: 'right', fmt: (v) => `${v}h` },
              ]} />
            </Card>
            <div className="space-y-4">
              <Card title="Goals" icon={Target}>
                {goalStats.total === 0 ? <p className="text-[13px] text-muted">No goals yet.</p> : (
                  <>
                    <p className="text-2xl font-semibold num">{goalStats.done}<span className="text-sm text-muted font-normal"> / {goalStats.total} completed</span></p>
                    <ul className="mt-3 space-y-2.5">
                      {goalStats.byArea.map((a) => (
                        <li key={a.name}><div className="flex justify-between text-xs mb-1"><span>{a.name} <span className="text-muted">({a.count})</span></span><span className="num text-muted">{a.avg}% avg</span></div><Progress size="sm" value={a.avg} /></li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>
              <Card title="Insights" icon={Lightbulb}>
                <ul className="space-y-2 text-[13px] text-muted leading-relaxed">
                  {bestDay && bestDay.avg > 0 && <li>You study most on <b className="text-ink">{format(new Date(2024, 0, 7 + bestDay.i), 'EEEE')}s</b> — about {fmtMinutes(bestDay.avg)} on average.</li>}
                  {bySubject[0] && <li><b className="text-ink">{bySubject[0].name}</b> took {pct(bySubject[0].value, totals.m)}% of your study time.</li>}
                  {bySubject.length > 1 && subjects.length > bySubject.filter((s) => s.name !== 'General').length && <li>{subjects.length - bySubject.filter((s) => s.name !== 'General').length} subject(s) had no study time in this range.</li>}
                  {totals.activeDays > 0 && <li>You were active on {totals.activeDays} of the last {n} days.</li>}
                  {totals.m === 0 && totals.t === 0 && <li>No activity in this range yet.</li>}
                </ul>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
