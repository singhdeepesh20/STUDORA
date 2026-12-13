import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { addDays, format, startOfWeek } from 'date-fns';
import { cn } from '@/lib/utils';
import { afterPaint, prefersReducedMotion } from '@/lib/motion';

/**
 * The STUDORA "productivity universe": real product surfaces arranged in 3D space with CSS transforms.
 * One set of elements, several layouts (modes) — so the scroll story morphs the same objects
 * (planner → calendar → focus → progress) instead of swapping pictures.
 */
export type SceneMode = 'all' | 'plan' | 'calendar' | 'focus' | 'progress';
type El = 'board' | 'calendar' | 'task1' | 'task2' | 'task3' | 'timer' | 'syllabus' | 'streak' | 'heat';
interface T { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; s?: number; o?: number }
interface Layout { cam: { rx: number; ry: number; rz?: number; s?: number }; el: Record<El, T> }

const H = (o: Partial<T> = {}): T => ({ x: 0, y: 0, z: -140, o: 0, ...o }); // hidden, pushed back

const LAYOUTS: Record<SceneMode, Layout> = {
  all: {
    cam: { rx: 22, ry: -16, rz: 2 },
    el: {
      board: { x: 0, y: 12, z: 0 },
      calendar: { x: -335, y: -72, z: 70 },
      task1: { x: 205, y: -112, z: 120 },
      task2: { x: 235, y: -42, z: 150 },
      task3: { x: 205, y: 28, z: 180 },
      timer: { x: 280, y: 138, z: 140 },
      syllabus: { x: -275, y: 128, z: 165 },
      streak: { x: -30, y: -178, z: 215 },
      heat: { x: -40, y: 160, z: 95 },
    },
  },
  plan: {
    cam: { rx: 26, ry: -6 },
    el: {
      board: { x: 0, y: 0, z: 0 },
      task1: { x: 0, y: -84, z: 90, s: 1.12 },
      task2: { x: 0, y: -10, z: 120, s: 1.12 },
      task3: { x: 0, y: 64, z: 150, s: 1.12 },
      streak: { x: 0, y: -200, z: 170 },
      calendar: H({ x: -330, y: -60 }), timer: H({ x: 330, y: 80 }), syllabus: H({ x: -300, y: 160 }), heat: H({ y: 180 }),
    },
  },
  calendar: {
    cam: { rx: 34, ry: 2 },
    el: {
      calendar: { x: 0, y: -10, z: 90, s: 1.65 },
      board: { x: 0, y: 20, z: -50, o: 0.45 },
      task1: { x: -140, y: 34, z: 140, s: 0.62 },
      task2: { x: 10, y: 72, z: 150, s: 0.62 },
      task3: { x: 150, y: 0, z: 160, s: 0.62 },
      timer: H({ x: 330, y: 80 }), syllabus: H({ x: -300, y: 160 }), streak: H({ y: -220 }), heat: H({ y: 200 }),
    },
  },
  focus: {
    cam: { rx: 10, ry: 12 },
    el: {
      timer: { x: 0, y: -24, z: 170, s: 1.6 },
      board: { x: 0, y: 10, z: -70, o: 0.35 },
      task2: { x: 0, y: 178, z: 130 },
      task1: H({ x: -200 }), task3: H({ x: 200 }), calendar: H({ x: -330 }), syllabus: H({ x: -300, y: 160 }), streak: H({ y: -220 }), heat: H({ y: 200 }),
    },
  },
  progress: {
    cam: { rx: 46, ry: -22, rz: 4 },
    el: {
      heat: { x: 0, y: 0, z: 80, s: 1.85 },
      syllabus: { x: -255, y: -150, z: 175 },
      streak: { x: 250, y: -165, z: 195 },
      board: { x: 0, y: 10, z: -70, o: 0.3 },
      task1: H({ x: -200 }), task2: H(), task3: H({ x: 200 }), calendar: H({ x: -330 }), timer: H({ x: 330 }),
    },
  },
};

const SIZES: Record<El, [number, number]> = {
  board: [520, 330], calendar: [300, 214], task1: [250, 60], task2: [250, 60], task3: [250, 60],
  timer: [190, 190], syllabus: [178, 66], streak: [162, 54], heat: [238, 128],
};
const ORDER: El[] = ['board', 'calendar', 'heat', 'task1', 'task2', 'task3', 'timer', 'syllabus', 'streak'];
const DELAY: Record<El, number> = { board: 120, calendar: 320, heat: 440, task1: 520, task2: 600, task3: 680, timer: 820, syllabus: 960, streak: 1040 };
const MOBILE_HIDE: El[] = ['calendar', 'heat', 'streak'];

const tf = ({ x, y, z, rx = 0, ry = 0, rz = 0, s = 1 }: T, [w, h]: [number, number]) =>
  `translate(-50%, -50%) translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s})` + (w && h ? '' : '');

/* ---------------------------- Surfaces ---------------------------- */

function Board() {
  return (
    <div className="scene-surface h-full p-5 flex gap-4">
      <div className="w-9 flex flex-col items-center gap-3 pt-1">
        <span className="h-6 w-6 rounded-[7px] bg-primary" />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={cn('h-2.5 w-2.5 rounded-sm', i === 1 ? 'bg-accent' : 'bg-line')} />)}
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <div><p className="text-[10px] text-muted">{format(new Date(), 'EEEE, d MMMM')}</p><p className="text-[15px] font-semibold">Good morning, Alex</p></div>
          <span className="h-6 w-16 rounded-md bg-primary" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {['Tasks 3/5', 'Studied 1h 40m', 'Habits 2/4'].map((t) => (
            <div key={t} className="rounded-lg border border-line p-2"><p className="text-[9px] text-muted">{t.split(' ')[0]}</p><p className="text-[12px] font-semibold num">{t.split(' ').slice(1).join(' ')}</p></div>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          {[78, 64, 70, 52, 60].map((w, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full border border-line" />
              <span className="h-2 rounded bg-sunken" style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CalendarCard() {
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
  const todayIdx = (new Date().getDay() + 6) % 7;
  const ev: [number, number, number, string][] = [[0, 10, 26, '#2F6FB3'], [1, 40, 22, '#20C982'], [2, 18, 30, '#D9822B'], [3, 52, 20, '#2F6FB3'], [4, 8, 34, '#20C982'], [5, 30, 24, '#6D5BD0']];
  return (
    <div className="scene-surface h-full p-4">
      <div className="flex items-center justify-between"><p className="text-[12px] font-semibold">{format(monday, 'MMMM')}</p><p className="text-[10px] text-muted">{format(monday, 'd')} – {format(addDays(monday, 6), 'd')}</p></div>
      <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
        {days.map((d, i) => (
          <div key={i}>
            <p className="text-[9px] text-muted">{d}</p>
            <p className={cn('mx-auto mt-0.5 h-5 w-5 rounded-full text-[10px] leading-5 num', i === todayIdx ? 'bg-primary text-primary-fg' : 'text-ink')}>{format(addDays(monday, i), 'd')}</p>
            <div className="relative mt-1.5 h-[104px] rounded bg-sunken/60">
              {ev.filter((e) => e[0] === i).map((e, k) => (
                <span key={k} className="absolute left-0.5 right-0.5 rounded-[3px]" style={{ top: e[1], height: e[2], background: `${e[3]}33`, borderLeft: `2px solid ${e[3]}` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TaskCard({ title, meta, color, done, checkAt }: { title: string; meta: string; color: string; done?: boolean; checkAt?: boolean }) {
  const checked = done || checkAt;
  return (
    <div className="scene-surface h-full rounded-xl px-3.5 flex items-center gap-3">
      <span className={cn('h-[18px] w-[18px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors duration-btn', checked ? 'bg-accent border-accent text-white' : 'border-muted/50')}>
        {checked && <Check size={11} strokeWidth={3} className="animate-check" />}
      </span>
      <div className="min-w-0">
        <p className={cn('text-[12.5px] font-medium truncate transition-colors duration-btn', checked && 'line-through text-muted')}>{title}</p>
        <p className="text-[10px] text-muted flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-sm" style={{ background: color }} />{meta}</p>
      </div>
    </div>
  );
}

function TimerCard({ active }: { active: boolean }) {
  const [sec, setSec] = useState(18 * 60 + 24);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setSec((s) => (s > 0 ? s - 1 : 25 * 60)), 1000);
    return () => clearInterval(id);
  }, [active]);
  const R = 68, C = 2 * Math.PI * R;
  const p = active ? 1 - sec / (25 * 60) : 0;
  return (
    <div className="scene-surface h-full !rounded-full flex items-center justify-center relative">
      <svg viewBox="0 0 160 160" className="absolute inset-[15px] -rotate-90" aria-hidden="true">
        <circle cx="80" cy="80" r={R} fill="none" stroke="rgb(var(--sunken))" strokeWidth="6" />
        <circle cx="80" cy="80" r={R} fill="none" stroke="rgb(var(--accent))" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C - p * C} style={{ transition: 'stroke-dashoffset 1s var(--ease-out)' }} />
      </svg>
      <div className="text-center">
        <p className="text-[9px] uppercase tracking-[0.14em] text-muted">Focus</p>
        <p className="text-[30px] leading-none font-semibold num tracking-[-0.03em] mt-1">{String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}</p>
        <p className="text-[9px] text-muted mt-1.5">Calculus</p>
      </div>
    </div>
  );
}

function SyllabusChip({ active }: { active: boolean }) {
  const R = 16, C = 2 * Math.PI * R;
  return (
    <div className="scene-surface h-full rounded-xl px-3 flex items-center gap-3">
      <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={R} fill="none" stroke="rgb(var(--sunken))" strokeWidth="4" />
        <circle cx="20" cy="20" r={R} fill="none" stroke="rgb(var(--primary))" strokeWidth="4" strokeLinecap="round" strokeDasharray={C}
          strokeDashoffset={active ? C * 0.32 : C} style={{ transition: 'stroke-dashoffset 1.1s var(--ease-out)' }} />
      </svg>
      <div><p className="text-[10px] text-muted">Syllabus</p><p className="text-[14px] font-semibold num">68% covered</p></div>
    </div>
  );
}

function StreakChip() {
  return (
    <div className="scene-surface h-full rounded-xl px-3.5 flex items-center gap-2.5">
      <span className="h-7 w-7 rounded-lg bg-soft text-primary text-[13px] font-semibold flex items-center justify-center num">12</span>
      <div><p className="text-[10px] text-muted">Focus streak</p><p className="text-[12.5px] font-semibold">12 days</p></div>
    </div>
  );
}

const HEAT = Array.from({ length: 7 * 14 }, (_, i) => {
  const v = (Math.sin(i * 1.7) + Math.cos(i * 0.6) + 2) / 4; // deterministic pattern
  return i > 7 * 13 + 3 ? 0 : v < 0.3 ? 0 : v < 0.48 ? 1 : v < 0.62 ? 2 : v < 0.78 ? 3 : 4;
});
function HeatCard() {
  return (
    <div className="scene-surface h-full p-3.5">
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Focus activity</p>
      <div className="mt-2.5 grid grid-flow-col grid-rows-7 gap-[3px] w-max">
        {HEAT.map((l, i) => <span key={i} className="h-[9px] w-[9px] rounded-[2px]" style={{ background: `rgb(var(--heat-${l}))` }} />)}
      </div>
    </div>
  );
}

/* ----------------------------- Scene ----------------------------- */

export function Scene({ mode = 'all', assemble = false, interactive = false, className, children }: {
  mode?: SceneMode; assemble?: boolean; interactive?: boolean; className?: string; children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  const [narrow, setNarrow] = useState(false);
  const [phase, setPhase] = useState<'pre' | 'in' | 'live'>(() => (assemble && !prefersReducedMotion() ? 'pre' : 'live'));
  const [visible, setVisible] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Fit the 900×560 world into the container width.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => { const w = el.clientWidth; setNarrow(w < 640); setK(Math.min(1.08, w / (w < 640 ? 600 : 900))); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Assembly sequence on first view.
  useEffect(() => {
    if (phase !== 'pre') return;
    const cancel = afterPaint(() => setPhase('in'), 80);
    return cancel;
  }, [phase]);
  useEffect(() => {
    if (phase !== 'in') return;
    const t = setTimeout(() => setPhase('live'), 1700);
    return () => clearTimeout(t);
  }, [phase]);

  // Pause idle motion and the ticking timer when off-screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Gentle pointer parallax: fine pointers only, never on touch or reduced motion.
  useEffect(() => {
    if (!interactive || prefersReducedMotion() || !window.matchMedia('(pointer: fine)').matches) return;
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
        const y = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
        setTilt({ x, y });
      });
    };
    const leave = () => setTilt({ x: 0, y: 0 });
    window.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [interactive]);

  const layout = LAYOUTS[mode];
  const cam = layout.cam;
  const live = phase !== 'pre';
  const settled = phase === 'live';
  const anim = visible && settled;

  return (
    <div ref={ref} className={cn('scene max-sm:overflow-x-clip', !visible && 'is-offscreen', className)} style={{ height: 560 * k }} aria-hidden="true">
      <div className={cn('scene-light transition-opacity duration-reveal', live ? 'opacity-90' : 'opacity-0')} />
      <div className="scene-floor" />
      <div className="scene-fit" style={{ transform: `scale(${k})` }}>
        <div className="scene-cam" style={{ transform: `rotateX(${cam.rx}deg) rotateY(${cam.ry}deg) rotateZ(${cam.rz ?? 0}deg) scale(${cam.s ?? 1})` }}>
          <div className="scene-parallax" style={{ transform: `rotateX(${-tilt.y * 4}deg) rotateY(${tilt.x * 6}deg)` }}>
            <div className={cn('scene-float', (!settled || narrow) && '[animation:none]')}>
              {ORDER.map((key) => {
                if (narrow && MOBILE_HIDE.includes(key) && mode === 'all') return null;
                // Phones: a tighter, simplified composition (fewer surfaces, less spread).
                const t0 = layout.el[key];
                const t = narrow ? { ...t0, x: t0.x * 0.58, z: t0.z * 0.7 } : t0;
                const size = SIZES[key];
                const pre: T = { ...t, z: t.z + 320, y: t.y + 60, rx: (t.rx ?? 0) - 12, o: 0 };
                const cur = live ? t : pre;
                const style: CSSProperties = {
                  width: size[0], height: size[1],
                  transform: tf(cur, size),
                  opacity: cur.o ?? 1,
                  transitionDelay: phase === 'in' ? `${DELAY[key]}ms` : `${ORDER.indexOf(key) * 25}ms`,
                };
                return (
                  <div key={key} className="scene-el" style={style}>
                    {key === 'board' && <Board />}
                    {key === 'calendar' && <CalendarCard />}
                    {key === 'task1' && <TaskCard title="Revise thermodynamics" meta="Physics · Today, 5 PM" color="#D9822B" />}
                    {key === 'task2' && <TaskCard title="Calculus problem set 4" meta="Mathematics · Today, 6 PM" color="#2F6FB3" />}
                    {key === 'task3' && <TaskCard title="Read chapter 7 — Optics" meta="Physics · Done" color="#D9822B" checkAt={settled} />}
                    {key === 'timer' && <TimerCard active={anim} />}
                    {key === 'syllabus' && <SyllabusChip active={live} />}
                    {key === 'streak' && <StreakChip />}
                    {key === 'heat' && <HeatCard />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
