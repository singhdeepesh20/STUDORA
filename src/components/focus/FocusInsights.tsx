import { useMemo, useState } from 'react';
import { addDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { isCounted, lastNDays, sessionDay } from '@/lib/metrics';
import { focusByDay, goalPct, rangeStats, weekdayName } from '@/lib/focus';
import { cn, fmtMinutes, fmtTime, fromDateStr, hours1, toDateStr, todayStr } from '@/lib/utils';
import { Bars, Donut, Lines } from '../charts';
import { Empty, Progress, Segmented, SectionHeader } from '../ui';
import { FocusHeatmap } from './FocusHeatmap';
import { BarChart3 } from 'lucide-react';

type Range = 'today' | 'week' | 'month';

function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0 p-4">
      <p className="text-xs text-muted truncate">{label}</p>
      <p className="text-[20px] leading-7 font-semibold num mt-1 truncate">{value}</p>
      {sub && <div className="text-2xs text-muted mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

function Overview() {
  const sessions = useData((s) => s.sessions);
  const tasks = useData((s) => s.tasks);
  const subjects = useData((s) => s.subjects);
  const goal = useData((s) => s.profile.dailyFocusTargetMin);
  const ws = usePrefs((s) => s.weekStartsOn);
  const [range, setRange] = useState<Range>('today');
  const today = todayStr();
  const now = new Date();
  const subjName = (id: string | null | undefined) => (id === undefined ? '—' : subjects.find((s) => s.id === id)?.name ?? 'General');

  const kpis = useMemo(() => {
    if (range === 'today') {
      const r = rangeStats(sessions, tasks, today, today);
      return [
        { label: 'Focus time', value: fmtMinutes(r.minutes) },
        { label: 'Completed sessions', value: r.sessions },
        { label: 'Tasks completed', value: r.tasksCompleted },
        { label: 'Average session', value: r.sessions ? fmtMinutes(r.avgSession) : '—' },
        { label: 'Daily goal', value: goal ? fmtMinutes(goal) : '—', sub: goal ? <Progress size="sm" value={goalPct(r.minutes, goal)} className="mt-1.5" /> : 'Not set' },
        { label: 'Goal progress', value: goal ? `${goalPct(r.minutes, goal)}%` : '—', sub: goal && r.minutes >= goal ? 'Reached' : undefined },
      ];
    }
    if (range === 'week') {
      const from = toDateStr(startOfWeek(now, { weekStartsOn: ws }));
      const r = rangeStats(sessions, tasks, from, toDateStr(endOfWeek(now, { weekStartsOn: ws })));
      return [
        { label: 'Focus hours', value: hours1(r.minutes) },
        { label: 'Focus sessions', value: r.sessions },
        { label: 'Tasks completed', value: r.tasksCompleted },
        { label: 'Daily average', value: fmtMinutes(r.dailyAvg), sub: `over ${r.days} day${r.days === 1 ? '' : 's'}` },
        { label: 'Most productive day', value: r.bestDay ? weekdayName(r.bestDay.day) : '—', sub: r.bestDay ? fmtMinutes(r.bestDay.minutes) : undefined },
        { label: 'Most studied subject', value: r.minutes ? subjName(r.topSubjectId) : '—', sub: r.minutes ? fmtMinutes(r.topSubjectMin) : undefined },
      ];
    }
    const from = toDateStr(startOfMonth(now));
    const r = rangeStats(sessions, tasks, from, toDateStr(endOfMonth(now)));
    // Trend: same number of elapsed days in the previous month.
    const prevStart = startOfMonth(subMonths(now, 1));
    const prev = rangeStats(sessions, tasks, toDateStr(prevStart), toDateStr(addDays(prevStart, r.days - 1)));
    const trend = prev.minutes ? Math.round(((r.minutes - prev.minutes) / prev.minutes) * 100) : null;
    return [
      { label: 'Focus hours', value: hours1(r.minutes) },
      { label: 'Tasks completed', value: r.tasksCompleted },
      { label: 'Active study days', value: r.activeDays, sub: `of ${r.days} so far` },
      { label: 'Average daily focus', value: fmtMinutes(r.dailyAvg) },
      { label: 'Focus sessions', value: r.sessions },
      { label: 'Trend', value: trend === null ? '—' : `${trend >= 0 ? '+' : ''}${trend}%`, sub: trend === null ? 'No data last month' : `vs first ${r.days} days of ${format(prevStart, 'MMMM')}` },
    ];
  }, [range, sessions, tasks, goal, ws, today]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="card">
      <SectionHeader title="Overview" action={<Segmented size="sm" value={range} onChange={setRange} options={[{ value: 'today', label: 'Today' }, { value: 'week', label: 'This week' }, { value: 'month', label: 'This month' }]} />} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-t border-line [&>*]:border-line [&>*]:border-b sm:[&>*]:border-r lg:[&>*]:border-b-0 lg:[&>*:last-child]:border-r-0">
        {kpis.map((k) => <Kpi key={k.label} {...k} />)}
      </div>
    </section>
  );
}

function Timeline() {
  const sessions = useData((s) => s.sessions);
  const subjects = useData((s) => s.subjects);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const days = lastNDays(7).reverse();
  const items = useMemo(() => sessions.filter((s) => days.includes(sessionDay(s))), [sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const frac = (iso: string) => { const d = parseISO(iso); return (d.getHours() * 60 + d.getMinutes()) / 1440; };
  return (
    <section className="card">
      <SectionHeader title="Session timeline · last 7 days" />
      <div className="px-4 pb-4">
        <div className="grid grid-cols-[52px_1fr] text-[10.5px] text-muted mb-1">
          <span />
          <div className="relative h-3">{[0, 6, 12, 18].map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: `${(h / 24) * 100}%` }}>{fmtTime(`${h}:00`, h24)}</span>)}</div>
        </div>
        <div className="space-y-1.5">
          {days.map((d) => (
            <div key={d} className="grid grid-cols-[52px_1fr] items-center">
              <span className={cn('text-xs', d === todayStr() ? 'text-primary font-medium' : 'text-muted')}>{d === todayStr() ? 'Today' : format(fromDateStr(d), 'EEE d')}</span>
              <div className="relative h-5 rounded bg-sunken/70">
                {[6, 12, 18].map((h) => <span key={h} className="absolute top-0 bottom-0 w-px bg-line" style={{ left: `${(h / 24) * 100}%` }} />)}
                {items.filter((s) => sessionDay(s) === d).map((s) => {
                  const subj = subjects.find((x) => x.id === s.subjectId);
                  const left = frac(s.start) * 100;
                  const width = Math.max(0.6, (s.minutes / 1440) * 100);
                  return (
                    <span key={s.id} title={`${s.taskTitle || subj?.name || 'General'} · ${fmtMinutes(s.minutes)}${s.status === 'cancelled' ? ' (cancelled)' : ''}`}
                      className={cn('absolute top-1 bottom-1 rounded-sm', s.status === 'cancelled' && 'opacity-35')}
                      style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, background: subj?.color ?? 'rgb(var(--accent))' }} />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function FocusInsights() {
  const sessions = useData((s) => s.sessions);
  const tasks = useData((s) => s.tasks);
  const subjects = useData((s) => s.subjects);
  const ws = usePrefs((s) => s.weekStartsOn);
  const [span, setSpan] = useState<'7' | '30'>('30');
  const [taskMode, setTaskMode] = useState<'daily' | 'weekly'>('daily');
  const byDay = useMemo(() => focusByDay(sessions), [sessions]);

  const daily = useMemo(() => lastNDays(Number(span)).map((d) => ({ label: format(fromDateStr(d), span === '7' ? 'EEE' : 'd MMM'), minutes: Math.round(byDay.get(d)?.minutes ?? 0) })), [span, byDay]);

  const completion = useMemo(() => {
    const today = todayStr();
    const doneOn = (t: (typeof tasks)[number]) => (t.completedAt ? toDateStr(parseISO(t.completedAt)) : null);
    const bucket = (from: string, to: string, label: string) => ({
      label,
      completed: tasks.filter((t) => { const d = doneOn(t); return d && d >= from && d <= to; }).length,
      // Pending: due in this period and not completed by the end of it.
      pending: tasks.filter((t) => t.due && t.due >= from && t.due <= to && t.due <= today && (!doneOn(t) || doneOn(t)! > to)).length,
    });
    if (taskMode === 'daily') return lastNDays(14).map((d) => bucket(d, d, format(fromDateStr(d), 'd MMM')));
    return Array.from({ length: 8 }, (_, i) => {
      const s = startOfWeek(subWeeks(new Date(), 7 - i), { weekStartsOn: ws });
      return bucket(toDateStr(s), toDateStr(endOfWeek(s, { weekStartsOn: ws })), format(s, 'd MMM'));
    });
  }, [tasks, taskMode, ws]);

  const bySubject = useMemo(() => {
    const from = toDateStr(subDays(new Date(), 29));
    const m = new Map<string, number>();
    // Sessions from deleted subjects fold into “General” so it appears once.
    const known = new Set(subjects.map((x) => x.id));
    sessions.forEach((s) => { if (isCounted(s) && sessionDay(s) >= from) { const k = s.subjectId && known.has(s.subjectId) ? s.subjectId : '_'; m.set(k, (m.get(k) ?? 0) + s.minutes); } });
    return [...m.entries()].map(([id, v]) => { const s = subjects.find((x) => x.id === id); return { id, name: s?.name ?? 'General', value: Math.round(v), color: s?.color ?? 'rgb(var(--faint))' }; }).sort((a, b) => b.value - a.value);
  }, [sessions, subjects]);
  const subjTotal = bySubject.reduce((a, s) => a + s.value, 0);

  const weekdays = useMemo(() => {
    // Average focus hours per weekday across the last 8 weeks.
    const days = lastNDays(56);
    const acc = Array.from({ length: 7 }, () => 0);
    days.forEach((d) => { acc[fromDateStr(d).getDay()] += byDay.get(d)?.minutes ?? 0; });
    return Array.from({ length: 7 }, (_, i) => { const wd = (i + ws) % 7; return { label: format(addDays(startOfWeek(new Date(), { weekStartsOn: 0 }), wd), 'EEE'), hours: Math.round((acc[wd] / 8 / 60) * 10) / 10 }; });
  }, [byDay, ws]);

  const hasAny = sessions.some(isCounted);

  return (
    <div className="space-y-6">
      <Overview />
      <FocusHeatmap />
      {!hasAny ? (
        <div className="card"><Empty icon={BarChart3} title="Charts appear after your first session" body="Complete a focus session and your trends will show up here — calculated only from what you log." /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="card">
            <SectionHeader title="Daily focus time" action={<Segmented size="sm" value={span} onChange={setSpan} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} />} />
            <div className="px-2 pb-4"><Lines area data={daily} x="label" height={220} series={[{ key: 'minutes', label: 'Focus', color: 'rgb(var(--accent))', fmt: (v) => fmtMinutes(v) }]} /></div>
          </section>
          <section className="card">
            <SectionHeader title="Task completion" action={<Segmented size="sm" value={taskMode} onChange={setTaskMode} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]} />} />
            <div className="px-2 pb-4"><Bars data={completion} x="label" height={220} stacked series={[
              { key: 'completed', label: 'Completed', color: 'rgb(var(--primary))' },
              { key: 'pending', label: 'Still pending', color: 'rgb(var(--heat-2))' },
            ]} /></div>
          </section>
          <section className="card">
            <SectionHeader title="Focus by subject · last 30 days" />
            <div className="px-4 pb-4">
              {bySubject.length === 0 ? <p className="text-[13px] text-muted py-8 text-center">No focus in the last 30 days.</p> : (
                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-5 items-center">
                  <Donut data={bySubject} height={180} fmt={(v) => fmtMinutes(v)} center={<div className="text-center"><p className="text-2xs text-muted">Total</p><p className="text-sm font-semibold num">{hours1(subjTotal)}h</p></div>} />
                  <ul className="space-y-2.5">
                    {bySubject.map((s) => (
                      <li key={s.id} className="text-[13px]">
                        <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: s.color }} /><span className="flex-1 truncate">{s.name}</span><span className="text-xs text-muted num">{fmtMinutes(s.value)} · {Math.round((s.value / subjTotal) * 100)}%</span></div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
          <section className="card">
            <SectionHeader title="Weekly rhythm" action={<span className="text-2xs text-muted">Avg hours per weekday · last 8 weeks</span>} />
            <div className="px-2 pb-4"><Bars data={weekdays} x="label" height={220} series={[{ key: 'hours', label: 'Avg focus', color: 'rgb(var(--primary))', fmt: (v) => `${v}h` }]} /></div>
          </section>
          <div className="lg:col-span-2"><Timeline /></div>
        </div>
      )}
    </div>
  );
}
