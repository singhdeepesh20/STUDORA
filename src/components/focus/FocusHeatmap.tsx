import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { parseISO } from 'date-fns';
import { isCounted, sessionDay } from '@/lib/metrics';
import { CountUp } from '@/lib/motion';
import { addDays, format, startOfWeek, subDays } from 'date-fns';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { focusByDay, heatLevel, streaks, tasksCompletedByDay } from '@/lib/focus';
import { cn, fmtMinutes, fmtTime, fromDateStr, hours1, toDateStr, todayStr } from '@/lib/utils';

const GAP = 3;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const heat = (n: number) => `rgb(var(--heat-${n}))`;

export function FocusHeatmap() {
  const sessions = useData((s) => s.sessions);
  const tasks = useData((s) => s.tasks);
  const ws = usePrefs((s) => s.weekStartsOn);
  const scroller = useRef<HTMLDivElement>(null);
  const [CELL, setCell] = useState(11);
  const STEP = CELL + GAP;
  const [hover, setHover] = useState<{ d: string; x: number; y: number } | null>(null);
  // Tooltip stays mounted and glides between cells; `tipShown` only toggles its opacity.
  const [tip, setTip] = useState<{ d: string; x: number; y: number }>({ d: todayStr(), x: 0, y: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const subjects = useData((s) => s.subjects);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const today = todayStr();

  const byDay = useMemo(() => focusByDay(sessions), [sessions]);
  const doneByDay = useMemo(() => tasksCompletedByDay(tasks), [tasks]);
  const st = useMemo(() => streaks(byDay, today), [byDay, today]);

  const { weeks, months } = useMemo(() => {
    const first = startOfWeek(subDays(fromDateStr(today), 364), { weekStartsOn: ws });
    const out: string[][] = [];
    for (let d = first; toDateStr(d) <= today; d = addDays(d, 7)) out.push(Array.from({ length: 7 }, (_, i) => toDateStr(addDays(d, i))));
    const ms: { col: number; label: string }[] = [];
    out.forEach((w, i) => {
      const firstOfMonth = w.find((d) => d.endsWith('-01'));
      if (firstOfMonth && i > 0) ms.push({ col: i, label: format(fromDateStr(firstOfMonth), 'MMM') });
    });
    return { weeks: out, months: ms };
  }, [today, ws]);

  const rangeStart = toDateStr(subDays(fromDateStr(today), 364));
  const yearMinutes = useMemo(() => [...byDay.entries()].filter(([d]) => d >= rangeStart && d <= today).reduce((a, [, v]) => a + v.minutes, 0), [byDay, rangeStart, today]);

  // Size cells to fill the available width (min 10px — below that it scrolls horizontally, e.g. on phones).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const fit = () => {
      const avail = el.clientWidth - 32; // weekday label column
      setCell(Math.max(10, Math.min(16, Math.floor((avail - (weeks.length - 1) * GAP) / weeks.length))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [weeks.length]);
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth; }, [weeks.length, CELL]);

  const show = (d: string, el: HTMLElement) => {
    const box = scroller.current?.parentElement?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!box) return;
    const x = Math.max(96, Math.min(r.left - box.left + r.width / 2, box.width - 96));
    const next = { d, x, y: r.top - box.top };
    setHover(next);
    setTip(next);
  };
  const info = { stat: byDay.get(tip.d), done: doneByDay.get(tip.d) ?? 0 };
  const scrollMonths = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * STEP * 13, behavior: 'smooth' });
  const daySessions = useMemo(() => (selected ? sessions.filter((s) => isCounted(s) && sessionDay(s) === selected).sort((a, b) => a.start.localeCompare(b.start)) : []), [selected, sessions]);
  useEffect(() => {
    if (!selected) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [selected]);
  const dayLabels = Array.from({ length: 7 }, (_, i) => format(addDays(startOfWeek(new Date(), { weekStartsOn: ws }), i), 'EEE'));

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="heat-title">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 id="heat-title" className="eyebrow text-ink/80">Your focus activity</h2>
          <p className="text-[13px] text-muted mt-1">Every focused day is a step forward.</p>
        </div>
        <dl className="grid grid-cols-4 gap-5 sm:gap-7">
          {([
            ['Active days', st.totalActive, (n: number) => String(Math.round(n))],
            ['Current streak', st.current, (n: number) => `${Math.round(n)}d`],
            ['Longest streak', st.longest, (n: number) => `${Math.round(n)}d`],
            ['Focus hours', hours1(yearMinutes), (n: number) => String(Math.round(n * 10) / 10)],
          ] as [string, number, (n: number) => string][]).map(([k, v, f]) => (
            <div key={k}><dt className="text-2xs text-muted whitespace-nowrap">{k}</dt><dd className="text-[17px] font-semibold num mt-0.5"><CountUp id={`heat-${k}`} value={v} format={f} /></dd></div>
          ))}
        </dl>
      </div>

      <div className="relative mt-5 group/heat">
        <div className="absolute right-0 -top-1 z-10 hidden sm:flex gap-1 opacity-0 group-hover/heat:opacity-100 focus-within:opacity-100 transition-opacity duration-micro">
          <button type="button" onClick={() => scrollMonths(-1)} aria-label="Earlier months" className="h-6 w-6 rounded-md border border-line bg-surface text-muted hover:text-ink flex items-center justify-center"><ChevronLeft size={13} /></button>
          <button type="button" onClick={() => scrollMonths(1)} aria-label="Later months" className="h-6 w-6 rounded-md border border-line bg-surface text-muted hover:text-ink flex items-center justify-center"><ChevronRight size={13} /></button>
        </div>
        <div ref={scroller} className="overflow-x-auto scroll-thin pb-2" onMouseLeave={() => setHover(null)}>
          <div className="inline-flex flex-col min-w-max">
            <div className="relative h-4 ml-8" style={{ width: weeks.length * STEP }}>
              {months.map((m) => <span key={m.col} className="absolute text-[10.5px] text-muted" style={{ left: m.col * STEP }}>{m.label}</span>)}
            </div>
            <div className="flex">
              <div className="w-8 shrink-0 flex flex-col" style={{ gap: GAP }}>
                {dayLabels.map((l, i) => <span key={i} className="text-[10.5px] text-muted leading-none flex items-center" style={{ height: CELL }}>{i % 2 === 1 ? l : ''}</span>)}
              </div>
              <div className="flex" style={{ gap: GAP }} role="grid" aria-label="Focus activity over the last 12 months">
                {weeks.map((w, wi) => (
                  <div key={wi} className="flex flex-col" style={{ gap: GAP }} role="row">
                    {w.map((d) => {
                      if (d > today) return <span key={d} style={{ width: CELL, height: CELL }} />;
                      const m = byDay.get(d)?.minutes ?? 0;
                      const lvl = heatLevel(m);
                      return (
                        <button key={d} role="gridcell"
                          aria-label={`${format(fromDateStr(d), 'd MMMM yyyy')}: ${m ? fmtMinutes(m) : 'no focus'}`}
                          aria-pressed={selected === d}
                          onMouseEnter={(e) => show(d, e.currentTarget)} onFocus={(e) => show(d, e.currentTarget)} onBlur={() => setHover(null)}
                          onClick={(e) => { show(d, e.currentTarget); setSelected((cur) => (cur === d ? null : d)); }}
                          className={cn('rounded-[2.5px] outline-offset-1 transition-[transform,background-color,box-shadow] duration-micro ease-out hover:scale-[1.3] focus-visible:scale-[1.3]',
                            d === today && 'ring-1 ring-ink/30', selected === d && 'ring-2 ring-primary ring-offset-1 ring-offset-surface scale-[1.15]')}
                          style={{ width: CELL, height: CELL, background: heat(lvl) }} />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        {(
          <div role="tooltip" aria-hidden={!hover}
            className="absolute left-0 top-0 z-20 pointer-events-none rounded-lg border border-line bg-surface shadow-pop px-3 py-2.5 text-xs min-w-[180px]"
            style={{
              transform: `translate(${tip.x}px, ${tip.y}px) translate(-50%, calc(-100% - 8px)) scale(${hover ? 1 : 0.97})`,
              opacity: hover ? 1 : 0,
              transition: hover ? 'transform 140ms var(--ease-out), opacity 120ms var(--ease-out)' : 'opacity 100ms var(--ease-in), transform 100ms var(--ease-in)',
            }}>
            <p className="font-medium text-ink">{format(fromDateStr(tip.d), 'd MMMM yyyy')}</p>
            <dl className="mt-1.5 space-y-0.5 text-muted">
              <div className="flex justify-between gap-4"><dt>Focus time</dt><dd className="text-ink num">{info.stat ? fmtMinutes(info.stat.minutes) : '0m'}</dd></div>
              <div className="flex justify-between gap-4"><dt>Sessions</dt><dd className="text-ink num">{info.stat?.sessions ?? 0}</dd></div>
              <div className="flex justify-between gap-4"><dt>Tasks completed</dt><dd className="text-ink num">{info.done}</dd></div>
            </dl>
          </div>
        )}
      </div>

      {selected && (
        <div key={selected} className="mt-4 rounded-lg border border-line bg-bg/60 p-3.5 animate-rise" aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold">{format(fromDateStr(selected), 'EEEE, d MMMM yyyy')}</p>
              <p className="text-xs text-muted mt-0.5 num">{fmtMinutes(byDay.get(selected)?.minutes ?? 0)} focused · {plural(byDay.get(selected)?.sessions ?? 0, 'session')} · {plural(doneByDay.get(selected) ?? 0, 'task')} completed</p>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label="Close day details" className="p-1 rounded-md text-muted hover:text-ink hover:bg-sunken transition-colors"><X size={14} /></button>
          </div>
          {daySessions.length > 0 ? (
            <ul className="mt-2.5 space-y-1">
              {daySessions.map((s) => {
                const subj = subjects.find((x) => x.id === s.subjectId);
                return (
                  <li key={s.id} className="flex items-center gap-2.5 text-[12.5px]">
                    <span className="w-14 text-muted num shrink-0">{fmtTime(format(parseISO(s.start), 'HH:mm'), h24)}</span>
                    <span className="h-1.5 w-1.5 rounded-sm shrink-0" style={{ background: subj?.color ?? 'rgb(var(--accent))' }} />
                    <span className="flex-1 truncate">{s.taskTitle || s.label || subj?.name || 'General focus'}</span>
                    <span className="num text-muted">{fmtMinutes(s.minutes)}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-xs text-muted mt-2">No focus sessions on this day.</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-2 text-[11px] text-muted">
        <span>An active day is at least 15 minutes of completed focus. {st.monthActive} active day{st.monthActive === 1 ? '' : 's'} this month.</span>
        <span className="flex items-center gap-1.5">Less
          {[0, 1, 2, 3, 4].map((l) => <span key={l} className="rounded-[2.5px]" style={{ width: CELL, height: CELL, background: heat(l) }} title={['No focus', '1–29 min', '30–59 min', '1–2 h', '2 h+'][l]} />)}
          More</span>
      </div>
    </section>
  );
}
