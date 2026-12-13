import { useMemo, useState } from 'react';
import { endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { History, Search, Trash2, ExternalLink } from 'lucide-react';
import type { StudySession } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { useUI, toast, confirm } from '@/store/ui';
import { isCounted, sessionDay } from '@/lib/metrics';
import { cn, fmtMinutes, fmtTime, fromDateStr, relDay, toDateStr } from '@/lib/utils';
import { Badge, Button, Empty, Modal, Segmented } from '../ui';

type Period = 'week' | 'month' | 'all' | 'date';

function Details({ s, onClose }: { s: StudySession | null; onClose: () => void }) {
  const subjects = useData((st) => st.subjects);
  const task = useData((st) => (s?.taskId ? st.tasks.find((t) => t.id === s.taskId) : undefined));
  const remove = useData((st) => st.remove);
  const openTask = useUI((st) => st.openTask);
  const h24 = usePrefs((st) => st.timeFormat === '24');
  if (!s) return null;
  const subj = subjects.find((x) => x.id === s.subjectId);
  const t = (iso: string | null) => (iso ? fmtTime(format(parseISO(iso), 'HH:mm'), h24) : '—');
  const rows: [string, React.ReactNode][] = [
    ['Date', format(fromDateStr(sessionDay(s)), 'EEEE, d MMMM yyyy')],
    ['Time', `${t(s.start)} – ${t(s.end)}`],
    ['Focused', <span className="num">{fmtMinutes(s.minutes)}</span>],
    ['Planned', s.plannedMin ? fmtMinutes(s.plannedMin) : '—'],
    ['Type', s.source === 'manual' ? 'Logged manually' : s.kind === 'custom' ? 'Custom focus' : 'Focus (Pomodoro)'],
    ['Status', s.status === 'cancelled' ? 'Cancelled — not counted' : 'Completed'],
    ['Subject', subj?.name ?? 'General'],
  ];
  return (
    <Modal open onClose={onClose} title={s.taskTitle || s.label || 'Focus session'} size="sm"
      footer={<>
        <Button variant="ghost" icon={Trash2} className="mr-auto text-danger hover:text-danger" onClick={async () => {
          if (await confirm({ title: 'Delete this session?', body: `${fmtMinutes(s.minutes)} will be removed from your history and stats.`, confirmLabel: 'Delete', danger: true })) { remove('sessions', s.id); onClose(); toast('Session deleted'); }
        }}>Delete</Button>
        <Button onClick={onClose}>Close</Button>
      </>}>
      <dl className="divide-y divide-line">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2 text-[13px]"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>)}
        {s.taskId && (
          <div className="flex justify-between gap-4 py-2 text-[13px]">
            <dt className="text-muted">Task</dt>
            <dd>{task ? <button className="text-primary hover:underline inline-flex items-center gap-1" onClick={() => { onClose(); openTask(task.id); }}>{task.title}<ExternalLink size={11} /></button> : <span className="text-muted">{s.taskTitle} (deleted)</span>}</dd>
          </div>
        )}
      </dl>
    </Modal>
  );
}

export function FocusHistory() {
  const sessions = useData((s) => s.sessions);
  const subjects = useData((s) => s.subjects);
  const ws = usePrefs((s) => s.weekStartsOn);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const [period, setPeriod] = useState<Period>('week');
  const [date, setDate] = useState(toDateStr(new Date()));
  const [q, setQ] = useState('');
  const [taskF, setTaskF] = useState('');
  const [subjF, setSubjF] = useState('');
  const [open, setOpen] = useState<StudySession | null>(null);

  const taskOptions = useMemo(() => {
    const m = new Map<string, string>();
    sessions.forEach((s) => { if (s.taskId) m.set(s.taskId, s.taskTitle || 'Untitled task'); });
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [sessions]);

  const range = useMemo((): [string, string] | null => {
    const now = new Date();
    if (period === 'week') return [toDateStr(startOfWeek(now, { weekStartsOn: ws })), toDateStr(endOfWeek(now, { weekStartsOn: ws }))];
    if (period === 'month') return [toDateStr(startOfMonth(now)), toDateStr(endOfMonth(now))];
    if (period === 'date') return [date, date];
    return null;
  }, [period, date, ws]);

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return sessions
      .filter((s) => !range || (sessionDay(s) >= range[0] && sessionDay(s) <= range[1]))
      .filter((s) => !taskF || s.taskId === taskF)
      .filter((s) => !subjF || (subjF === '_' ? !s.subjectId : s.subjectId === subjF))
      .filter((s) => {
        if (!ql) return true;
        const subj = subjects.find((x) => x.id === s.subjectId)?.name ?? '';
        return [s.taskTitle, s.label, subj].some((x) => x.toLowerCase().includes(ql));
      })
      .sort((a, b) => b.start.localeCompare(a.start));
  }, [sessions, range, taskF, subjF, q, subjects]);

  const groups = useMemo(() => {
    const m = new Map<string, StudySession[]>();
    list.forEach((s) => { const d = sessionDay(s); m.set(d, [...(m.get(d) ?? []), s]); });
    return [...m.entries()];
  }, [list]);
  const total = list.filter(isCounted).reduce((a, s) => a + s.minutes, 0);
  const selectCls = 'h-8 rounded-md border border-line bg-surface text-[13px] px-2 focus:outline-none focus:border-primary/50';

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Segmented size="sm" value={period} onChange={setPeriod} options={[{ value: 'week', label: 'This week' }, { value: 'month', label: 'This month' }, { value: 'all', label: 'All time' }, { value: 'date', label: 'Date' }]} />
        {period === 'date' && <input type="date" className={selectCls} value={date} max={toDateStr(new Date())} onChange={(e) => setDate(e.target.value || toDateStr(new Date()))} aria-label="Pick a date" />}
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input h-8 pl-8 text-[13px]" placeholder="Search history" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search history" />
        </div>
        {taskOptions.length > 0 && <select className={cn(selectCls, 'max-w-[200px]')} value={taskF} onChange={(e) => setTaskF(e.target.value)} aria-label="Filter by task"><option value="">All tasks</option>{taskOptions.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>}
        <select className={selectCls} value={subjF} onChange={(e) => setSubjF(e.target.value)} aria-label="Filter by subject"><option value="">All subjects</option><option value="_">General</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </div>

      <div className="card">
        <div className="flex items-center justify-between px-4 h-11 border-b border-line text-[13px]">
          <span className="font-semibold">{list.length} session{list.length === 1 ? '' : 's'}</span>
          <span className="text-muted">Counted focus <span className="text-ink font-medium num">{fmtMinutes(total)}</span></span>
        </div>
        {groups.length === 0 ? (
          <Empty compact icon={History} title={q || taskF || subjF ? 'No sessions match these filters' : 'No sessions in this period'} body="Completed and cancelled focus sessions appear here." />
        ) : groups.map(([day, items]) => (
          <div key={day}>
            <div className="flex items-center justify-between px-4 pt-3 pb-1.5 text-xs">
              <span className="font-medium text-ink/80">{['Today', 'Yesterday'].includes(relDay(day)) ? `${relDay(day)} · ` : ''}{format(fromDateStr(day), 'EEEE, d MMM')}</span>
              <span className="text-muted num">{fmtMinutes(items.filter(isCounted).reduce((a, s) => a + s.minutes, 0))}</span>
            </div>
            <ul className="px-2 pb-2">
              {items.map((s) => {
                const subj = subjects.find((x) => x.id === s.subjectId);
                return (
                  <li key={s.id}>
                    <button onClick={() => setOpen(s)} className="w-full text-left grid grid-cols-[56px_1fr_auto] sm:grid-cols-[64px_1fr_140px_96px_70px] items-center gap-3 px-2 h-11 rounded-md hover:bg-sunken/70 transition-colors">
                      <span className="text-xs text-muted num">{fmtTime(format(parseISO(s.start), 'HH:mm'), h24)}</span>
                      <span className={cn('text-[13px] truncate', s.status === 'cancelled' && 'text-muted line-through decoration-muted/50')}>{s.taskTitle || s.label || (subj ? `${subj.name} focus` : 'General focus')}</span>
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted truncate">{subj && <span className="h-2 w-2 rounded-sm shrink-0" style={{ background: subj.color }} />}{subj?.name ?? 'General'}</span>
                      <span className="hidden sm:block">{s.status === 'cancelled' ? <Badge>Cancelled</Badge> : s.source === 'manual' ? <Badge>Logged</Badge> : <Badge tone="green">{s.kind === 'custom' ? 'Custom' : 'Focus'}</Badge>}</span>
                      <span className="text-[13px] num text-right font-medium">{fmtMinutes(s.minutes)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <Details s={open} onClose={() => setOpen(null)} />
    </div>
  );
}
