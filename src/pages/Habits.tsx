import { useEffect, useMemo, useState } from 'react';
import { addDays, addMonths, eachDayOfInterval, endOfMonth, format, getDay, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { Repeat, Plus, Flame, Trophy, Percent, Pencil, Trash2, Archive, MoreHorizontal, ChevronLeft, ChevronRight, ArchiveRestore } from 'lucide-react';
import type { Habit } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { toast, confirm } from '@/store/ui';
import { HABIT_CATEGORIES } from '@/lib/meta';
import { habitScheduled, habitStats } from '@/lib/metrics';
import { cn, fromDateStr, PALETTE, pct, toDateStr, todayStr, uid } from '@/lib/utils';
import { Button, Card, Checkbox, ColorPicker, Empty, Field, Input, Menu, Modal, PageHeader, Select } from '@/components/ui';
import { Heatmap } from '@/components/Heatmap';

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function HabitModal({ open, onClose, habit }: { open: boolean; onClose: () => void; habit?: Habit }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const count = useData((s) => s.habits.length);
  const [d, setD] = useState({ name: '', category: 'Study', color: PALETTE[0], days: [0, 1, 2, 3, 4, 5, 6] });
  const [err, setErr] = useState('');
  useEffect(() => {
    if (open) { setD(habit ? { name: habit.name, category: habit.category, color: habit.color, days: habit.days } : { name: '', category: 'Study', color: PALETTE[count % PALETTE.length], days: [0, 1, 2, 3, 4, 5, 6] }); setErr(''); }
  }, [open, habit, count]);
  const save = () => {
    if (!d.name.trim()) return setErr('Name the habit.');
    if (!d.days.length) return setErr('Pick at least one day.');
    if (habit) update('habits', habit.id, { ...d, name: d.name.trim() });
    else { add('habits', { id: uid(), ...d, name: d.name.trim(), log: [], archived: false, createdAt: new Date().toISOString() }); toast('Habit created', { tone: 'success' }); }
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={habit ? 'Edit habit' : 'New habit'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{habit ? 'Save' : 'Create habit'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Habit" error={err}>{(id) => <Input id={id} data-autofocus value={d.name} onChange={(e) => { setD({ ...d, name: e.target.value }); setErr(''); }} placeholder="e.g. Read for 20 minutes" maxLength={60} />}</Field>
        <Field label="Category">{(id) => <Select id={id} value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}>{HABIT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        <div>
          <p className="label">Repeat on</p>
          <div className="flex gap-1.5">
            {DAY_LABELS.map((l, i) => {
              const on = d.days.includes(i);
              return <button type="button" key={i} aria-pressed={on} aria-label={format(addDays(startOfWeek(new Date()), i), 'EEEE')} onClick={() => setD({ ...d, days: on ? d.days.filter((x) => x !== i) : [...d.days, i].sort() })}
                className={cn('h-8 w-8 rounded-md text-xs font-semibold border transition-colors', on ? 'bg-primary text-primary-fg border-primary' : 'border-line text-muted hover:text-ink')}>{l}</button>;
            })}
          </div>
          <div className="flex gap-3 mt-2 text-xs">
            <button type="button" className="text-muted hover:text-ink" onClick={() => setD({ ...d, days: [0, 1, 2, 3, 4, 5, 6] })}>Every day</button>
            <button type="button" className="text-muted hover:text-ink" onClick={() => setD({ ...d, days: [1, 2, 3, 4, 5] })}>Weekdays</button>
            <button type="button" className="text-muted hover:text-ink" onClick={() => setD({ ...d, days: [0, 6] })}>Weekends</button>
          </div>
        </div>
        <div><p className="label">Color</p><ColorPicker value={d.color} onChange={(color) => setD({ ...d, color })} colors={PALETTE} /></div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function MonthView({ habit }: { habit: Habit }) {
  const toggle = useData((s) => s.toggleHabit);
  const ws = usePrefs((s) => s.weekStartsOn);
  const [month, setMonth] = useState(new Date());
  const start = startOfMonth(month);
  const days = eachDayOfInterval({ start, end: endOfMonth(month) });
  const lead = (getDay(start) - ws + 7) % 7;
  const today = todayStr();
  const set = new Set(habit.log);
  const scheduled = days.filter((d) => habitScheduled(habit, toDateStr(d)) && toDateStr(d) <= today);
  const done = scheduled.filter((d) => set.has(toDateStr(d))).length;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Previous month" onClick={() => setMonth((m) => subMonths(m, 1))} />
          <span className="text-[13px] font-medium w-28 text-center">{format(month, 'MMMM yyyy')}</span>
          <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))} />
        </div>
        <span className="text-xs text-muted num">{done}/{scheduled.length} · {pct(done, scheduled.length)}%</span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="text-[10px] text-muted">{DAY_LABELS[(i + ws) % 7]}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
        {days.map((d) => {
          const ds = toDateStr(d);
          const sch = habitScheduled(habit, ds) || set.has(ds);
          const isDone = set.has(ds);
          const future = ds > today;
          return (
            <button key={ds} disabled={future} onClick={() => toggle(habit.id, ds)} aria-label={`${format(d, 'd MMMM')}${isDone ? ', done' : ''}`} aria-pressed={isDone}
              className={cn('aspect-square rounded-md text-[11px] num flex items-center justify-center transition-colors',
                isDone ? 'text-white font-semibold' : sch && !future ? 'bg-sunken hover:bg-line' : 'text-muted/50',
                future && 'opacity-40', ds === today && !isDone && 'ring-1 ring-primary')}
              style={isDone ? { background: habit.color } : undefined}>{format(d, 'd')}</button>
          );
        })}
      </div>
    </div>
  );
}

export default function Habits() {
  const habits = useData((s) => s.habits);
  const toggle = useData((s) => s.toggleHabit);
  const update = useData((s) => s.update);
  const remove = useData((s) => s.remove);
  const ws = usePrefs((s) => s.weekStartsOn);
  const [modal, setModal] = useState<{ open: boolean; habit?: Habit }>({ open: false });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const selected = habits.find((h) => h.id === selectedId) ?? active[0];
  const today = todayStr();
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => toDateStr(addDays(startOfWeek(new Date(), { weekStartsOn: ws }), i))), [ws]);
  const todays = active.filter((h) => habitScheduled(h, today));
  const doneToday = todays.filter((h) => h.log.includes(today)).length;

  const overall = useMemo(() => (d: string) => {
    const s = active.filter((h) => habitScheduled(h, d));
    if (!s.length) return null;
    return s.filter((h) => h.log.includes(d)).length / s.length;
  }, [active]);

  return (
    <div>
      <PageHeader title="Habits" subtitle={todays.length ? `${doneToday} of ${todays.length} done today` : 'Build routines that compound'} actions={<Button variant="primary" icon={Plus} onClick={() => setModal({ open: true })}>New habit</Button>} />
      {active.length === 0 && archived.length === 0 ? (
        <div className="card"><Empty icon={Repeat} title="Start your first habit" body="Small daily actions — revising flashcards, a morning walk, reading — tracked with streaks and a heatmap." action={<Button variant="primary" icon={Plus} onClick={() => setModal({ open: true })}>Create a habit</Button>} /></div>
      ) : (
        <div className="space-y-4">
          <Card title="This week" bodyClass="px-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[13px]">
                <thead>
                  <tr className="text-xs text-muted">
                    <th className="text-left font-medium px-4 pb-2">Habit</th>
                    {week.map((d) => <th key={d} className={cn('font-medium pb-2 w-11', d === today && 'text-primary')}>{format(fromDateStr(d), 'EEE')}<br /><span className="num">{format(fromDateStr(d), 'd')}</span></th>)}
                    <th className="font-medium pb-2 px-3 text-right">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {active.map((h) => {
                    const st = habitStats(h);
                    return (
                      <tr key={h.id} className={cn('border-t border-line/70 hover:bg-sunken/40 cursor-pointer', selected?.id === h.id && 'bg-soft/40')} onClick={() => setSelectedId(h.id)}>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: h.color }} />
                            <span className="truncate font-medium">{h.name}</span>
                            <span className="text-2xs text-muted hidden sm:inline">{h.category}</span>
                          </div>
                        </td>
                        {week.map((d) => {
                          const sch = habitScheduled(h, d);
                          const done = h.log.includes(d);
                          return (
                            <td key={d} className="text-center py-2">
                              {d > today ? <span className="inline-block h-1 w-1 rounded-full bg-line" /> : sch || done ? (
                                <span className="inline-flex"><Checkbox size={22} checked={done} color={h.color} onChange={() => toggle(h.id, d)} label={`${h.name} on ${format(fromDateStr(d), 'EEEE')}`} className="rounded-md" /></span>
                              ) : <span className="text-2xs text-muted/50">—</span>}
                            </td>
                          );
                        })}
                        <td className="px-3 text-right num whitespace-nowrap"><span className={cn('inline-flex items-center gap-1', st.current > 0 ? 'text-warn font-medium' : 'text-muted')}><Flame size={13} />{st.current}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {active.length > 0 && (
            <Card title="Consistency · all habits" action={<span className="text-xs text-muted">Last 6 months</span>}>
              <Heatmap weekStartsOn={ws} value={overall} label={(d) => { const v = overall(d); return `${format(fromDateStr(d), 'd MMM yyyy')}: ${v === null ? 'nothing scheduled' : `${Math.round(v * 100)}% of habits done`}`; }} />
            </Card>
          )}

          {selected && !selected.archived && (() => {
            const st = habitStats(selected);
            return (
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
                <section className="card p-4">
                  <div className="flex items-center gap-2.5 mb-4">
                    <span className="h-3 w-3 rounded-full" style={{ background: selected.color }} />
                    <h3 className="text-[15px] font-semibold flex-1 truncate">{selected.name}</h3>
                    <Menu trigger={(p) => <Button size="icon-sm" variant="ghost" icon={MoreHorizontal} aria-label="Habit actions" {...p} />} items={[
                      { label: 'Edit habit', icon: Pencil, onClick: () => setModal({ open: true, habit: selected }) },
                      { label: 'Archive', icon: Archive, onClick: () => { update('habits', selected.id, { archived: true }); setSelectedId(null); toast('Habit archived'); } },
                      'sep',
                      { label: 'Delete', icon: Trash2, danger: true, onClick: async () => {
                        if (await confirm({ title: `Delete “${selected.name}”?`, body: `Its entire history (${selected.log.length} check-ins) will be removed. Archive instead to keep the history.`, confirmLabel: 'Delete', danger: true })) { remove('habits', selected.id); setSelectedId(null); }
                      } },
                    ]} />
                  </div>
                  <div className="grid grid-cols-3 gap-4 mb-5">
                    <div><p className="text-xs text-muted flex items-center gap-1"><Flame size={12} />Current streak</p><p className="text-xl font-semibold num mt-0.5">{st.current}<span className="text-xs text-muted font-normal"> days</span></p></div>
                    <div><p className="text-xs text-muted flex items-center gap-1"><Trophy size={12} />Best streak</p><p className="text-xl font-semibold num mt-0.5">{st.best}<span className="text-xs text-muted font-normal"> days</span></p></div>
                    <div><p className="text-xs text-muted flex items-center gap-1"><Percent size={12} />30-day rate</p><p className="text-xl font-semibold num mt-0.5">{st.rate}%</p><p className="text-2xs text-muted">{st.done30}/{st.scheduled30} scheduled days</p></div>
                  </div>
                  <Heatmap weekStartsOn={ws} color={selected.color}
                    value={(d) => (habitScheduled(selected, d) || selected.log.includes(d) ? (selected.log.includes(d) ? 1 : 0) : null)}
                    label={(d) => `${format(fromDateStr(d), 'd MMM yyyy')}: ${selected.log.includes(d) ? 'done' : habitScheduled(selected, d) ? 'missed' : 'not scheduled'}`} />
                </section>
                <section className="card p-4"><MonthView habit={selected} /></section>
              </div>
            );
          })()}

          {archived.length > 0 && (
            <div>
              <button className="text-xs text-muted hover:text-ink" onClick={() => setShowArchived((v) => !v)}>{showArchived ? 'Hide' : 'Show'} archived habits ({archived.length})</button>
              {showArchived && (
                <ul className="card mt-2 divide-y divide-line">
                  {archived.map((h) => (
                    <li key={h.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color }} />
                      <span className="flex-1 text-muted">{h.name}</span>
                      <Button size="sm" variant="ghost" icon={ArchiveRestore} onClick={() => update('habits', h.id, { archived: false })}>Restore</Button>
                      <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete" onClick={async () => { if (await confirm({ title: `Delete “${h.name}”?`, body: 'Its history will be permanently removed.', confirmLabel: 'Delete', danger: true })) remove('habits', h.id); }} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      <HabitModal open={modal.open} habit={modal.habit} onClose={() => setModal({ open: false })} />
    </div>
  );
}
