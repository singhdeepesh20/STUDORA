import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { addDays, format, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Sparkles, X, Play, AlertTriangle, CalendarClock, GripVertical, Clock, Sunrise, Moon, Check } from 'lucide-react';
import type { Task } from '@/lib/types';
import { useData, isOverdue } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { useUI, toast } from '@/store/ui';
import { conflicts, fixedBlocks, freeGaps, sessionsOn, snap, suggestPlan, taskBlocks, taskMinutes, toHHMM, window_, workload, type Block, type Proposal } from '@/lib/planner';
import { priorityMeta } from '@/lib/meta';
import { cn, fmtMinutes, fmtTime, fromDateStr, minutesOf, pct, relDay, toDateStr, todayStr } from '@/lib/utils';
import { Button, Checkbox, Empty, Modal, Progress, Segmented } from '@/components/ui';

const PX = 1; // pixels per minute
type Pool = 'today' | 'overdue' | 'inbox' | 'upcoming';

function ScheduleModal({ task, date, onClose }: { task: Task | null; date: string; onClose: () => void }) {
  const data = useData();
  const update = useData((s) => s.update);
  const prefs = usePrefs();
  const h24 = prefs.timeFormat === '24';
  const [time, setTime] = useState('');
  useEffect(() => { if (task) setTime(''); }, [task]);
  if (!task) return null;
  const need = taskMinutes(task, prefs.defaultTaskMin);
  const { from, to } = window_(date, prefs.workStart, prefs.workEnd);
  const busy = [...fixedBlocks(data, date), ...taskBlocks(data, date, prefs.defaultTaskMin)];
  const slots = freeGaps(busy, from, to).filter(([s, e]) => e - s >= need).slice(0, 6).map(([s]) => s);
  const commit = (start: number) => { update('tasks', task.id, { scheduledDate: date, scheduledStart: toHHMM(start) }); toast(`Planned for ${fmtTime(toHHMM(start), h24)}`, { tone: 'success' }); onClose(); };
  return (
    <Modal open onClose={onClose} title="Plan a time" description={`${task.title} · ${fmtMinutes(need)}`} size="sm">
      <p className="label">Free slots that fit</p>
      {slots.length ? (
        <div className="grid grid-cols-3 gap-2">
          {slots.map((s) => <Button key={s} size="sm" onClick={() => commit(s)} className="justify-center num">{fmtTime(toHHMM(s), h24)}</Button>)}
        </div>
      ) : <p className="text-[13px] text-muted">No free slot of {fmtMinutes(need)} left in your working hours. Pick a time below.</p>}
      <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); if (time) commit(minutesOf(time)); }}>
        <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Start time" />
        <Button type="submit" variant="primary" disabled={!time}>Plan</Button>
      </form>
    </Modal>
  );
}

export default function Planner() {
  const data = useData();
  const update = useData((s) => s.update);
  const toggleTask = useData((s) => s.toggleTask);
  const prefs = usePrefs();
  const h24 = prefs.timeFormat === '24';
  const openTask = useUI((s) => s.openTask);
  const openReset = useUI((s) => s.openReset);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') && /^\d{4}-\d{2}-\d{2}$/.test(params.get('date')!) ? params.get('date')! : todayStr();
  const setDate = (d: string) => { const p = new URLSearchParams(params); if (d === todayStr()) p.delete('date'); else p.set('date', d); setParams(p, { replace: true }); setProposal(null); };
  const [pool, setPool] = useState<Pool>('today');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [scheduling, setScheduling] = useState<Task | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const [drag, setDragState] = useState<{ id: string; mode: 'move' | 'resize'; y0: number; start: number; minutes: number; dStart: number; dMin: number; moved: boolean } | null>(null);
  const dragRef = useRef(drag);
  const setDrag = (v: typeof drag | ((d: typeof drag) => typeof drag)) => setDragState((cur) => { const next = typeof v === 'function' ? v(cur) : v; dragRef.current = next; return next; });
  const scroller = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const plan = data.days.find((x) => x.id === date);
  const isToday = date === todayStr();

  const startH = Math.min(6, Math.floor(minutesOf(prefs.workStart) / 60));
  const endH = 24;
  const base = startH * 60;
  const wl = useMemo(() => workload(data, date, prefs.workStart, prefs.workEnd, prefs.defaultTaskMin), [data, date, prefs.workStart, prefs.workEnd, prefs.defaultTaskMin]);
  const tBlocks = wl.tasks;
  const allBlocks = [...wl.fixed, ...tBlocks];
  const bad = conflicts(allBlocks);
  const sessions = useMemo(() => sessionsOn(data, date), [data, date]);
  const [nowMin, setNowMin] = useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  useEffect(() => { const id = setInterval(() => setNowMin(new Date().getHours() * 60 + new Date().getMinutes()), 60_000); return () => clearInterval(id); }, []);
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = Math.max(0, (minutesOf(prefs.workStart) - 60 - base) * PX); }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  const poolTasks = useMemo(() => {
    const open = data.tasks.filter((t) => t.status !== 'done' && !(t.scheduledDate === date && t.scheduledStart));
    const list = pool === 'today' ? open.filter((t) => t.due === date || t.myDay === date || plan?.top.includes(t.id) || (t.scheduledDate === date && !t.scheduledStart))
      : pool === 'overdue' ? open.filter((t) => t.due !== null && t.due < todayStr())
      : pool === 'inbox' ? open.filter((t) => !t.due && !t.scheduledDate)
      : open.filter((t) => t.due !== null && t.due > date);
    return list.sort((a, b) => (plan?.top.includes(b.id) ? 1 : 0) - (plan?.top.includes(a.id) ? 1 : 0) || priorityMeta(b.priority).rank - priorityMeta(a.priority).rank || (a.due ?? '9').localeCompare(b.due ?? '9'));
  }, [data.tasks, pool, date, plan]);
  const counts = useMemo(() => {
    const open = data.tasks.filter((t) => t.status !== 'done' && !(t.scheduledDate === date && t.scheduledStart));
    return {
      today: open.filter((t) => t.due === date || t.myDay === date || plan?.top.includes(t.id) || (t.scheduledDate === date && !t.scheduledStart)).length,
      overdue: open.filter((t) => t.due !== null && t.due < todayStr()).length,
      inbox: open.filter((t) => !t.due && !t.scheduledDate).length,
      upcoming: open.filter((t) => t.due !== null && t.due > date).length,
    };
  }, [data.tasks, date, plan]);

  const minuteAt = (clientY: number) => {
    const r = column.current!.getBoundingClientRect();
    return Math.max(base, Math.min(endH * 60 - 15, snap(base + (clientY - r.top) / PX)));
  };
  const schedule = (id: string, start: number) => update('tasks', id, { scheduledDate: date, scheduledStart: toHHMM(start) });

  // Pointer drag to move / resize planned blocks (mouse & pen; touch uses tap-to-edit).
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const dy = (e.clientY - drag.y0) / PX;
      setDrag((d) => d && (d.mode === 'move'
        ? { ...d, dStart: Math.max(base, Math.min(endH * 60 - d.minutes, snap(d.start + dy))), moved: d.moved || Math.abs(e.clientY - d.y0) > 3 }
        : { ...d, dMin: Math.max(15, snap(d.minutes + dy)), moved: true }));
    };
    const up = () => {
      // Commit outside of any state updater (store updates must not run during render).
      const d = dragRef.current;
      setDrag(null);
      if (!d) return;
      if (!d.moved) openTask(d.id);
      else if (d.mode === 'move') update('tasks', d.id, { scheduledStart: toHHMM(d.dStart) });
      else update('tasks', d.id, { estimateMin: d.dMin });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [drag?.id, drag?.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const suggest = () => {
    const p = suggestPlan(data, date, { workStart: prefs.workStart, workEnd: prefs.workEnd, defaultMin: prefs.defaultTaskMin, plan });
    if (!p.placed.length && !p.unplaced.length) { toast('Nothing to plan — no open tasks for this day'); return; }
    setProposal(p);
  };
  const apply = () => {
    if (!proposal) return;
    proposal.placed.forEach((x) => update('tasks', x.taskId, { scheduledDate: date, scheduledStart: toHHMM(x.start) }));
    toast(`Planned ${proposal.placed.length} task${proposal.placed.length === 1 ? '' : 's'}`, { tone: 'success' });
    setProposal(null);
  };

  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const ws = minutesOf(prefs.workStart), we = minutesOf(prefs.workEnd);
  const loadPct = pct(wl.planned, wl.available);

  const renderTask = (b: Block) => {
    const t = data.tasks.find((x) => x.id === b.refId)!;
    const d = drag?.id === t.id ? drag : null;
    const start = d ? (d.mode === 'move' ? d.dStart : d.start) : b.start;
    const minutes = d ? (d.mode === 'resize' ? d.dMin : d.minutes) : b.end - b.start;
    const short = minutes < 40;
    return (
      <div key={b.key} role="button" tabIndex={0} aria-label={`${t.title}, ${fmtTime(toHHMM(start), h24)} for ${fmtMinutes(minutes)}`}
        onKeyDown={(e) => { if (e.key === 'Enter') openTask(t.id); }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          if (e.pointerType === 'touch') return; // tap opens editor via onClick
          e.preventDefault();
          setDrag({ id: t.id, mode: 'move', y0: e.clientY, start: b.start, minutes: b.end - b.start, dStart: b.start, dMin: b.end - b.start, moved: false });
        }}
        onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType === 'touch' && !(e.target as HTMLElement).closest('button')) openTask(t.id); }}
        className={cn('group absolute left-2 right-3 rounded-lg border bg-surface px-2.5 overflow-hidden select-none cursor-grab active:cursor-grabbing',
          'transition-[box-shadow,opacity,transform] duration-micro ease-out hover:shadow-[0_8px_18px_-10px_rgb(var(--shadow)/.35)]',
          d && 'z-20 shadow-[0_14px_28px_-12px_rgb(var(--shadow)/.45)] scale-[1.01] cursor-grabbing', b.done && 'opacity-60',
          bad.has(b.key) ? 'border-danger/60 ring-1 ring-danger/30' : 'border-line')}
        style={{ top: (start - base) * PX + 1, height: Math.max(22, minutes * PX - 2), borderLeft: `3px solid ${b.color}` }}>
        <div className={cn('flex items-start gap-2 h-full', short ? 'items-center' : 'pt-1.5')}>
          <Checkbox size={15} checked={!!b.done} onChange={() => toggleTask(t.id)} label={`Complete ${t.title}`} className="mt-px" />
          <div className="min-w-0 flex-1">
            <p className={cn('text-[12.5px] font-medium leading-4 truncate', b.done && 'line-through text-muted')}>{t.title}</p>
            {!short && <p className="text-[11px] text-muted num mt-0.5">{fmtTime(toHHMM(start), h24)} – {fmtTime(toHHMM(start + minutes), h24)} · {fmtMinutes(minutes)}</p>}
          </div>
          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
            {!b.done && <button type="button" onClick={() => navigate(`/focus?task=${t.id}`)} className="p-1 rounded text-muted hover:text-primary hover:bg-sunken" aria-label={`Focus on ${t.title}`} data-tip="Focus"><Play size={12} /></button>}
            <button type="button" onClick={() => update('tasks', t.id, { scheduledStart: null, scheduledDate: null })} className="p-1 rounded text-muted hover:text-ink hover:bg-sunken" aria-label={`Unplan ${t.title}`} data-tip="Unplan"><X size={12} /></button>
          </div>
        </div>
        <div aria-hidden="true" onPointerDown={(e) => { if (e.pointerType === 'touch') return; e.preventDefault(); e.stopPropagation(); setDrag({ id: t.id, mode: 'resize', y0: e.clientY, start: b.start, minutes: b.end - b.start, dStart: b.start, dMin: b.end - b.start, moved: false }); }}
          className="absolute left-0 right-0 bottom-0 h-2 cursor-ns-resize flex justify-center items-end pb-0.5">
          <span className="h-0.5 w-6 rounded-full bg-line opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[20px] leading-7 font-semibold">Plan</h1>
          <div className="flex items-center gap-1.5 mt-1">
            <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Previous day" onClick={() => setDate(toDateStr(subDays(fromDateStr(date), 1)))} />
            <p className="text-[13px] font-medium min-w-[150px] text-center">{isToday ? 'Today' : relDay(date)} · {format(fromDateStr(date), 'EEE d MMM')}</p>
            <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Next day" onClick={() => setDate(toDateStr(addDays(fromDateStr(date), 1)))} />
            {!isToday && <Button size="sm" variant="ghost" onClick={() => setDate(todayStr())}>Today</Button>}
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="input h-8 w-auto text-[13px] ml-1" aria-label="Pick a date" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {isToday && <Button size="sm" icon={new Date().getHours() >= 17 ? Moon : Sunrise} onClick={() => openReset(new Date().getHours() >= 17 ? 'evening' : 'morning')}>{new Date().getHours() >= 17 ? 'Close your day' : 'Daily Reset'}</Button>}
          <Button size="sm" variant="primary" icon={Sparkles} onClick={suggest}>Suggest plan</Button>
        </div>
      </div>

      {/* Workload */}
      <section className="card p-4 mb-5" aria-label="Workload">
        <div className="grid grid-cols-3 gap-4 sm:max-w-lg">
          <div><p className="text-xs text-muted">Planned</p><p className="text-[18px] font-semibold num">{fmtMinutes(wl.planned)}</p></div>
          <div><p className="text-xs text-muted">Available</p><p className="text-[18px] font-semibold num">{fmtMinutes(wl.available)}</p></div>
          <div><p className="text-xs text-muted">Free</p><p className={cn('text-[18px] font-semibold num', wl.over && 'text-warn')}>{wl.over ? `−${fmtMinutes(wl.planned - wl.available)}` : fmtMinutes(wl.free)}</p></div>
        </div>
        <Progress value={loadPct} className="mt-3" color={wl.over ? 'rgb(var(--warn))' : undefined} />
        <p className="text-xs text-muted mt-2">
          Working hours {fmtTime(prefs.workStart, h24)}–{fmtTime(prefs.workEnd, h24)}, minus classes and events.
          {wl.over && <span className="text-warn"> You’ve planned more than fits — consider moving something to another day.</span>}
        </p>
        {bad.size > 0 && <p className="mt-2 text-xs text-danger flex items-center gap-1.5"><AlertTriangle size={13} />Some planned tasks overlap other blocks. Drag them to a free slot.</p>}
      </section>

      {proposal && (
        <section className="card p-4 mb-5 border-accent/40 animate-rise" aria-live="polite">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <p className="text-[13.5px] font-semibold flex items-center gap-2"><Sparkles size={14} className="text-primary" />Suggested plan</p>
              <p className="text-[13px] text-muted mt-0.5">
                {proposal.placed.length ? `${proposal.placed.length} task${proposal.placed.length === 1 ? '' : 's'} · ${fmtMinutes(proposal.placed.reduce((a, x) => a + x.minutes, 0))}, ordered by deadline and priority with short breaks.` : 'No free time left in your working hours.'}
                {proposal.unplaced.length > 0 && ` ${proposal.unplaced.length} won’t fit today: ${proposal.unplaced.slice(0, 3).map((t) => t.title).join(', ')}${proposal.unplaced.length > 3 ? '…' : ''}.`}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setProposal(null)}>Discard</Button>
              <Button size="sm" variant="primary" icon={Check} onClick={apply} disabled={!proposal.placed.length}>Apply plan</Button>
            </div>
          </div>
          <p className="text-2xs text-muted mt-2">Nothing changes until you apply. Preview shown on the timeline with dashed outlines.</p>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
        {/* Pool */}
        <section className="card flex flex-col lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)]" aria-label="Tasks to plan">
          <div className="p-3 border-b border-line">
            <Segmented size="sm" value={pool} onChange={setPool} className="w-full [&>button]:flex-1 [&>button]:justify-center [&>button]:px-1"
              options={[{ value: 'today', label: `Today ${counts.today || ''}`.trim() }, { value: 'overdue', label: `Overdue ${counts.overdue || ''}`.trim() }, { value: 'inbox', label: `Inbox ${counts.inbox || ''}`.trim() }, { value: 'upcoming', label: 'Later' }]} />
            <p className="text-2xs text-muted mt-2 px-0.5 hidden lg:block">Drag a task onto the timeline, or use “Plan”.</p>
          </div>
          <ul className="flex-1 overflow-y-auto scroll-thin p-2 min-h-[120px] max-h-[360px] lg:max-h-none">
            {poolTasks.length === 0 && <Empty compact icon={CalendarClock} title={pool === 'inbox' ? 'Inbox zero' : 'Nothing here'} body={pool === 'today' ? 'Everything for this day is planned.' : undefined} />}
            {poolTasks.map((t) => {
              const subj = data.subjects.find((x) => x.id === t.subjectId);
              const top = plan?.top.includes(t.id);
              return (
                <li key={t.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/studora-task', t.id); e.dataTransfer.effectAllowed = 'move'; }}
                  className="group flex items-center gap-2 px-2 py-2 rounded-md hover:bg-sunken/70 transition-colors cursor-grab active:cursor-grabbing">
                  <GripVertical size={13} className="text-muted/50 shrink-0 hidden lg:block" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] leading-5 truncate">{top && <span className="mr-1.5 align-middle inline-flex h-4 px-1 rounded bg-soft text-primary text-[10px] font-semibold">Top 3</span>}{t.title}</p>
                    <p className="text-2xs text-muted flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 num"><Clock size={10} />{fmtMinutes(taskMinutes(t, prefs.defaultTaskMin))}{!t.estimateMin && ' (default)'}</span>
                      {t.due && <span className={cn(isOverdue(t) && 'text-danger')}>{relDay(t.due)}</span>}
                      <span style={{ color: priorityMeta(t.priority).color }}>{priorityMeta(t.priority).label}</span>
                      {subj && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-sm" style={{ background: subj.color }} />{subj.name}</span>}
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" className="shrink-0" onClick={() => setScheduling(t)} aria-label={`Plan a time for ${t.title}`}>Plan</Button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Timeline */}
        <section className="card overflow-hidden" aria-label={`Timeline for ${format(fromDateStr(date), 'EEEE d MMMM')}`}>
          <div ref={scroller} className="relative overflow-y-auto scroll-thin max-h-[min(78vh,840px)]">
            <div className="relative grid grid-cols-[56px_1fr]" style={{ height: (endH - startH) * 60 * PX }}>
              <div>
                {hours.map((h) => <div key={h} className="relative text-2xs text-muted text-right pr-2 num" style={{ height: 60 * PX }}><span className="absolute -top-2 right-2">{h === startH ? '' : fmtTime(`${h}:00`, h24)}</span></div>)}
              </div>
              <div ref={column} className={cn('relative border-l border-line', drop !== null && 'bg-soft/20')}
                onDragOver={(e) => { if (e.dataTransfer.types.includes('text/studora-task')) { e.preventDefault(); setDrop(minuteAt(e.clientY)); } }}
                onDragLeave={() => setDrop(null)}
                onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/studora-task'); const m = minuteAt(e.clientY); setDrop(null); if (id) { schedule(id, m); toast(`Planned for ${fmtTime(toHHMM(m), h24)}`, { tone: 'success' }); } }}>
                {/* hour lines + working hours band */}
                <div aria-hidden="true" className="absolute inset-x-0 bg-soft/35 dark:bg-soft/25" style={{ top: (ws - base) * PX, height: Math.max(0, we - ws) * PX }} />
                {hours.map((h) => <div key={h} aria-hidden="true" className="absolute inset-x-0 border-t border-line/70" style={{ top: (h * 60 - base) * PX }} />)}
                {hours.map((h) => <div key={`h${h}`} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-line/40" style={{ top: (h * 60 + 30 - base) * PX }} />)}

                {/* fixed commitments */}
                {wl.fixed.map((b) => (
                  <div key={b.key} className={cn('absolute left-2 right-3 rounded-lg px-2.5 py-1 overflow-hidden', bad.has(b.key) && 'ring-1 ring-danger/30')}
                    style={{ top: (b.start - base) * PX + 1, height: Math.max(20, (b.end - b.start) * PX - 2), background: `${b.color}14`, borderLeft: `3px solid ${b.color}66` }}>
                    <p className="text-[12px] text-ink/70 truncate">{b.title}</p>
                    {b.end - b.start >= 40 && <p className="text-2xs text-muted num">{fmtTime(toHHMM(b.start), h24)} – {fmtTime(toHHMM(b.end), h24)}</p>}
                  </div>
                ))}

                {/* proposal ghosts */}
                {proposal?.placed.map((x) => {
                  const t = data.tasks.find((y) => y.id === x.taskId);
                  return (
                    <div key={`g${x.taskId}`} className="absolute left-2 right-3 rounded-lg border-2 border-dashed border-accent/70 bg-soft/60 px-2.5 py-1 animate-fade-in pointer-events-none"
                      style={{ top: (x.start - base) * PX + 1, height: Math.max(22, x.minutes * PX - 2) }}>
                      <p className="text-[12px] font-medium truncate text-primary">{t?.title}</p>
                      {x.minutes >= 40 && <p className="text-2xs text-primary/70 num">{fmtTime(toHHMM(x.start), h24)} · {fmtMinutes(x.minutes)}</p>}
                    </div>
                  );
                })}

                {tBlocks.map(renderTask)}

                {/* actual focus (logged sessions) */}
                {sessions.map((s) => (
                  <span key={s.id} title={`Focused: ${s.title}`} aria-hidden="true" className="absolute right-0.5 w-1.5 rounded-full bg-accent/80"
                    style={{ top: (s.start - base) * PX, height: Math.max(4, (s.end - s.start) * PX) }} />
                ))}

                {drop !== null && (
                  <div aria-hidden="true" className="absolute left-2 right-3 h-8 rounded-lg border-2 border-dashed border-primary/60 bg-soft/60 flex items-center px-2.5 text-[11px] text-primary num pointer-events-none" style={{ top: (drop - base) * PX }}>
                    {fmtTime(toHHMM(drop), h24)}
                  </div>
                )}
                {isToday && nowMin >= base && (
                  <div aria-hidden="true" className="absolute inset-x-0 z-10 pointer-events-none" style={{ top: (nowMin - base) * PX }}>
                    <div className="h-px bg-danger relative"><span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-danger" /></div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 px-4 py-2 border-t border-line text-2xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-primary" />Planned task</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-info/40" />Class / event</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-1 rounded-full bg-accent" />Focus logged</span>
            <span className="hidden sm:inline ml-auto">Drag to move · drag the bottom edge to resize</span>
          </div>
        </section>
      </div>
      <ScheduleModal task={scheduling} date={date} onClose={() => setScheduling(null)} />
    </div>
  );
}
