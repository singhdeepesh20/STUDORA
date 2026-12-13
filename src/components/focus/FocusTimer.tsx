import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, SkipForward, CheckCircle2, Flag, Folder } from 'lucide-react';
import { useTimer, timerRemaining, fmtClock, focusedMs, isFocusPhase, phaseMinutes, type Phase } from '@/store/timer';
import { useData } from '@/store/data';
import { toast, confirm } from '@/store/ui';
import { fmtMinutes, cn } from '@/lib/utils';
import { Button, Segmented } from '../ui';

const MODES: { value: Phase; label: string }[] = [
  { value: 'focus', label: 'Focus' }, { value: 'short', label: 'Short break' }, { value: 'long', label: 'Long break' }, { value: 'custom', label: 'Custom' },
];
const QUICK = [15, 25, 30, 45, 50, 60];

export function FocusTimer() {
  const t = useTimer();
  const task = useData((s) => (t.taskId ? s.tasks.find((x) => x.id === t.taskId) : undefined));
  const subject = useData((s) => s.subjects.find((x) => x.id === (task?.subjectId ?? t.subjectId)));
  const project = useData((s) => (task?.projectId ? s.projects.find((p) => p.id === task.projectId) : undefined));
  const toggleTask = useData((s) => s.toggleTask);
  const [customInput, setCustomInput] = useState('');
  // One-off, quiet celebration when a focus session completes (visual only — never affects timing).
  const [celebrate, setCelebrate] = useState(false);
  const prevDone = useRef(t.completedFocus);
  useEffect(() => {
    if (t.completedFocus > prevDone.current) {
      setCelebrate(true);
      const id = setTimeout(() => setCelebrate(false), 2200);
      prevDone.current = t.completedFocus;
      return () => clearTimeout(id);
    }
    prevDone.current = t.completedFocus;
  }, [t.completedFocus]);

  const focusType = isFocusPhase(t.phase);
  const active = t.status !== 'idle';
  const ms = timerRemaining(t);
  const total = phaseMinutes(t, t.phase) * 60_000;
  const progress = total ? Math.min(100, ((total - ms) / total) * 100) : 0;
  const focused = focusedMs(t, t.now);
  const R = 118, C = 2 * Math.PI * R, SIZE = 2 * R + 16;
  const cycle = t.completedFocus % t.longEvery;
  const phaseLabel = MODES.find((m) => m.value === t.phase)!.label;

  const changeMode = async (p: Phase) => {
    if (p === t.phase) return;
    if (focusType && active) {
      const ok = await confirm({ title: 'End this focus session?', body: focused >= 60_000 ? `You’ve focused for ${fmtMinutes(focused / 60_000)}. Switching modes cancels the session — it’s kept in history but won’t count toward your focus time.` : 'Switching modes resets the timer.', confirmLabel: 'Switch mode' });
      if (!ok) return;
    }
    t.setPhase(p);
  };

  const doReset = async () => {
    if (focusType && active && focused >= 60_000) {
      const ok = await confirm({ title: 'Reset this session?', body: `${fmtMinutes(focused / 60_000)} of focus will be marked as cancelled and won’t count. Use “Complete session” to keep it.`, confirmLabel: 'Reset', danger: true });
      if (!ok) return;
    }
    t.reset();
  };

  const completeSession = () => {
    if (focused < 60_000) { toast('Sessions under a minute aren’t recorded', { tone: 'error' }); return; }
    if (t.completeSession()) toast(`Saved ${fmtMinutes(focused / 60_000)} of focus${task ? ` on “${task.title}”` : ''}`, { tone: 'success' });
  };

  const completeTask = async () => {
    if (!task) return;
    if (focusType && active) {
      if (focused >= 60_000) t.completeSession(); else t.reset();
    }
    if (task.status !== 'done') toggleTask(task.id);
    useTimer.getState().selectTask(null);
    toast(`Completed “${task.title}”`, { tone: 'success' });
  };

  return (
    <section className="card p-5 sm:p-8 flex flex-col items-center" aria-label="Focus timer">
      <Segmented value={t.phase} onChange={changeMode} options={MODES} size="sm" className="max-w-full overflow-x-auto" />

      {t.phase === 'custom' && !active && (
        <div className="flex flex-wrap justify-center gap-1.5 mt-4" role="group" aria-label="Custom duration">
          {QUICK.map((m) => (
            <button key={m} onClick={() => t.configure({ customMin: m })} aria-pressed={t.customMin === m}
              className={cn('h-7 px-2.5 rounded-md border text-xs font-medium num transition-colors', t.customMin === m ? 'border-primary/40 bg-soft text-primary' : 'border-line text-muted hover:text-ink')}>{m}m</button>
          ))}
          <form className="flex" onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(customInput));
            if (!Number.isFinite(n) || n < 1 || n > 240) { toast('Choose 1–240 minutes', { tone: 'error' }); return; }
            t.configure({ customMin: n }); setCustomInput('');
          }}>
            <input value={customInput} onChange={(e) => setCustomInput(e.target.value)} inputMode="numeric" placeholder="Custom" aria-label="Custom minutes"
              className={cn('h-7 w-[76px] px-2 rounded-md border text-xs num bg-surface focus:outline-none focus:border-primary/50', !QUICK.includes(t.customMin) ? 'border-primary/40' : 'border-line')} />
          </form>
        </div>
      )}

      <div className="relative my-7 w-full" style={{ maxWidth: SIZE }}>
        {/* Dimensional dial: soft phase-coloured light, a raised base and a recessed face. */}
        <div aria-hidden="true" className="absolute -inset-8 rounded-full pointer-events-none transition-[opacity,background] duration-[600ms] ease-out"
          style={{ background: `radial-gradient(closest-side, ${focusType ? 'rgb(var(--accent) / .16)' : 'rgb(var(--info) / .16)'}, transparent)`, opacity: t.status === 'running' ? 1 : 0.5 }} />
        <div aria-hidden="true" className="absolute inset-[2%] rounded-full bg-surface border border-line shadow-[0_24px_48px_-28px_rgb(var(--shadow)/.35),0_2px_6px_-2px_rgb(var(--shadow)/.08)] dark:shadow-[0_24px_48px_-24px_rgb(0_0_0/.7)]" />
        <div aria-hidden="true" className="absolute inset-[11%] rounded-full bg-bg shadow-[inset_0_2px_12px_rgb(var(--shadow)/.07)] dark:shadow-[inset_0_2px_12px_rgb(0_0_0/.4)]" />
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="relative -rotate-90 w-full h-auto" aria-hidden="true">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="rgb(var(--sunken))" strokeWidth={6} />
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={focusType ? 'rgb(var(--accent))' : 'rgb(var(--info))'} strokeWidth={6} strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C - (progress / 100) * C} opacity={progress > 0 ? 1 : 0}
            style={{ transition: t.status === 'running' ? 'stroke-dashoffset .5s linear, stroke .4s var(--ease-out), opacity .2s' : 'stroke-dashoffset .45s var(--ease-out), stroke .4s var(--ease-out), opacity .2s' }} />
        </svg>
        {celebrate && <span aria-hidden="true" className="absolute inset-[6px] rounded-full border-2 border-accent animate-ripple pointer-events-none" />}
        <div key={t.phase} className="absolute inset-0 flex flex-col items-center justify-center text-center px-8 animate-fade-in">
          <p className={cn('eyebrow transition-colors duration-btn', celebrate && 'text-primary')} aria-live="polite">{celebrate ? 'Session complete' : t.status === 'paused' ? 'Paused' : phaseLabel}</p>
          <p className="text-[56px] sm:text-[64px] leading-none font-semibold tracking-[-0.04em] num mt-2" role="timer" aria-live="off" aria-label={`${fmtClock(ms)} remaining`}>{fmtClock(ms)}</p>
          {focusType && active && <p className="text-xs text-muted mt-3 num">Focused {fmtMinutes(focused / 60_000)}</p>}
          {!focusType && <p className="text-xs text-muted mt-3">Step away from the screen</p>}
        </div>
      </div>

      {/* Session context */}
      <div className="text-center min-h-[52px] max-w-sm">
        {focusType ? (
          task ? (
            <>
              <p className="text-[15px] font-medium leading-snug">{task.title}</p>
              <p className="text-xs text-muted mt-1 flex items-center justify-center gap-2 flex-wrap">
                {subject && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: subject.color }} />{subject.name}</span>}
                {project && <span className="inline-flex items-center gap-1"><Folder size={11} />{project.name}</span>}
                {!subject && !project && <span>No subject</span>}
              </p>
            </>
          ) : (
            <p className="text-[13px] text-muted">{subject ? `General focus · ${subject.name}` : 'No task selected — pick one from your planner to track time against it.'}</p>
          )
        ) : <p className="text-[13px] text-muted">{t.phase === 'long' ? 'Long break — you’ve earned it.' : 'Short break'}</p>}
      </div>

      <div className="flex items-center gap-1.5 mt-3" aria-label={`Session ${cycle + 1} of ${t.longEvery} before a long break`}>
        {Array.from({ length: t.longEvery }, (_, i) => (
          <span key={i} className={cn('h-1.5 rounded-full transition-[width,background-color] duration-page ease-out', i < cycle ? 'w-5 bg-accent' : i === cycle && focusType ? 'w-5 bg-accent/35' : 'w-1.5 bg-line')} />
        ))}
      </div>

      <div className="flex items-center gap-3 mt-6">
        <Button size="icon" variant="ghost" icon={RotateCcw} aria-label="Reset" data-tip="Reset" onClick={doReset} disabled={!active} />
        {t.status === 'running'
          ? <Button variant="primary" className="h-12 px-9 text-[15px] min-w-[150px] justify-center" icon={Pause} onClick={t.pause}>Pause</Button>
          : <Button variant="primary" className="h-12 px-9 text-[15px] min-w-[150px] justify-center" icon={Play} onClick={t.start}>{t.status === 'paused' ? 'Resume' : 'Start'}</Button>}
        <Button size="icon" variant="ghost" icon={SkipForward} aria-label="Skip to next session" data-tip="Skip" onClick={async () => {
          if (focusType && active && focused >= 60_000 && !(await confirm({ title: 'Skip this session?', body: 'Skipping cancels the current focus session. Use “Complete session” to keep the time.', confirmLabel: 'Skip' }))) return;
          t.skip();
        }} />
      </div>

      {(focusType && active) || task ? (
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 mt-5">
          {focusType && active && <button className="text-xs text-muted hover:text-primary inline-flex items-center gap-1.5 transition-colors" onClick={completeSession}><Flag size={13} />Complete session</button>}
          {task && <button className="text-xs text-muted hover:text-primary inline-flex items-center gap-1.5 transition-colors" onClick={completeTask}><CheckCircle2 size={13} />Mark task complete</button>}
        </div>
      ) : null}
    </section>
  );
}
