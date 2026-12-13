import { useState } from 'react';
import { useData } from '@/store/data';
import { toast } from '@/store/ui';
import { studyMinutesOn } from '@/lib/metrics';
import { goalPct } from '@/lib/focus';
import { cn, fmtMinutes, todayStr } from '@/lib/utils';
import { Ring, SectionHeader } from '../ui';
import { CountUp } from '@/lib/motion';

const OPTIONS = [60, 120, 180, 240];

export function GoalCard() {
  const sessions = useData((s) => s.sessions);
  const goal = useData((s) => s.days.find((d) => d.id === todayStr())?.focusGoalMin ?? s.profile.dailyFocusTargetMin);
  const upsertDay = useData((s) => s.upsertDay);
  const setProfile = useData((s) => s.setProfile);
  const [custom, setCustom] = useState('');
  const mins = studyMinutesOn(sessions, todayStr());
  const p = goalPct(mins, goal);
  const done = goal > 0 && mins >= goal;

  return (
    <section className="card">
      <SectionHeader title="Daily focus goal" />
      <div className="px-4 pb-4">
        <div className="flex items-center gap-4">
          <Ring value={p} size={64} stroke={6} raised><span className="text-[13px] font-semibold num">{goal ? `${p}%` : '—'}</span></Ring>
          <div className="min-w-0">
            <p className="text-[20px] leading-7 font-semibold num"><CountUp id="goal-mins" value={mins} format={(n) => fmtMinutes(n)} /></p>
            <p className="text-xs text-muted">{goal ? <>of {fmtMinutes(goal)} today{!done && ` · ${fmtMinutes(goal - mins)} to go`}</> : 'No goal set'}</p>
          </div>
        </div>
        {done && <p className="mt-3 text-[13px] text-primary bg-soft/70 rounded-md px-3 py-2 animate-fade-in">Goal reached for today. Anything more is a bonus.</p>}
        <div className="flex flex-wrap gap-1.5 mt-4" role="group" aria-label="Set daily goal">
          {OPTIONS.map((m) => (
            <button key={m} onClick={() => { setProfile({ dailyFocusTargetMin: m }); upsertDay(todayStr(), { focusGoalMin: m }); }} aria-pressed={goal === m}
              className={cn('h-7 px-2.5 rounded-md border text-xs font-medium num transition-colors', goal === m ? 'border-primary/40 bg-soft text-primary' : 'border-line text-muted hover:text-ink')}>{m / 60}h</button>
          ))}
          <form onSubmit={(e) => {
            e.preventDefault();
            const h = Number(custom);
            if (!Number.isFinite(h) || h <= 0 || h > 16) { toast('Enter between 0.25 and 16 hours', { tone: 'error' }); return; }
            setProfile({ dailyFocusTargetMin: Math.round(h * 60) }); upsertDay(todayStr(), { focusGoalMin: Math.round(h * 60) }); setCustom('');
          }}>
            <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="decimal" placeholder="Custom h" aria-label="Custom goal in hours"
              className={cn('h-7 w-[84px] px-2 rounded-md border text-xs num bg-surface focus:outline-none focus:border-primary/50', goal && !OPTIONS.includes(goal) ? 'border-primary/40' : 'border-line')} />
          </form>
        </div>
      </div>
    </section>
  );
}
