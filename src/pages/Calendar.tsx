import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addDays, addMonths, addWeeks, eachDayOfInterval, endOfWeek, format, isSameMonth, startOfWeek, subDays, subMonths, subWeeks,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Trash2, CalendarDays, MapPin } from 'lucide-react';
import type { CalEvent, EventCategory } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { useUI, toast } from '@/store/ui';
import { agendaFor, type AgendaItem } from '@/lib/agenda';
import { EVENT_CATEGORIES } from '@/lib/meta';
import { cn, fmtTime, fromDateStr, minutesOf, relDay, toDateStr, todayStr, uid } from '@/lib/utils';
import { Button, Field, Input, Modal, PageHeader, Segmented, Textarea, Empty } from '@/components/ui';
import { MonthGrid } from '@/components/MonthGrid';

const HOUR_PX = 48;
const START_H = 6;
const END_H = 24;

function EventEditor({ open, onClose, event, defaults }: { open: boolean; onClose: () => void; event?: CalEvent; defaults?: Partial<CalEvent> }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const remove = useData((s) => s.remove);
  const restore = useData((s) => s.restore);
  const blank = (): CalEvent => ({ id: uid(), title: '', date: todayStr(), start: '09:00', end: '10:00', category: 'class', notes: '', location: '', ...defaults });
  const [d, setD] = useState<CalEvent>(blank);
  const [allDay, setAllDay] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    const init = event ?? blank();
    setD(init); setAllDay(!init.start); setErr('');
  }, [open, event?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (!d.title.trim()) return setErr('Add a title.');
    if (!d.date) return setErr('Pick a date.');
    if (!allDay && d.start && d.end && d.end <= d.start) return setErr('End time must be after the start time.');
    const ev: CalEvent = { ...d, title: d.title.trim(), start: allDay ? null : d.start || null, end: allDay ? null : d.end || null };
    if (event) update('events', ev.id, ev); else add('events', ev);
    toast(event ? 'Event updated' : 'Event added', { tone: 'success' });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={event ? 'Edit event' : 'New event'}
      footer={<>
        {event && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger hover:text-danger" onClick={() => {
          const all = useData.getState().events; const idx = all.findIndex((x) => x.id === event.id);
          const r = remove('events', event.id); onClose();
          if (r) toast('Event deleted', { action: { label: 'Undo', run: () => restore('events', r, idx) } });
        }}>Delete</Button>}
        <Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{event ? 'Save' : 'Add event'}</Button>
      </>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Title" error={err}>{(id) => <Input id={id} data-autofocus value={d.title} onChange={(e) => { setD({ ...d, title: e.target.value }); setErr(''); }} placeholder="e.g. Organic chemistry lecture" maxLength={120} />}</Field>
        <div>
          <p className="label">Category</p>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_CATEGORIES.map((c) => (
              <button type="button" key={c.value} onClick={() => setD({ ...d, category: c.value as EventCategory })}
                className={cn('inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-xs font-medium', d.category === c.value ? 'border-ink/30 bg-sunken text-ink' : 'border-line text-muted hover:text-ink')}>
                <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Field label="Date" className="col-span-2 sm:col-span-1">{(id) => <Input id={id} type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} required />}</Field>
          {!allDay && <Field label="Starts">{(id) => <Input id={id} type="time" value={d.start ?? ''} onChange={(e) => setD({ ...d, start: e.target.value })} />}</Field>}
          {!allDay && <Field label="Ends">{(id) => <Input id={id} type="time" value={d.end ?? ''} onChange={(e) => setD({ ...d, end: e.target.value })} />}</Field>}
        </div>
        <label className="inline-flex items-center gap-2 text-[13px] text-muted cursor-pointer">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="accent-[rgb(var(--accent))]" /> All-day event
        </label>
        <Field label="Location">{(id) => <Input id={id} value={d.location} onChange={(e) => setD({ ...d, location: e.target.value })} placeholder="Optional" />}</Field>
        <Field label="Notes">{(id) => <Textarea id={id} rows={2} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />}</Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

/** Greedy lane assignment so overlapping timed items sit side by side. */
function layout(items: AgendaItem[]) {
  const timed = items.filter((i) => i.start).map((i) => {
    const s = minutesOf(i.start!);
    const e = i.end ? Math.max(minutesOf(i.end), s + 15) : s + 45;
    return { item: i, s, e, lane: 0, lanes: 1 };
  }).sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster: typeof timed = [];
  let clusterEnd = -1;
  const flush = () => { const n = Math.max(1, ...cluster.map((c) => c.lane + 1)); cluster.forEach((c) => (c.lanes = n)); cluster = []; };
  for (const t of timed) {
    if (t.s >= clusterEnd) { flush(); clusterEnd = -1; }
    const used = new Set(cluster.filter((c) => c.e > t.s).map((c) => c.lane));
    let lane = 0; while (used.has(lane)) lane++;
    t.lane = lane; cluster.push(t); clusterEnd = Math.max(clusterEnd, t.e);
  }
  flush();
  return timed;
}

export default function Calendar() {
  const data = useData();
  const view = usePrefs((s) => s.calendarView);
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const setPrefs = usePrefs((s) => s.set);
  const openTask = useUI((s) => s.openTask);
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(new Date());
  const [editor, setEditor] = useState<{ open: boolean; event?: CalEvent; defaults?: Partial<CalEvent> }>({ open: false });
  const [selected, setSelected] = useState(todayStr());

  const openItem = (it: AgendaItem) => {
    if (it.kind === 'event') setEditor({ open: true, event: data.events.find((e) => e.id === it.refId) });
    else if (it.kind === 'task') openTask(it.refId);
    else if (it.kind === 'exam') navigate(`/exams?id=${it.refId}`);
    else if (it.kind === 'study') navigate('/study?tab=timetable');
    else navigate(`/projects?id=${it.refId}`);
  };

  const days = useMemo(() => {
    if (view === 'day') return [toDateStr(cursor)];
    if (view === 'week') return eachDayOfInterval({ start: startOfWeek(cursor, { weekStartsOn }), end: endOfWeek(cursor, { weekStartsOn }) }).map(toDateStr);
    return [];
  }, [view, cursor, weekStartsOn]);

  // Direction of the last navigation, so the new range slides in from the matching side.
  const [navDir, setNavDir] = useState<-1 | 0 | 1>(0);
  const step = (dir: 1 | -1) => { setNavDir(dir); moveCursor(dir); };
  const moveCursor = (dir: 1 | -1) => setCursor((c) => view === 'day' ? (dir > 0 ? addDays(c, 1) : subDays(c, 1)) : view === 'week' ? (dir > 0 ? addWeeks(c, 1) : subWeeks(c, 1)) : (dir > 0 ? addMonths(c, 1) : subMonths(c, 1)));
  const title = view === 'month' ? format(cursor, 'MMMM yyyy') : view === 'week'
    ? (() => { const a = fromDateStr(days[0]); const b = fromDateStr(days[6]); return isSameMonth(a, b) ? `${format(a, 'd')}–${format(b, 'd MMMM yyyy')}` : `${format(a, 'd MMM')} – ${format(b, 'd MMM yyyy')}`; })()
    : format(cursor, 'EEEE, d MMMM yyyy');

  const upcoming = useMemo(() => {
    const out: AgendaItem[] = [];
    for (let i = 0; i < 14; i++) out.push(...agendaFor(data, toDateStr(addDays(new Date(), i)), { includeSchedule: false }).filter((x) => x.kind !== 'task' || !x.done));
    return out.slice(0, 10);
  }, [data]);

  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const hours = Array.from({ length: END_H - START_H }, (_, i) => START_H + i);

  const timeGrid = (ds: string[]) => (
    <div className="card overflow-hidden">
      <div className="grid border-b border-line" style={{ gridTemplateColumns: `52px repeat(${ds.length}, minmax(0,1fr))` }}>
        <div />
        {ds.map((d) => (
          <button key={d} onClick={() => { setCursor(fromDateStr(d)); setPrefs({ calendarView: 'day' }); }} className="py-2 text-center border-l border-line hover:bg-sunken/60">
            <p className="text-2xs uppercase tracking-wider text-muted">{format(fromDateStr(d), 'EEE')}</p>
            <p className={cn('text-[15px] font-semibold num inline-flex h-7 min-w-7 px-1 items-center justify-center rounded-full mt-0.5', d === todayStr() && 'bg-primary text-primary-fg')}>{format(fromDateStr(d), 'd')}</p>
          </button>
        ))}
      </div>
      {/* All-day row */}
      <div className="grid border-b border-line" style={{ gridTemplateColumns: `52px repeat(${ds.length}, minmax(0,1fr))` }}>
        <div className="text-2xs text-muted px-1.5 py-1.5 text-right">all-day</div>
        {ds.map((d) => (
          <div key={d} className="border-l border-line p-1 space-y-0.5 min-h-[30px]">
            {agendaFor(data, d).filter((i) => !i.start).map((it) => (
              <button key={it.key} onClick={() => openItem(it)} className={cn('w-full text-left text-[11px] leading-4 truncate px-1.5 py-0.5 rounded', it.done && 'line-through opacity-60')}
                style={{ background: `${it.color}1f`, color: it.color }}>{it.title}</button>
            ))}
          </div>
        ))}
      </div>
      <div className="overflow-y-auto scroll-thin max-h-[640px]" ref={(el) => { if (el && !el.dataset.scrolled) { el.scrollTop = (7 - START_H) * HOUR_PX; el.dataset.scrolled = '1'; } }}>
        <div className="grid relative" style={{ gridTemplateColumns: `52px repeat(${ds.length}, minmax(0,1fr))` }}>
          <div>
            {hours.map((h) => <div key={h} className="text-2xs text-muted text-right pr-2 -mt-1.5" style={{ height: HOUR_PX }}>{h === START_H ? '' : fmtTime(`${h}:00`, h24)}</div>)}
          </div>
          {ds.map((d) => (
            <div key={d} className="relative border-l border-line" style={{ height: hours.length * HOUR_PX }}
              onDoubleClick={(e) => {
                const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                const m = Math.floor(((e.clientY - rect.top) / HOUR_PX) * 2) * 30 + START_H * 60;
                const hh = (x: number) => `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
                setEditor({ open: true, defaults: { date: d, start: hh(m), end: hh(Math.min(m + 60, 23 * 60 + 59)) } });
              }}>
              {hours.map((h) => <div key={h} className="border-b border-line/60" style={{ height: HOUR_PX }} />)}
              {d === todayStr() && nowMin >= START_H * 60 && (
                <div className="absolute left-0 right-0 z-10 pointer-events-none" style={{ top: ((nowMin - START_H * 60) / 60) * HOUR_PX }}>
                  <div className="h-px bg-danger relative"><span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-danger" /></div>
                </div>
              )}
              {layout(agendaFor(data, d)).map(({ item, s, e, lane, lanes }) => {
                const top = Math.max(0, ((s - START_H * 60) / 60) * HOUR_PX);
                const h = Math.max(20, ((e - s) / 60) * HOUR_PX - 2);
                return (
                  <button key={item.key} onClick={() => openItem(item)}
                    className={cn('absolute rounded-[5px] px-1.5 py-0.5 text-left overflow-hidden border-l-[3px] hover:brightness-95 transition', item.done && 'opacity-50')}
                    style={{ top, height: h, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`, background: `${item.color}1a`, borderColor: item.color }}>
                    <p className={cn('text-[11.5px] font-medium leading-4 truncate text-ink', item.done && 'line-through')}>{item.title}</p>
                    {h > 32 && <p className="text-[10.5px] text-muted truncate">{fmtTime(item.start, h24)}{item.end && ` – ${fmtTime(item.end, h24)}`}</p>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const agendaList = (ds: string[]) => (
    <div className="space-y-3">
      {ds.map((d) => {
        const items = agendaFor(data, d);
        return (
          <section key={d} className="card p-3">
            <div className="flex items-center justify-between mb-1.5">
              <h3 className={cn('text-[13px] font-semibold', d === todayStr() && 'text-primary')}>{format(fromDateStr(d), 'EEE d MMM')}{d === todayStr() && ' · Today'}</h3>
              <button className="text-muted hover:text-ink p-1" aria-label="Add event" onClick={() => setEditor({ open: true, defaults: { date: d } })}><Plus size={15} /></button>
            </div>
            {items.length === 0 ? <p className="text-xs text-muted">Nothing scheduled</p> : (
              <ul className="space-y-1">
                {items.map((it) => (
                  <li key={it.key}>
                    <button onClick={() => openItem(it)} className="w-full flex items-center gap-2.5 text-left py-1">
                      <span className="w-12 text-2xs text-muted num shrink-0">{it.start ? fmtTime(it.start, h24) : 'All day'}</span>
                      <span className="w-0.5 self-stretch rounded-full" style={{ background: it.color }} />
                      <span className={cn('text-[13px] truncate flex-1', it.done && 'line-through text-muted')}>{it.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );

  return (
    <div>
      <PageHeader title="Calendar" subtitle="Classes, study blocks, deadlines and exams in one view"
        actions={<>
          <Segmented value={view} onChange={(v) => { setNavDir(0); setPrefs({ calendarView: v }); }} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
          <Button variant="primary" icon={Plus} onClick={() => setEditor({ open: true, defaults: { date: view === 'month' ? selected : toDateStr(cursor) } })}>New event</Button>
        </>} />

      <div className="flex items-center gap-2 mb-3">
        <Button size="icon-sm" icon={ChevronLeft} aria-label="Previous" onClick={() => step(-1)} />
        <Button size="icon-sm" icon={ChevronRight} aria-label="Next" onClick={() => step(1)} />
        <Button size="sm" variant="ghost" onClick={() => { setNavDir(0); setCursor(new Date()); setSelected(todayStr()); }}>Today</Button>
        <h2 className="text-[15px] font-semibold ml-1 truncate">{title}</h2>
        <div className="ml-auto hidden md:flex items-center gap-3">
          {EVENT_CATEGORIES.slice(0, 5).map((c) => <span key={c.value} className="inline-flex items-center gap-1.5 text-2xs text-muted"><span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label}</span>)}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-4">
        <div className="min-w-0">
          <div key={`${view}-${title}`} className={navDir > 0 ? 'animate-slide-left' : navDir < 0 ? 'animate-slide-right' : 'animate-fade-in'}>
          {view === 'month' && (
            <>
              <MonthGrid month={cursor} weekStartsOn={weekStartsOn} selected={selected}
                onDayClick={(d) => setSelected(d)}
                render={(d) => {
                  const items = agendaFor(data, d, { includeSchedule: false });
                  return (
                    <>
                      <div className="hidden sm:block space-y-0.5">
                        {items.slice(0, 3).map((it) => (
                          <button key={it.key} onClick={(e) => { e.stopPropagation(); openItem(it); }}
                            className={cn('w-full text-left text-[11px] leading-4 truncate px-1.5 py-0.5 rounded', it.done && 'line-through opacity-60')}
                            style={{ background: `${it.color}1a`, color: it.color }}>
                            {it.start && <span className="num opacity-80">{fmtTime(it.start, h24).replace(':00', '')} </span>}{it.title}
                          </button>
                        ))}
                        {items.length > 3 && <p className="text-[10px] text-muted px-1">+{items.length - 3} more</p>}
                      </div>
                      <div className="sm:hidden flex flex-wrap gap-0.5 px-0.5">
                        {items.slice(0, 4).map((it) => <span key={it.key} className="h-1.5 w-1.5 rounded-full" style={{ background: it.color }} />)}
                      </div>
                    </>
                  );
                }} />
              <section className="card p-4 mt-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="section-title">{format(fromDateStr(selected), 'EEEE, d MMMM')}</h3>
                  <Button size="sm" variant="soft" icon={Plus} onClick={() => setEditor({ open: true, defaults: { date: selected } })}>Add</Button>
                </div>
                {agendaList([selected])}
              </section>
            </>
          )}
          {view === 'week' && (<><div className="hidden md:block">{timeGrid(days)}</div><div className="md:hidden">{agendaList(days)}</div></>)}
          {view === 'day' && timeGrid(days)}
          </div>
          {view !== 'month' && <p className="hidden md:block text-2xs text-muted mt-2">Tip: double-click an empty slot to create an event there.</p>}
        </div>

        <aside className="card p-4 h-fit">
          <h3 className="section-title mb-3">Upcoming · next 14 days</h3>
          {upcoming.length === 0 ? <Empty compact icon={CalendarDays} title="Nothing coming up" /> : (
            <ul className="space-y-3">
              {upcoming.map((it) => (
                <li key={it.key}>
                  <button onClick={() => openItem(it)} className="w-full text-left flex gap-2.5 group">
                    <span className="w-1 rounded-full shrink-0" style={{ background: it.color }} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium truncate group-hover:text-primary">{it.title}</p>
                      <p className="text-2xs text-muted flex items-center gap-1">{relDay(it.date)}{it.start && ` · ${fmtTime(it.start, h24)}`}{it.kind === 'event' && it.sub && <><MapPin size={10} className="ml-1" />{it.sub}</>}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <EventEditor open={editor.open} event={editor.event} defaults={editor.defaults} onClose={() => setEditor({ open: false })} />
    </div>
  );
}
