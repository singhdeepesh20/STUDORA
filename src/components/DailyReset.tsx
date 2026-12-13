import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { ArrowLeft, ArrowRight, Check, Play, Sparkles, CalendarClock } from 'lucide-react';
import type { Task } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { useUI, toast } from '@/store/ui';
import { plannedVsActual, suggestPlan, taskScore, toHHMM } from '@/lib/planner';
import { completedOn, studyMinutesOn } from '@/lib/metrics';
import { priorityMeta } from '@/lib/meta';
import { cn, fmtMinutes, fmtTime, fromDateStr, relDay, toDateStr, todayStr } from '@/lib/utils';
import { Button, Modal, Segmented, Textarea } from './ui';

export const focusGoalFor = (date: string) => {
  const s = useData.getState();
  return s.days.find((d) => d.id === date)?.focusGoalMin ?? s.profile.dailyFocusTargetMin;
};

function Steps({ n, i }: { n: number; i: number }) {
  return (
    <div className="flex gap-1.5 mb-5" aria-label={`Step ${i + 1} of ${n}`}>
      {Array.from({ length: n }, (_, k) => <span key={k} className={cn('h-1 rounded-full transition-all duration-page ease-out', k <= i ? 'w-6 bg-accent' : 'w-3 bg-line')} />)}
    </div>
  );
}

function TaskLine({ t, children }: { t: Task; children?: React.ReactNode }) {
  const subjects = useData((s) => s.subjects);
  const subj = subjects.find((x) => x.id === t.subjectId);
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="flex-1 min-w-0">
        <p className="text-[13.5px] truncate">{t.title}</p>
        <p className="text-2xs text-muted flex gap-2 flex-wrap">
          <span style={{ color: priorityMeta(t.priority).color }}>{priorityMeta(t.priority).label}</span>
          {t.due && <span className={t.due < todayStr() ? 'text-danger' : ''}>{t.due < todayStr() ? `Overdue · ${relDay(t.due)}` : relDay(t.due)}</span>}
          {subj && <span>{subj.name}</span>}
          {t.estimateMin && <span className="num">{fmtMinutes(t.estimateMin)}</span>}
        </p>
      </div>
      {children}
    </div>
  );
}

/* ------------------------------- Morning ------------------------------- */

function Morning({ onClose }: { onClose: () => void }) {
  const data = useData();
  const upsertDay = useData((s) => s.upsertDay);
  const update = useData((s) => s.update);
  const prefs = usePrefs();
  const navigate = useNavigate();
  const today = todayStr();
  const existing = data.days.find((d) => d.id === today);
  const [step, setStep] = useState(0);
  const [intention, setIntention] = useState(existing?.intention ?? '');
  const [top, setTop] = useState<string[]>(existing?.top ?? []);
  const [goal, setGoal] = useState<number>(existing?.focusGoalMin ?? data.profile.dailyFocusTargetMin ?? 120);
  const [applied, setApplied] = useState(false);
  const h24 = prefs.timeFormat === '24';

  const pool = useMemo(() => {
    const open = data.tasks.filter((t) => t.status !== 'done');
    const soon = (t: Task) => !!t.due && (fromDateStr(t.due).getTime() - fromDateStr(today).getTime()) / 86_400_000 <= 7;
    return open.filter((t) => (t.due !== null && t.due <= today) || t.myDay === today || soon(t) || (!t.due && (t.priority === 'high' || t.priority === 'urgent')) || top.includes(t.id))
      .sort((a, b) => taskScore(b, today) - taskScore(a, today)).slice(0, 12);
  }, [data.tasks, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const deadlines = useMemo(() => {
    const t = data.tasks.filter((x) => x.status !== 'done' && x.due && x.due > today && (fromDateStr(x.due).getTime() - fromDateStr(today).getTime()) / 86_400_000 <= 7).map((x) => ({ id: x.id, title: x.title, date: x.due! }));
    const e = data.exams.filter((x) => x.date >= today && (fromDateStr(x.date).getTime() - fromDateStr(today).getTime()) / 86_400_000 <= 14).map((x) => ({ id: x.id, title: `Exam: ${x.name}`, date: x.date }));
    return [...e, ...t].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [data.tasks, data.exams, today]);
  const proposal = useMemo(() => suggestPlan(data, today, { workStart: prefs.workStart, workEnd: prefs.workEnd, defaultMin: prefs.defaultTaskMin, plan: { id: today, intention, top, focusGoalMin: goal, plannedAt: null, review: null, reviewedAt: null } }),
    [data, today, prefs.workStart, prefs.workEnd, prefs.defaultTaskMin, top, goal, intention]);

  const save = (extra: object = {}) => upsertDay(today, { intention: intention.trim(), top, focusGoalMin: goal, ...extra });
  const finish = () => { save({ plannedAt: new Date().toISOString() }); };
  const next = () => { save(); setStep((s) => s + 1); };
  const titleOf = (id: string) => data.tasks.find((t) => t.id === id)?.title ?? '';
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  const footer = (primary: React.ReactNode) => (
    <div className="flex items-center justify-between gap-2 pt-5 mt-5 border-t border-line">
      {step > 0 ? <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => setStep((s) => s - 1)}>Back</Button> : <Button variant="ghost" size="sm" onClick={() => { save(); onClose(); }}>Skip for today</Button>}
      {primary}
    </div>
  );

  return (
    <div key={step} className="animate-rise">
      <Steps n={5} i={step} />
      {step === 0 && (
        <>
          <p className="text-[13px] text-muted">{format(new Date(), 'EEEE, d MMMM')}</p>
          <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.02em] mt-1">{greeting}{data.profile.name ? `, ${data.profile.name}` : ''}.</h3>
          <p className="text-[14px] text-muted mt-2">Two minutes to set up a calm, realistic day.</p>
          <label className="label mt-6" htmlFor="intent">What would make today a good day?</label>
          <Textarea id="intent" data-autofocus rows={2} value={intention} onChange={(e) => setIntention(e.target.value)} placeholder="e.g. Finish the DBMS assignment and get to bed on time" maxLength={160} />
          {footer(<Button variant="primary" size="sm" onClick={next}>Continue <ArrowRight size={14} /></Button>)}
        </>
      )}
      {step === 1 && (
        <>
          <h3 className="text-[18px] font-semibold tracking-[-0.01em]">Pick up to three that matter most</h3>
          <p className="text-[13px] text-muted mt-1">Overdue and urgent work is listed first. Everything else can wait.</p>
          {pool.length === 0 ? <p className="text-[13px] text-muted mt-4">No open tasks yet — you can add some and come back.</p> : (
            <ul className="mt-4 space-y-1 max-h-[300px] overflow-y-auto scroll-thin -mx-1 px-1">
              {pool.map((t) => {
                const on = top.includes(t.id);
                const full = !on && top.length >= 3;
                return (
                  <li key={t.id}>
                    <button type="button" disabled={full} aria-pressed={on} onClick={() => setTop((x) => (on ? x.filter((y) => y !== t.id) : [...x, t.id]))}
                      className={cn('w-full text-left px-3 py-2.5 rounded-lg border transition-[background-color,border-color] duration-micro', on ? 'border-primary/40 bg-soft/70' : 'border-line hover:bg-sunken/60', full && 'opacity-45 cursor-not-allowed')}>
                      <TaskLine t={t}>
                        <span className={cn('h-5 w-5 rounded-full border-[1.5px] flex items-center justify-center text-[10px] font-semibold shrink-0', on ? 'bg-primary border-primary text-primary-fg' : 'border-muted/50')}>{on ? top.indexOf(t.id) + 1 : ''}</span>
                      </TaskLine>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {deadlines.length > 0 && (
            <div className="mt-4 rounded-lg bg-sunken/60 p-3">
              <p className="eyebrow mb-1.5">Coming up</p>
              <ul className="space-y-0.5">{deadlines.map((d) => <li key={d.id} className="flex justify-between gap-3 text-[12.5px]"><span className="truncate">{d.title}</span><span className="text-muted shrink-0">{relDay(d.date)}</span></li>)}</ul>
            </div>
          )}
          {footer(<Button variant="primary" size="sm" onClick={next}>{top.length ? `Continue with ${top.length}` : 'Continue'} <ArrowRight size={14} /></Button>)}
        </>
      )}
      {step === 2 && (
        <>
          <h3 className="text-[18px] font-semibold tracking-[-0.01em]">How much focused time is realistic today?</h3>
          <p className="text-[13px] text-muted mt-1">Focus sessions count toward this. Hitting it is a win; missing it is just information.</p>
          <div className="flex flex-wrap gap-2 mt-5">
            {[60, 90, 120, 180, 240].map((m) => (
              <button key={m} type="button" onClick={() => setGoal(m)} aria-pressed={goal === m}
                className={cn('h-10 px-4 rounded-lg border text-[14px] font-medium num transition-colors duration-micro', goal === m ? 'border-primary/40 bg-soft text-primary' : 'border-line hover:bg-sunken/60')}>{fmtMinutes(m)}</button>
            ))}
          </div>
          {footer(<Button variant="primary" size="sm" onClick={next}>Continue <ArrowRight size={14} /></Button>)}
        </>
      )}
      {step === 3 && (
        <>
          <h3 className="text-[18px] font-semibold tracking-[-0.01em] flex items-center gap-2"><Sparkles size={16} className="text-primary" />A realistic schedule</h3>
          <p className="text-[13px] text-muted mt-1">Your top picks first, then deadlines and priority — inside working hours ({fmtTime(prefs.workStart, h24)}–{fmtTime(prefs.workEnd, h24)}), around your classes, with short breaks.</p>
          {proposal.placed.length === 0 ? <p className="text-[13px] text-muted mt-4">{proposal.unplaced.length ? 'No free time left in today’s working hours.' : 'Nothing needs scheduling right now.'}</p> : (
            <ol className="mt-4 space-y-1.5">
              {proposal.placed.map((x) => (
                <li key={x.taskId} className="flex items-center gap-3 text-[13px]">
                  <span className="w-[70px] text-muted num shrink-0">{fmtTime(toHHMM(x.start), h24)}</span>
                  <span className="w-[3px] self-stretch rounded-full bg-accent" />
                  <span className="flex-1 truncate">{top.includes(x.taskId) && <span className="text-primary font-medium">Top · </span>}{titleOf(x.taskId)}</span>
                  <span className="text-muted num">{fmtMinutes(x.minutes)}</span>
                </li>
              ))}
            </ol>
          )}
          {proposal.unplaced.length > 0 && <p className="text-xs text-muted mt-3">Won’t fit today: {proposal.unplaced.slice(0, 3).map((t) => t.title).join(', ')}{proposal.unplaced.length > 3 ? '…' : ''}. That’s fine — they’ll wait.</p>}
          {applied && <p className="text-[13px] text-primary mt-3 flex items-center gap-1.5 animate-fade-in"><Check size={14} />Added to your timeline.</p>}
          {footer(
            <div className="flex gap-2">
              <Button size="sm" onClick={next}>{applied ? 'Continue' : 'I’ll plan it myself'}</Button>
              {!applied && proposal.placed.length > 0 && <Button size="sm" variant="primary" icon={CalendarClock} onClick={() => {
                proposal.placed.forEach((x) => update('tasks', x.taskId, { scheduledDate: today, scheduledStart: toHHMM(x.start) }));
                setApplied(true);
              }}>Add to my timeline</Button>}
            </div>,
          )}
        </>
      )}
      {step === 4 && (
        <>
          <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">You’re set for today.</h3>
          {intention.trim() && <p className="text-[15px] text-ink/80 mt-3 border-l-2 border-accent pl-3">{intention.trim()}</p>}
          <dl className="grid grid-cols-2 gap-4 mt-5 text-[13px]">
            <div><dt className="text-muted text-xs">Top priorities</dt><dd className="mt-1 space-y-0.5">{top.length ? top.map((id, i) => <p key={id} className="truncate">{i + 1}. {titleOf(id)}</p>) : <p className="text-muted">None picked</p>}</dd></div>
            <div><dt className="text-muted text-xs">Focus goal</dt><dd className="mt-1 text-[18px] font-semibold num">{fmtMinutes(goal)}</dd></div>
          </dl>
          <div className="flex flex-wrap justify-end gap-2 pt-5 mt-5 border-t border-line">
            <Button size="sm" onClick={() => { finish(); onClose(); navigate('/plan'); }}>Open my plan</Button>
            {top[0] && <Button size="sm" variant="primary" icon={Play} onClick={() => { finish(); onClose(); navigate(`/focus?task=${top[0]}`); }}>Start with “{titleOf(top[0]).slice(0, 24)}{titleOf(top[0]).length > 24 ? '…' : ''}”</Button>}
            {!top[0] && <Button size="sm" variant="primary" onClick={() => { finish(); onClose(); toast('Have a good day', { tone: 'success' }); }}>Start the day</Button>}
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------- Evening ------------------------------- */

type Move = 'tomorrow' | 'someday' | 'keep';

function Evening({ onClose }: { onClose: () => void }) {
  const data = useData();
  const update = useData((s) => s.update);
  const upsertDay = useData((s) => s.upsertDay);
  const prefs = usePrefs();
  const today = todayStr();
  const tomorrow = toDateStr(addDays(new Date(), 1));
  const plan = data.days.find((d) => d.id === today);
  const [step, setStep] = useState(0);
  const done = completedOn(data.tasks, today);
  const unfinished = useMemo(() => data.tasks.filter((t) => t.status !== 'done' && ((t.due !== null && t.due <= today) || t.scheduledDate === today || t.myDay === today || plan?.top.includes(t.id))), [data.tasks, today, plan]);
  const [moves, setMoves] = useState<Record<string, Move>>({});
  useEffect(() => { setMoves(Object.fromEntries(unfinished.map((t) => [t.id, 'tomorrow' as Move]))); }, [unfinished.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [review, setReview] = useState(plan?.review ?? { achievement: '', wentWell: '', improve: '' });
  const focus = studyMinutesOn(data.sessions, today);
  const goal = plan?.focusGoalMin ?? data.profile.dailyFocusTargetMin;
  const pva = plannedVsActual(data, today, prefs.defaultTaskMin);
  const topDone = plan?.top.filter((id) => data.tasks.find((t) => t.id === id)?.status === 'done').length ?? 0;

  const applyMoves = () => {
    let n = 0;
    for (const t of unfinished) {
      const m = moves[t.id] ?? 'keep';
      if (m === 'tomorrow') { update('tasks', t.id, { due: t.due && t.due <= today ? tomorrow : t.due, scheduledDate: t.scheduledDate ? tomorrow : null, scheduledStart: null, myDay: null }); n++; }
      if (m === 'someday') { update('tasks', t.id, { due: null, scheduledDate: null, scheduledStart: null, myDay: null }); n++; }
    }
    if (n) toast(`Moved ${n} task${n === 1 ? '' : 's'}`, { tone: 'success' });
  };
  const footer = (primary: React.ReactNode) => (
    <div className="flex items-center justify-between gap-2 pt-5 mt-5 border-t border-line">
      {step > 0 ? <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => setStep((s) => s - 1)}>Back</Button> : <Button variant="ghost" size="sm" onClick={onClose}>Not now</Button>}
      {primary}
    </div>
  );

  return (
    <div key={step} className="animate-rise">
      <Steps n={4} i={step} />
      {step === 0 && (
        <>
          <p className="text-[13px] text-muted">{format(new Date(), 'EEEE, d MMMM')}</p>
          <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.02em] mt-1">Here’s what today held.</h3>
          <dl className="grid grid-cols-3 gap-3 mt-5">
            <div className="rounded-lg border border-line p-3"><dt className="text-2xs text-muted">Tasks done</dt><dd className="text-[20px] font-semibold num">{done.length}</dd>{plan?.top.length ? <p className="text-2xs text-muted">{topDone}/{plan.top.length} top picks</p> : null}</div>
            <div className="rounded-lg border border-line p-3"><dt className="text-2xs text-muted">Focused</dt><dd className="text-[20px] font-semibold num">{fmtMinutes(focus)}</dd>{goal ? <p className="text-2xs text-muted">of {fmtMinutes(goal)} goal</p> : null}</div>
            <div className="rounded-lg border border-line p-3"><dt className="text-2xs text-muted">Planned vs actual</dt><dd className="text-[20px] font-semibold num">{fmtMinutes(pva.actual)}</dd><p className="text-2xs text-muted">{pva.planned ? `of ${fmtMinutes(pva.planned)} planned` : 'nothing planned'}</p></div>
          </dl>
          {done.length > 0 && (
            <ul className="mt-4 space-y-1 max-h-[160px] overflow-y-auto scroll-thin">
              {done.map((t) => <li key={t.id} className="flex items-center gap-2 text-[13px]"><Check size={14} className="text-accent shrink-0" /><span className="truncate">{t.title}</span></li>)}
            </ul>
          )}
          {done.length === 0 && focus === 0 && <p className="text-[13px] text-muted mt-4">A quiet day. Rest counts too — tomorrow is a fresh start.</p>}
          {footer(<Button variant="primary" size="sm" onClick={() => setStep(1)}>Continue <ArrowRight size={14} /></Button>)}
        </>
      )}
      {step === 1 && (
        <>
          <h3 className="text-[18px] font-semibold tracking-[-0.01em]">Where should unfinished work go?</h3>
          <p className="text-[13px] text-muted mt-1">Unfinished isn’t failure — plans are guesses. Choose a home for each.</p>
          {unfinished.length === 0 ? <p className="text-[13px] text-primary mt-4 flex items-center gap-1.5"><Check size={14} />Nothing left over. Nicely done.</p> : (
            <>
              <div className="flex justify-end mt-3"><button className="text-xs text-muted hover:text-ink" onClick={() => setMoves(Object.fromEntries(unfinished.map((t) => [t.id, 'tomorrow' as Move])))}>All to tomorrow</button></div>
              <ul className="mt-1 space-y-2 max-h-[320px] overflow-y-auto scroll-thin">
                {unfinished.map((t) => (
                  <li key={t.id} className="rounded-lg border border-line px-3 py-2.5">
                    <TaskLine t={t}>
                      <Segmented size="sm" value={moves[t.id] ?? 'keep'} onChange={(v) => setMoves((m) => ({ ...m, [t.id]: v }))}
                        options={[{ value: 'tomorrow', label: 'Tomorrow' }, { value: 'someday', label: 'Later' }, { value: 'keep', label: 'Keep' }]} />
                    </TaskLine>
                  </li>
                ))}
              </ul>
              <p className="text-2xs text-muted mt-2">Tomorrow moves today’s or overdue due dates to tomorrow. Later removes the date (back to Inbox). Keep changes nothing.</p>
            </>
          )}
          {footer(<Button variant="primary" size="sm" onClick={() => { applyMoves(); setStep(2); }}>Continue <ArrowRight size={14} /></Button>)}
        </>
      )}
      {step === 2 && (
        <>
          <h3 className="text-[18px] font-semibold tracking-[-0.01em]">A moment to reflect</h3>
          <p className="text-[13px] text-muted mt-1">All optional. A sentence is plenty.</p>
          <div className="space-y-3 mt-4">
            <div><label className="label" htmlFor="ach">One thing you’re glad you did</label><Textarea id="ach" data-autofocus rows={2} value={review.achievement} onChange={(e) => setReview({ ...review, achievement: e.target.value })} maxLength={240} /></div>
            <div><label className="label" htmlFor="well">What went well</label><Textarea id="well" rows={2} value={review.wentWell} onChange={(e) => setReview({ ...review, wentWell: e.target.value })} maxLength={240} /></div>
            <div><label className="label" htmlFor="imp">What would make tomorrow easier</label><Textarea id="imp" rows={2} value={review.improve} onChange={(e) => setReview({ ...review, improve: e.target.value })} maxLength={240} /></div>
          </div>
          {footer(<Button variant="primary" size="sm" onClick={() => { upsertDay(today, { review, reviewedAt: new Date().toISOString() }); setStep(3); }}>Close the day <Check size={14} /></Button>)}
        </>
      )}
      {step === 3 && (
        <>
          <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">Day closed.</h3>
          <p className="text-[14px] text-muted mt-2">{done.length ? `${done.length} task${done.length === 1 ? '' : 's'} done and ${fmtMinutes(focus)} of focus.` : 'Tomorrow is ready when you are.'} Rest well.</p>
          {review.achievement.trim() && <p className="text-[15px] text-ink/80 mt-4 border-l-2 border-accent pl-3">{review.achievement.trim()}</p>}
          <div className="flex justify-end pt-5 mt-5 border-t border-line"><Button variant="primary" size="sm" onClick={onClose}>Done</Button></div>
        </>
      )}
    </div>
  );
}

export function DailyReset() {
  const { open, mode } = useUI((s) => s.reset);
  const close = useUI((s) => s.closeReset);
  return (
    <Modal open={open} onClose={close} title={mode === 'morning' ? 'Plan your day' : 'Close your day'} size="lg">
      {open && (mode === 'morning' ? <Morning onClose={close} /> : <Evening onClose={close} />)}
    </Modal>
  );
}

