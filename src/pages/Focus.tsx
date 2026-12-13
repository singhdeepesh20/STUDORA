import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Settings2, Volume2, VolumeX, Flame, Timer as TimerIcon } from 'lucide-react';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { useTimer } from '@/store/timer';
import { isCounted, sessionDay, studyMinutesOn } from '@/lib/metrics';
import { focusByDay, streaks } from '@/lib/focus';
import { cn, fmtMinutes, fmtTime, todayStr } from '@/lib/utils';
import { Button, Empty, SectionHeader } from '@/components/ui';
import { FocusTimer } from '@/components/focus/FocusTimer';
import { TaskPicker } from '@/components/focus/TaskPicker';
import { GoalCard } from '@/components/focus/GoalCard';
import { FocusSettings } from '@/components/focus/FocusSettings';
import { FocusHistory } from '@/components/focus/FocusHistory';
import { themeById } from '@/lib/themes';
import { AtmosphereMini } from '@/components/Atmosphere';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

const FocusInsights = lazy(() => import('@/components/focus/FocusInsights'));

type View = 'focus' | 'insights' | 'history';
const VIEWS: { value: View; label: string }[] = [{ value: 'focus', label: 'Focus' }, { value: 'insights', label: 'Insights' }, { value: 'history', label: 'History' }];

function TodaySessions() {
  const sessions = useData((s) => s.sessions);
  const subjects = useData((s) => s.subjects);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const today = todayStr();
  const list = useMemo(() => sessions.filter((s) => sessionDay(s) === today).sort((a, b) => b.start.localeCompare(a.start)), [sessions, today]);
  return (
    <section className="card">
      <SectionHeader title={<>Today’s sessions <span className="text-muted font-normal num ml-1">{list.filter(isCounted).length}</span></>} />
      {list.length === 0 ? <Empty compact icon={TimerIcon} title="No sessions yet today" body="Pick a task, press Start, and your focus time is tracked automatically." /> : (
        <ul className="px-2 pb-2">
          {list.map((s) => {
            const subj = subjects.find((x) => x.id === s.subjectId);
            return (
              <li key={s.id} className="flex items-center gap-3 px-2 h-10 text-[13px]">
                <span className="w-[62px] shrink-0 text-xs text-muted num whitespace-nowrap">{fmtTime(format(parseISO(s.start), 'HH:mm'), h24)}</span>
                <span className="h-2 w-2 rounded-sm shrink-0" style={{ background: subj?.color ?? 'rgb(var(--line))' }} />
                <span className={cn('flex-1 truncate', s.status === 'cancelled' && 'text-muted line-through decoration-muted/50')}>{s.taskTitle || s.label || subj?.name || 'General focus'}</span>
                {s.status === 'cancelled' && <span className="text-2xs text-muted">cancelled</span>}
                <span className="num font-medium">{fmtMinutes(s.minutes)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function Focus() {
  const sessions = useData((s) => s.sessions);
  const focusSound = usePrefs((s) => s.focusSound);
  const setPrefs = usePrefs((s) => s.set);
  const [params, setParams] = useSearchParams();
  const view = (params.get('view') as View) || 'focus';
  const [settings, setSettings] = useState(false);
  const today = todayStr();
  const todayMin = studyMinutesOn(sessions, today);
  const todayCount = sessions.filter((s) => isCounted(s) && sessionDay(s) === today).length;
  const st = useMemo(() => streaks(focusByDay(sessions), today), [sessions, today]);

  // Deep link from a task: /focus?task=<id>
  useEffect(() => {
    const id = params.get('task');
    if (!id) return;
    useTimer.getState().selectTask(id);
    const p = new URLSearchParams(params); p.delete('task'); setParams(p, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setView = (v: View) => { const p = new URLSearchParams(params); if (v === 'focus') p.delete('view'); else p.set('view', v); setParams(p, { replace: true }); };

  const focusTheme = themeById(usePrefs((s) => s.focusTheme));
  return (
    <div {...(focusTheme ? { 'data-theme': focusTheme.id, 'data-focus-theme': '' } : {})}
      className={cn(focusTheme && 'relative isolate overflow-hidden rounded-2xl border border-line bg-bg text-ink p-4 sm:p-6 -mx-1 sm:mx-0 min-h-[calc(100dvh-7rem)]', focusTheme?.mode === 'dark' && 'dark')}>
      {focusTheme && <AtmosphereMini kind={focusTheme.atmosphere} />}
      <div className="relative z-[1]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="text-[20px] leading-7 font-semibold">Focus Room</h1>
          <p className="text-[13px] text-muted mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span><span className="text-ink font-medium num">{fmtMinutes(todayMin)}</span> focused today</span>
            <span className="text-line">·</span>
            <span><span className="text-ink font-medium num">{todayCount}</span> session{todayCount === 1 ? '' : 's'}</span>
            <span className="text-line">·</span>
            <span className="inline-flex items-center gap-1"><Flame size={13} className={st.current ? 'text-warn' : ''} /><span><span className="text-ink font-medium num">{st.current}</span>-day streak</span></span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Focus Room views" className="inline-flex p-0.5 rounded-md bg-sunken border border-line">
            {VIEWS.map((v) => (
              <button key={v.value} role="tab" aria-selected={view === v.value} onClick={() => setView(v.value)}
                className={cn('h-8 px-3 rounded-[5px] text-[13px] font-medium transition-all', view === v.value ? 'bg-surface text-ink shadow-btn ring-1 ring-line/70' : 'text-muted hover:text-ink')}>{v.label}</button>
            ))}
          </div>
          <Button variant="ghost" size="icon" icon={focusSound ? Volume2 : VolumeX} aria-label={focusSound ? 'Mute sounds' : 'Unmute sounds'} data-tip={focusSound ? 'Mute' : 'Unmute'} onClick={() => setPrefs({ focusSound: !focusSound })} />
          <Button variant="ghost" size="icon" icon={Settings2} aria-label="Focus settings" data-tip="Settings" onClick={() => setSettings(true)} />
        </div>
      </div>

      {view === 'focus' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
            <FocusTimer />
            <TaskPicker />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
            <TodaySessions />
            <GoalCard />
          </div>
        </div>
      )}
      {view === 'insights' && <Suspense fallback={<PageSkeleton />}><FocusInsights /></Suspense>}
      {view === 'history' && <FocusHistory />}

      <FocusSettings open={settings} onClose={() => setSettings(false)} />
      </div>
    </div>
  );
}
