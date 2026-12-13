import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, format, startOfWeek, subDays } from 'date-fns';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Segmented } from '../ui';

type Tab = 'planner' | 'focus' | 'progress';
const TABS: { value: Tab; label: string; eyebrow: string; title: string; body: string; points: string[] }[] = [
  { value: 'planner', label: 'Planner', eyebrow: 'Plan', title: 'See the week. Do the next thing.', body: 'Every class, deadline and study block on one calendar, with today’s tasks right beside it.', points: ['Tasks, subtasks and recurrence', 'List, board and calendar views', 'Natural-language quick add'] },
  { value: 'focus', label: 'Focus Room', eyebrow: 'Focus', title: 'Focus time that actually counts.', body: 'A Pomodoro timer linked to your tasks. It records real focused minutes — paused time never counts.', points: ['Focus, break and custom modes', 'Time tracked against each task', 'Daily goals without the guilt'] },
  { value: 'progress', label: 'Progress', eyebrow: 'Grow', title: 'Consistency you can see.', body: 'A year of focus in one view. Streaks, active days and trends — all calculated from what you log.', points: ['365-day activity heatmap', 'Streaks and active days', 'Honest weekly and monthly trends'] },
];

/* ------------------------------ Planner ------------------------------ */

const DAY_TASKS: [string, string, string][][] = [
  [['Linear algebra worksheet', 'Mathematics', '#2F6FB3'], ['Physics lab prep', 'Physics', '#D9822B'], ['Gym', 'Personal', '#6D5BD0']],
  [['Essay outline', 'English', '#6D5BD0'], ['Sorting algorithms quiz', 'Computer Science', '#20C982'], ['Flashcards', 'Revision', '#8A968F']],
  [['Calculus problem set 4', 'Mathematics', '#2F6FB3'], ['Read chapter 7 — Optics', 'Physics', '#D9822B'], ['Email professor', 'Admin', '#C83B3B'], ['Flashcards', 'Revision', '#8A968F']],
  [['Revise thermodynamics', 'Physics', '#D9822B'], ['Group study — DSA', 'Computer Science', '#20C982'], ['Flashcards', 'Revision', '#8A968F']],
  [['Lab report draft', 'Physics', '#D9822B'], ['Mock test', 'Mathematics', '#2F6FB3']],
  [['Portfolio: projects page', 'Personal', '#6D5BD0'], ['Weekly review', 'Routine', '#8A968F']],
  [['Plan next week', 'Routine', '#8A968F']],
];

function PlannerScene() {
  const week = startOfWeek(new Date(), { weekStartsOn: 1 });
  const todayIdx = (new Date().getDay() + 6) % 7;
  const [day, setDay] = useState(todayIdx);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const tasks = DAY_TASKS[day];
  const doneCount = tasks.filter((_, i) => done[`${day}-${i}`]).length;
  return (
    <div className="h-full flex items-center justify-center [perspective:1400px]">
      <div className="w-full max-w-[520px] [transform-style:preserve-3d] [transform:rotateX(14deg)_rotateY(-12deg)] max-sm:[transform:none]">
        <div className="scene-surface p-4" role="group" aria-label="Example week">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[13px] font-semibold">{format(week, 'MMMM')}</p>
            <p className="text-[11px] text-muted">Pick a day</p>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(week, i);
              return (
                <button key={i} type="button" onClick={() => setDay(i)} aria-pressed={day === i} aria-label={format(d, 'EEEE d MMMM')}
                  className={cn('rounded-lg py-2 text-center transition-[background-color,color,transform] duration-btn ease-out active:scale-95',
                    day === i ? 'bg-primary text-primary-fg' : 'hover:bg-sunken text-ink')}>
                  <span className={cn('block text-[10px]', day === i ? 'text-primary-fg/70' : 'text-muted')}>{format(d, 'EEE')}</span>
                  <span className="block text-[14px] font-semibold num">{format(d, 'd')}</span>
                  <span className="flex justify-center gap-0.5 mt-1 h-1">{DAY_TASKS[i].slice(0, 3).map((t, k) => <span key={k} className="h-1 w-1 rounded-full" style={{ background: day === i ? '#fff' : t[2] }} />)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div key={day} className="mt-4 space-y-2 [transform-style:preserve-3d] [transform:translateZ(40px)] max-sm:[transform:none]">
          <div className="flex items-center justify-between px-1 text-[11px] text-muted">
            <span>{day === todayIdx ? 'Today' : format(addDays(week, day), 'EEEE')}</span>
            <span className="num">{doneCount} of {tasks.length} done</span>
          </div>
          <div className="h-1 rounded-full bg-sunken overflow-hidden mx-1"><div className="h-full w-full bg-accent origin-left transition-transform duration-[600ms] ease-out" style={{ transform: `scaleX(${doneCount / tasks.length})` }} /></div>
          {tasks.map(([title, subj, color], i) => {
            const id = `${day}-${i}`;
            const isDone = !!done[id];
            return (
              <button key={id} type="button" onClick={() => setDone((d) => ({ ...d, [id]: !d[id] }))} aria-pressed={isDone}
                className="depth-card scene-surface !rounded-xl w-full text-left px-3.5 py-3 flex items-center gap-3 animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
                <span className={cn('h-[18px] w-[18px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors duration-micro', isDone ? 'bg-accent border-accent text-white' : 'border-muted/50')}>
                  {isDone && <Check size={11} strokeWidth={3} className="animate-check" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className={cn('block text-[13px] font-medium truncate transition-colors duration-btn', isDone && 'line-through text-muted')}>{title}</span>
                  <span className="text-[11px] text-muted flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-sm" style={{ background: color }} />{subj}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Focus ------------------------------- */

function FocusScene() {
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const total = (mode === 'focus' ? 25 : 5) * 60_000;
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(total);
  const [now, setNow] = useState(Date.now());
  const running = endsAt !== null;
  useEffect(() => { if (!running) setRemaining(total); }, [total]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250); // display only; time comes from timestamps
    return () => clearInterval(id);
  }, [running]);
  const left = running ? Math.max(0, endsAt! - now) : remaining;
  useEffect(() => { if (running && left === 0) { setEndsAt(null); setRemaining(0); } }, [running, left]);
  const p = 1 - left / total;
  const s = Math.ceil(left / 1000);
  const R = 120, C = 2 * Math.PI * R;
  const glow = mode === 'focus' ? '32 201 130' : '47 111 179';
  return (
    <div className="h-full flex flex-col items-center justify-center gap-6 [perspective:1400px]">
      <div className="relative [transform-style:preserve-3d] [transform:rotateX(16deg)] max-sm:[transform:none]">
        {/* soft light that brightens while running */}
        <div className="absolute -inset-16 rounded-full pointer-events-none transition-opacity duration-[600ms]"
          style={{ background: `radial-gradient(closest-side, rgb(${glow} / .22), transparent)`, opacity: running ? 1 : 0.45 }} />
        <div className="relative h-[280px] w-[280px] max-sm:h-[240px] max-sm:w-[240px] rounded-full scene-surface !rounded-full flex items-center justify-center">
          <div className="absolute inset-[18px] rounded-full bg-bg shadow-[inset_0_2px_10px_rgb(var(--shadow)/.08)]" />
          <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="140" cy="140" r={R} fill="none" stroke="rgb(var(--sunken))" strokeWidth="7" />
            <circle cx="140" cy="140" r={R} fill="none" stroke={`rgb(${glow})`} strokeWidth="7" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - p * C}
              style={{ transition: running ? 'stroke-dashoffset .3s linear, stroke .5s var(--ease-out)' : 'stroke-dashoffset .5s var(--ease-out), stroke .5s var(--ease-out)' }} />
          </svg>
          <div className="relative text-center [transform:translateZ(30px)]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{running ? (mode === 'focus' ? 'Focusing' : 'On a break') : mode === 'focus' ? 'Focus' : 'Break'}</p>
            <p className="text-[52px] leading-none font-semibold num tracking-[-0.04em] mt-2" role="timer" aria-label={`${Math.floor(s / 60)} minutes ${s % 60} seconds remaining`}>{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</p>
            <p className="text-[11px] text-muted mt-2">Calculus problem set 4</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Segmented size="sm" value={mode} onChange={(m) => { setEndsAt(null); setMode(m); }} options={[{ value: 'focus', label: 'Focus 25' }, { value: 'break', label: 'Break 5' }]} />
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Reset" onClick={() => { setEndsAt(null); setRemaining(total); }}
            className="h-10 w-10 rounded-full border border-line bg-surface text-muted hover:text-ink flex items-center justify-center transition-colors duration-micro active:translate-y-px"><RotateCcw size={15} /></button>
          <button type="button" onClick={() => { if (running) { setRemaining(left); setEndsAt(null); } else { setNow(Date.now()); setEndsAt(Date.now() + (left || total)); } }}
            className="h-10 px-6 rounded-full bg-primary text-primary-fg text-[13.5px] font-medium inline-flex items-center gap-2 hover:bg-primary-hover active:translate-y-px transition-[background-color,transform] duration-btn ease-out">
            {running ? <><Pause size={15} />Pause</> : <><Play size={15} />{left < total && left > 0 ? 'Resume' : 'Start'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Progress ------------------------------ */

/** Deterministic example activity for the last N weeks (labelled as example data in the UI). */
function exampleActivity(weeks: number) {
  const end = new Date();
  const start = startOfWeek(subDays(end, weeks * 7 - 1), { weekStartsOn: 1 });
  const out: { date: Date; min: number; sessions: number }[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i);
    if (d > end) { out.push({ date: d, min: -1, sessions: 0 }); continue; }
    const seed = Math.sin(d.getTime() / 8.64e7 * 1.37) * 10000;
    const r = seed - Math.floor(seed);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const min = r < (weekend ? 0.35 : 0.18) ? 0 : Math.round((r * (weekend ? 90 : 160)) / 5) * 5;
    out.push({ date: d, min, sessions: min ? Math.max(1, Math.round(min / 30)) : 0 });
  }
  return out;
}
const lvl = (m: number) => (m <= 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);

function ProgressScene() {
  const [weeks, setWeeks] = useState<12 | 26>(12);
  const data = useMemo(() => exampleActivity(weeks), [weeks]);
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const weekly = Array.from({ length: weeks }, (_, w) => data.slice(w * 7, w * 7 + 7).reduce((a, d) => a + Math.max(0, d.min), 0));
  const max = Math.max(1, ...weekly);
  // Chart drawn in pixel units (no non-scaling-stroke) so the draw-on animation is exact.
  const CW = 460, CH = 64;
  const xy = weekly.map((v, i) => [(i / (weeks - 1)) * CW, CH - 4 - (v / max) * (CH - 10)] as const);
  const pts = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `0,${CH} ${pts} ${CW},${CH}`;
  const active = data.filter((d) => d.min >= 15).length;
  const total = Math.round(data.reduce((a, d) => a + Math.max(0, d.min), 0) / 6) / 10;
  const show = (i: number, el: HTMLElement) => {
    const b = box.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (b) setHover({ i, x: r.left - b.left + r.width / 2, y: r.top - b.top });
  };
  const cell = weeks === 12 ? 18 : 11;
  return (
    <div ref={box} className="relative h-full flex flex-col items-center justify-center gap-5" onMouseLeave={() => setHover(null)}>
      <div className="flex items-center gap-3">
        <Segmented size="sm" value={String(weeks) as '12' | '26'} onChange={(v) => { setHover(null); setWeeks(Number(v) as 12 | 26); }} options={[{ value: '12', label: '12 weeks' }, { value: '26', label: '26 weeks' }]} />
        <span className="text-[11px] text-muted">Example data</span>
      </div>
      <div className="[perspective:1200px] w-full flex justify-center">
        <div key={weeks} className="animate-fade-in [transform-style:preserve-3d] [transform:rotateX(52deg)_rotateZ(-32deg)] max-sm:[transform:rotateX(38deg)_rotateZ(-20deg)]">
          <div className="scene-surface p-4 [transform-style:preserve-3d]">
            <div className="grid grid-flow-col grid-rows-7 [transform-style:preserve-3d]" style={{ gap: 4 }} role="grid" aria-label="Example focus activity">
              {data.map((d, i) => d.min < 0 ? <span key={i} style={{ width: cell, height: cell }} /> : (
                <button key={i} type="button" className="iso-cell rounded-[3px]" style={{ width: cell, height: cell, background: `rgb(var(--heat-${lvl(d.min)}))` }}
                  aria-label={`${format(d.date, 'd MMMM')}: ${d.min ? `${d.min} minutes` : 'no focus'}`}
                  onMouseEnter={(e) => show(i, e.currentTarget)} onFocus={(e) => show(i, e.currentTarget)} onClick={(e) => show(i, e.currentTarget)} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="w-full max-w-[460px]">
        <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full h-auto overflow-visible" aria-hidden="true">
          <polygon key={`a${weeks}`} points={area} fill="rgb(var(--accent) / .12)" className="animate-fade-in" />
          <polyline key={weeks} points={pts} fill="none" stroke="rgb(var(--accent))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
            pathLength={1} strokeDasharray="1" strokeDashoffset="1" className="animate-[draw_1s_var(--ease-out)_.15s_forwards]" />
          <circle key={`c${weeks}`} cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r="3.5" fill="rgb(var(--accent))" className="animate-fade-in" style={{ animationDelay: '900ms' }} />
        </svg>
        <div className="flex justify-between text-[11px] text-muted mt-1"><span>Weekly focus</span><span className="num">{active} active days · {total}h</span></div>
      </div>
      {hover && data[hover.i] && (
        <div role="tooltip" className="absolute z-10 pointer-events-none rounded-lg border border-line bg-surface shadow-pop px-3 py-2 text-xs animate-fade-in"
          style={{ left: hover.x, top: hover.y, transform: 'translate(-50%, calc(-100% - 10px))' }}>
          <p className="font-medium">{format(data[hover.i].date, 'EEEE, d MMMM')}</p>
          <p className="text-muted num mt-0.5">{data[hover.i].min ? `${data[hover.i].min} min · ${data[hover.i].sessions} session${data[hover.i].sessions === 1 ? '' : 's'}` : 'No focus'}</p>
        </div>
      )}
    </div>
  );
}

export function Showcase() {
  const [tab, setTab] = useState<Tab>('planner');
  const t = TABS.find((x) => x.value === tab)!;
  return (
    <section id="features" className="max-w-[1120px] mx-auto px-5 mt-28 sm:mt-36 scroll-mt-20" aria-labelledby="showcase-title">
      <div className="text-center max-w-xl mx-auto reveal">
        <p className="eyebrow text-primary">Try it</p>
        <h2 id="showcase-title" className="mt-3 text-[28px] leading-[1.15] sm:text-[36px] font-semibold tracking-[-0.025em]">Explore STUDORA.</h2>
        <p className="mt-3 text-[15px] text-muted">These are interactive — pick a day, tick a task, start the timer.</p>
      </div>
      <div className="flex justify-center mt-8 reveal [--i:1]">
        <div role="tablist" aria-label="Features" className="inline-flex p-1 rounded-lg bg-sunken border border-line">
          {TABS.map((x) => (
            <button key={x.value} role="tab" aria-selected={tab === x.value} onClick={() => setTab(x.value)}
              className={cn('h-9 px-4 rounded-md text-[13.5px] font-medium transition-[background-color,color,box-shadow] duration-micro ease-out', tab === x.value ? 'bg-surface text-ink shadow-btn ring-1 ring-line/70' : 'text-muted hover:text-ink')}>{x.label}</button>
          ))}
        </div>
      </div>
      <div className="mt-10 grid lg:grid-cols-[320px_minmax(0,1fr)] gap-10 lg:gap-14 items-center reveal [--i:2]">
        <div key={tab} className="animate-rise lg:order-1 order-2">
          <p className="eyebrow text-primary">{t.eyebrow}</p>
          <h3 className="mt-2 text-[24px] leading-tight font-semibold tracking-[-0.02em]">{t.title}</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{t.body}</p>
          <ul className="mt-5 space-y-2.5">{t.points.map((p) => <li key={p} className="flex items-center gap-2.5 text-[14px]"><Check size={15} className="text-accent shrink-0" strokeWidth={2.4} />{p}</li>)}</ul>
        </div>
        <div className="relative lg:order-2 order-1 rounded-2xl border border-line bg-gradient-to-b from-soft/50 to-transparent min-h-[480px] max-sm:min-h-[460px] p-4 sm:p-8 overflow-hidden" role="tabpanel" aria-label={`${t.label} demo`}>
          <div key={tab} className="h-full min-h-[440px] animate-pop-in">
            {tab === 'planner' && <PlannerScene />}
            {tab === 'focus' && <FocusScene />}
            {tab === 'progress' && <ProgressScene />}
          </div>
        </div>
      </div>
    </section>
  );
}
