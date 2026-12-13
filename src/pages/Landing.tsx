import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { MeetTheFounder } from '@/components/Founder';
import { Scene } from '@/components/landing/Scene';
import { Showcase } from '@/components/landing/Showcase';
import { Story } from '@/components/landing/Story';
import { useReveal } from '@/lib/motion';
import { Logo, Wordmark } from '@/components/shell/Logo';
import { cn } from '@/lib/utils';

const FEATURES = [
  {
    eyebrow: 'Plan',
    title: 'Know exactly what today needs.',
    body: 'Tasks, classes, study blocks and deadlines come together in one view, so every morning starts with a clear plan instead of a scattered one.',
    points: ['Natural-language quick add', 'List, board and calendar views', 'Recurring tasks and subtasks'],
    shot: 'myday',
    alt: 'STUDORA My Day view showing today’s tasks, study time and schedule',
  },
  {
    eyebrow: 'Study',
    title: 'See your whole syllabus at a glance.',
    body: 'Break every subject into chapters and topics, mark them Learning or Revised, and watch coverage build. Exam readiness is calculated from your own progress — never guessed.',
    points: ['Syllabus tracker per subject', 'Weekly study timetable', 'Exam countdowns and revision lists'],
    shot: 'study',
    alt: 'STUDORA Study Planner with subject progress and a chapter-by-chapter syllabus',
  },
  {
    eyebrow: 'Grow',
    title: 'Build habits that actually stick.',
    body: 'Small daily actions, tracked honestly. Streaks, a month view and a year-style heatmap make consistency visible — and rewarding.',
    points: ['Streaks and completion rates', 'Focus timer that logs study time', 'Goals with real milestones'],
    shot: 'habits',
    alt: 'STUDORA Habits view with a weekly check-in grid and consistency heatmap',
  },
];

const MODULES: [string, string][] = [
  ['Overview', 'Your day, your week and what’s next.'],
  ['My Day', 'A focused list for today, plus reflection.'],
  ['Calendar', 'Day, week and month — everything in one place.'],
  ['Tasks', 'Priorities, subtasks, recurrence, three views.'],
  ['Projects', 'Milestones and boards for bigger work.'],
  ['Study Planner', 'Subjects, syllabus and a weekly timetable.'],
  ['Exam Center', 'Countdowns, coverage and practice questions.'],
  ['Focus Room', 'Pomodoro sessions that count toward study time.'],
  ['Habits', 'Daily routines with streaks and heatmaps.'],
  ['Notes', 'Subject notes, resources and a daily journal.'],
  ['Finance', 'A simple student budget and savings goals.'],
  ['Goals & Analytics', 'Progress you can measure, from real activity.'],
];

function Shot({ name, alt, priority, className }: { name: string; alt: string; priority?: boolean; className?: string }) {
  // Fade the screenshot in once decoded, so it never pops in half-painted.
  const [loaded, setLoaded] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => { if (img.current?.complete) setLoaded(true); }, []);
  return (
    <div className={cn('rounded-xl border border-line bg-surface p-1.5 shadow-frame', className)}>
      <img
        ref={img} onLoad={() => setLoaded(true)}
        src={`/screens/${name}.webp`} alt={alt} width={1600} height={1000}
        loading={priority ? 'eager' : 'lazy'} decoding="async" {...(priority ? { fetchpriority: 'high' } : {})}
        className={cn('w-full h-auto rounded-[9px] border border-line/70 bg-sunken transition-opacity duration-reveal ease-out', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  );
}

export function Landing({ onStart }: { onStart: () => void }) {
  useEffect(() => { document.title = 'STUDORA — Your Life, In Sync'; }, []);
  const demo = () => { location.href = '/?demo'; };
  const year = new Date().getFullYear();
  const root = useReveal<HTMLDivElement>();
  const d = (ms: number) => ({ animationDelay: `${ms}ms` });

  const Cta = ({ className }: { className?: string }) => (
    <div className={cn('flex flex-col sm:flex-row items-center gap-3', className)}>
      <button onClick={onStart} className="group inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-fg text-[14px] font-medium hover:bg-primary-hover active:translate-y-px transition-[background-color,transform] duration-btn ease-out [box-shadow:inset_0_1px_0_rgb(255_255_255/0.1)]">
        Get Started — It’s Free <ArrowRight size={16} className="transition-transform duration-btn ease-out group-hover:translate-x-0.5" />
      </button>
      <button onClick={demo} className="inline-flex items-center h-11 px-5 rounded-lg border border-line bg-surface text-[14px] font-medium text-ink hover:bg-sunken/70 hover:border-muted/35 active:translate-y-px transition-[background-color,border-color,transform] duration-btn ease-out">
        Explore the live demo
      </button>
    </div>
  );

  return (
    <div ref={root} className="min-h-dvh bg-bg text-ink">
      <header className="sticky top-0 z-30 bg-bg/80 backdrop-blur-md border-b border-line/70">
        <nav className="max-w-[1120px] mx-auto h-16 px-5 flex items-center gap-8" aria-label="Main">
          <a href="#top" className="flex items-center gap-2.5" aria-label="STUDORA home"><Logo size={24} /><Wordmark /></a>
          <div className="hidden md:flex items-center gap-6 text-[13.5px] text-muted">
            <a href="#product" className="hover:text-ink transition-colors">Product</a>
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#principles" className="hover:text-ink transition-colors">Principles</a>
            <a href="#founder" className="hover:text-ink transition-colors">Founder</a>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={demo} className="hidden sm:inline-flex items-center h-9 px-3 rounded-md text-[13.5px] text-muted hover:text-ink transition-colors">Live demo</button>
            <button onClick={onStart} className="inline-flex items-center h-9 px-3.5 rounded-md bg-primary text-primary-fg text-[13.5px] font-medium hover:bg-primary-hover transition-colors">Get started</button>
          </div>
        </nav>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="max-w-[1120px] mx-auto px-5 pt-20 sm:pt-28 text-center">
          <p className="eyebrow text-primary tracking-[0.2em] animate-rise" style={d(0)}>STUDORA</p>
          <h1 style={d(60)} className="animate-rise mt-5 text-[44px] leading-[1.05] sm:text-[64px] sm:leading-[1.02] font-semibold tracking-[-0.035em]">Your Life,<br className="sm:hidden" /> In Sync.</h1>
          <p style={d(130)} className="animate-rise mt-5 text-[18px] sm:text-[22px] leading-snug text-ink/80 tracking-[-0.01em]">Get your life together. One day at a time.</p>
          <p style={d(190)} className="animate-rise mt-4 max-w-[520px] mx-auto text-[15px] leading-relaxed text-muted">Your studies, tasks, habits and goals — all organized in one beautiful workspace.</p>
          <div className="animate-rise" style={d(250)}><Cta className="justify-center mt-9" /></div>
          <p style={d(310)} className="animate-rise mt-5 text-xs text-muted">No account needed · No ads · Your data stays on your device</p>
        </section>

        {/* Signature 3D composition: the productivity universe assembling itself */}
        <section className="max-w-[1180px] mx-auto px-5 mt-12 sm:mt-16" aria-label="STUDORA product preview">
          <Scene mode="all" assemble interactive />
          <p className="sr-only">An illustration of STUDORA: a planner with today’s tasks, a weekly calendar, a focus timer, syllabus progress and a focus activity heatmap, arranged in layers.</p>
        </section>

        <Showcase />

        <Story />

        {/* Grounding: the real product */}
        <section className="max-w-[1180px] mx-auto px-5 mt-28 sm:mt-36" aria-labelledby="real-title">
          <div className="text-center max-w-xl mx-auto reveal">
            <p className="eyebrow text-primary">The real thing</p>
            <h2 id="real-title" className="mt-3 text-[28px] leading-[1.15] sm:text-[36px] font-semibold tracking-[-0.025em]">Calm, fast and ready to use.</h2>
            <p className="mt-3 text-[15px] text-muted">Screenshots of STUDORA itself — nothing mocked up.</p>
          </div>
          <Shot className="mt-10 reveal [--i:1]" name="dashboard" alt="The STUDORA dashboard: today’s tasks, a productivity summary, schedule, upcoming deadlines and habits" />
          <div className="mt-6 grid md:grid-cols-3 gap-6">
            {FEATURES.map((f, i) => (
              <figure key={f.shot} className="reveal" style={{ ['--i' as string]: i }}>
                <Shot name={f.shot} alt={f.alt} />
                <figcaption className="mt-3 px-1"><span className="text-[14px] font-medium">{f.eyebrow}.</span> <span className="text-[14px] text-muted">{f.title}</span></figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* All modules */}
        <section className="max-w-[1120px] mx-auto px-5 mt-28 sm:mt-36">
          <div className="max-w-xl reveal">
            <p className="eyebrow text-primary">One workspace</p>
            <h2 className="mt-3 text-[28px] leading-[1.15] sm:text-[32px] font-semibold tracking-[-0.025em]">Everything a student juggles, finally in one place.</h2>
          </div>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 border-t border-line">
            {MODULES.map(([name, desc], i) => (
              <div key={name} className="reveal py-5 border-b border-line" style={{ ['--i' as string]: i % 3 }}>
                <p className="text-[14.5px] font-medium">{name}</p>
                <p className="text-[13.5px] text-muted mt-1">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Principles */}
        <section id="principles" className="max-w-[1120px] mx-auto px-5 mt-28 sm:mt-36 scroll-mt-20">
          <div className="grid md:grid-cols-3 gap-10 md:gap-12">
            {[
              ['Free, for real.', 'Every feature is free. No trial, no premium tier, no card details — ever.'],
              ['Private by design.', 'No account and no servers. Your data lives in your browser, and you can export it any time.'],
              ['Works offline.', 'Install it like an app. After the first visit it keeps working without an internet connection.'],
            ].map(([t, desc], i) => (
              <div key={t} className="reveal" style={{ ['--i' as string]: i }}>
                <p className="text-[17px] font-semibold tracking-[-0.01em]">{t}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="reveal"><MeetTheFounder /></div>

        {/* Final CTA */}
        <section className="max-w-[1120px] mx-auto px-5 mt-28 sm:mt-36">
          <div className="reveal rounded-2xl bg-primary text-primary-fg px-6 py-16 sm:py-20 text-center">
            <h2 className="text-[30px] leading-tight sm:text-[40px] font-semibold tracking-[-0.03em]">Get your life together.<br className="sm:hidden" /> One day at a time.</h2>
            <p className="mt-4 text-[15px] text-primary-fg/75">Set up in under a minute. No sign-up required.</p>
            <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
              <button onClick={onStart} className="inline-flex justify-center items-center gap-2 h-11 px-5 rounded-lg bg-primary-fg text-primary text-[14px] font-medium hover:opacity-90 transition-opacity">Get Started — It’s Free <ArrowRight size={16} /></button>
              <button onClick={demo} className="inline-flex justify-center items-center h-11 px-5 rounded-lg border border-primary-fg/25 text-[14px] font-medium hover:bg-primary-fg/10 transition-colors">Explore the live demo</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-[1120px] mx-auto px-5 mt-20 py-10 border-t border-line flex flex-col sm:flex-row items-center gap-4 text-[13px] text-muted">
        <div className="flex items-center gap-2.5"><Logo size={20} /><Wordmark className="text-[12px]" /><span className="text-muted">· Your Life, In Sync.</span></div>
        <p className="sm:ml-auto">© {year} STUDORA. Free for every student.</p>
      </footer>
    </div>
  );
}
