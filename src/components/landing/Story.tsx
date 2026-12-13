import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Scene, type SceneMode } from './Scene';

const STEPS: { mode: SceneMode; eyebrow: string; title: string; body: string }[] = [
  { mode: 'plan', eyebrow: '01 · Plan', title: 'Start with what matters today.', body: 'Capture everything once. STUDORA lifts today’s priorities to the top so the rest can wait without being forgotten.' },
  { mode: 'calendar', eyebrow: '02 · Schedule', title: 'Give every task a place in your week.', body: 'Tasks settle into your calendar alongside classes, study blocks and exams — one honest view of your time.' },
  { mode: 'focus', eyebrow: '03 · Focus', title: 'Then give one thing your full attention.', body: 'Pick a task and start the timer. Focused minutes are tracked against that task — breaks and pauses never count.' },
  { mode: 'progress', eyebrow: '04 · Progress', title: 'Watch consistency build.', body: 'Every focused day adds to your heatmap, streaks and syllabus coverage — calculated from what you actually did.' },
  { mode: 'all', eyebrow: '05 · In sync', title: 'One calm system for your whole life.', body: 'Plans, time, focus and progress, connected. That’s what “in sync” means.' },
];

/** Scroll-directed story. The sticky scene follows the step being read — scrolling is never locked. */
export function Story() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
    }, { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="product" className="max-w-[1180px] mx-auto px-5 mt-28 sm:mt-36 scroll-mt-20" aria-labelledby="story-title">
      <div className="max-w-xl reveal">
        <p className="eyebrow text-primary">How it fits together</p>
        <h2 id="story-title" className="mt-3 text-[28px] leading-[1.15] sm:text-[36px] font-semibold tracking-[-0.025em]">From scattered to in sync.</h2>
      </div>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-12 mt-6">
        <ol className="relative">
          {STEPS.map((s, i) => (
            <li key={s.mode + i} data-step={i} ref={(el) => { refs.current[i] = el as HTMLDivElement | null; }}
              className="lg:min-h-[72vh] flex flex-col justify-center py-10 lg:py-0">
              <div className={cn('transition-[opacity,transform] duration-reveal ease-out lg:pl-6 lg:border-l-2', active === i ? 'lg:opacity-100 lg:border-accent' : 'lg:opacity-40 lg:border-line')}>
                <p className="eyebrow text-primary">{s.eyebrow}</p>
                <h3 className="mt-2 text-[22px] sm:text-[26px] leading-tight font-semibold tracking-[-0.02em]">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted max-w-[440px]">{s.body}</p>
              </div>
              {/* Phones & tablets: each step gets its own static composition instead of a sticky scene. */}
              <div className="lg:hidden mt-6"><Scene mode={s.mode} /></div>
            </li>
          ))}
        </ol>
        <div className="hidden lg:block">
          <div className="sticky top-[12vh] h-[76vh] flex items-center">
            <Scene mode={STEPS[active].mode} interactive className="w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
