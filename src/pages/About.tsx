import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Logo } from '@/components/shell/Logo';
import { NAV } from '@/components/shell/nav';
import { FOUNDER, FounderEmailButton, MeetTheFounder } from '@/components/Founder';

const MODULE_COPY: Record<string, string> = {
  '/': 'Your day, your week and what needs attention next.',
  '/my-day': 'A focused list for today, plus a short reflection.',
  '/calendar': 'Classes, study blocks, deadlines and exams together.',
  '/tasks': 'Priorities, subtasks and recurrence in list, board or calendar.',
  '/projects': 'Milestones and boards for anything bigger than a task.',
  '/study': 'Subjects, chapter-by-chapter syllabus and a weekly timetable.',
  '/exams': 'Countdowns, syllabus coverage and practice questions.',
  '/focus': 'A Pomodoro timer that tracks real time against your tasks.',
  '/notes': 'Subject notes, resources and a daily journal.',
  '/habits': 'Daily routines with streaks and a consistency heatmap.',
  '/vision': 'Vision boards and life goals, connected to your daily tasks.',
  '/vision/boards': 'Visual boards for the life you’re building.',
  '/vision/goals': 'Life goals with milestones, linked tasks and habits.',
  '/finance': 'A simple student budget and savings goals.',
  '/analytics': 'Trends calculated only from what you’ve logged.',
};

const PRINCIPLES: [string, string][] = [
  ['Free, for real.', 'Every feature is free. No trial, no premium tier and no card details — ever.'],
  ['Private by design.', 'No account and no servers. Your data lives in this browser and you can export it any time.'],
  ['Works offline.', 'Install it like an app. After the first visit it keeps working without a connection.'],
  ['Honest numbers.', 'Every score, streak and chart is calculated from what you actually log. Nothing is estimated or invented.'],
];

export default function About() {
  return (
    <div className="max-w-[960px] mx-auto overflow-x-clip">
      {/* Intro */}
      <header className="pt-2 sm:pt-6">
        <Logo size={44} />
        <p className="eyebrow text-primary tracking-[0.16em] mt-6">About STUDORA</p>
        <h1 className="mt-3 text-[34px] leading-[1.08] sm:text-[48px] sm:leading-[1.04] font-semibold tracking-[-0.035em]">Your Life, In Sync.</h1>
        <p className="mt-5 max-w-[620px] text-[16px] sm:text-[17px] leading-relaxed text-ink/75">
          STUDORA is a free, private workspace for students — your studies, tasks, habits and goals, organized in one calm place. Get your life together, one day at a time.
        </p>
        <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
          {[['Version', '1.0'], ['Price', 'Free, every feature'], ['Account', 'Not required'], ['Your data', 'Stored on this device']].map(([k, v]) => (
            <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium mt-0.5">{v}</dd></div>
          ))}
        </dl>
      </header>

      {/* Why */}
      <section className="mt-16 sm:mt-20 pt-10 border-t border-line grid md:grid-cols-[260px_minmax(0,1fr)] gap-6 md:gap-12" aria-labelledby="why">
        <div>
          <p className="eyebrow">Why it exists</p>
          <h2 id="why" className="mt-2 text-[22px] leading-snug font-semibold tracking-[-0.02em]">Built for the way students actually work.</h2>
        </div>
        <div className="space-y-4 text-[15px] leading-[1.7] text-ink/80 max-w-[600px]">
          <p>A typical week means assignments in one app, a timetable in another, revision notes somewhere else and goals nowhere at all. The good tools are often built for companies and priced for them too.</p>
          <p>STUDORA brings that week into a single workspace: plan the day, track your syllabus, focus with a timer that records real time, and build habits — with every number based on what you actually did.</p>
          <p>It’s designed to stay out of your way: fast, quiet, keyboard-friendly and just as usable on a phone as on a laptop.</p>
        </div>
      </section>

      {/* What's inside */}
      <section className="mt-16 sm:mt-20 pt-10 border-t border-line" aria-labelledby="inside">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">What’s inside</p>
            <h2 id="inside" className="mt-2 text-[22px] leading-snug font-semibold tracking-[-0.02em]">One workspace, thirteen tools.</h2>
          </div>
        </div>
        <ul className="mt-6 grid sm:grid-cols-2 gap-x-10 border-t border-line">
          {NAV.flatMap((g) => g.items).map((it) => (
            <li key={it.to} className="border-b border-line">
              <Link to={it.to} className="group flex items-start gap-3.5 py-4 -mx-2 px-2 rounded-md hover:bg-sunken/50 transition-colors">
                <span className="h-8 w-8 rounded-md border border-line bg-surface flex items-center justify-center text-muted group-hover:text-primary transition-colors shrink-0">
                  <it.icon size={15} strokeWidth={1.8} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-medium">{it.label}</span>
                  <span className="block text-[13px] text-muted mt-0.5">{MODULE_COPY[it.to]}</span>
                </span>
                <ArrowRight size={14} className="mt-1 text-muted/50 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Principles */}
      <section className="mt-16 sm:mt-20 pt-10 border-t border-line" aria-labelledby="principles">
        <p className="eyebrow">Principles</p>
        <h2 id="principles" className="mt-2 text-[22px] leading-snug font-semibold tracking-[-0.02em]">What STUDORA will always be.</h2>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {PRINCIPLES.map(([t, d]) => (
            <div key={t} className="border-l-2 border-accent/60 pl-4">
              <p className="text-[15px] font-semibold tracking-[-0.01em]">{t}</p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Founder */}
      <div className="mt-16 sm:mt-20 pt-12 sm:pt-16 border-t border-line">
        <MeetTheFounder className="" />
      </div>

      {/* Contact */}
      <section className="mt-16 sm:mt-20 rounded-xl border border-line bg-surface p-6 sm:p-8" aria-labelledby="contact">
        <div>
          <div>
            <h2 id="contact" className="text-[17px] font-semibold tracking-[-0.01em]">Questions, ideas or feedback?</h2>
            <p className="text-[14px] text-muted mt-1 leading-relaxed">Reach out to {FOUNDER.name.split(' ')[0]} directly — feedback helps decide what gets built next.</p>
            <div className="flex flex-wrap gap-2 mt-5">
              <FounderEmailButton />
              {FOUNDER.links.map((l) => (
                <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded-md border border-line bg-surface text-[13.5px] font-medium hover:border-primary/40 hover:bg-soft/50 transition-colors">
                  <l.icon size={15} strokeWidth={1.8} className="text-muted" />{l.label}<ArrowUpRight size={13} className="text-muted/70" /><span className="sr-only">(opens in a new tab)</span>
                </a>
              ))}
              <Link to="/" className="inline-flex items-center gap-2 h-9 px-3.5 rounded-md bg-primary text-primary-fg text-[13.5px] font-medium hover:bg-primary-hover transition-colors">Back to workspace</Link>
            </div>
          </div>
        </div>
      </section>

      <p className="mt-10 text-center text-xs text-muted">© {new Date().getFullYear()} STUDORA · Your Life, In Sync.</p>
    </div>
  );
}
