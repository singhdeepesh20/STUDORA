import { Link, useLocation } from 'react-router-dom';
import { Moon, Plus, Search, Sun, Timer, AlertTriangle } from 'lucide-react';
import { usePrefs, useResolvedDark } from '@/store/prefs';
import { toast, useUI } from '@/store/ui';
import { useTimer, timerRemaining, fmtClock, isFocusPhase } from '@/store/timer';
import { useData } from '@/store/data';
import { Button } from '../ui';
import { ALL_NAV } from './nav';
import { Logo } from './Logo';
import { cn } from '@/lib/utils';

function TimerPill() {
  const t = useTimer();
  if (t.status === 'idle') return null;
  const ms = timerRemaining(t);
  return (
    <Link to="/focus" data-tip="Open Focus Room" className={cn('inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[13px] font-medium num border transition-colors',
      isFocusPhase(t.phase) ? 'border-accent/30 bg-soft text-primary hover:bg-soft/70' : 'border-info/20 bg-info/10 text-info')}>
      <Timer size={14} />
      {fmtClock(ms)}<span className="hidden sm:inline font-normal opacity-70">{t.status === 'paused' ? 'paused' : isFocusPhase(t.phase) ? 'focus' : 'break'}</span>
    </Link>
  );
}

export function Topbar() {
  const { pathname } = useLocation();
  const setPrefs = usePrefs((s) => s.set);
  const setPalette = useUI((s) => s.setPalette);
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const saveError = useData((s) => s.saveError);
  const loadError = useData((s) => s.loadError);
  const current = ALL_NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)));
  const isDark = useResolvedDark((s) => s.dark);

  return (
    <header className="sticky top-0 z-20 h-14 bg-bg/80 backdrop-blur-md border-b border-line/80">
      <div className="h-full max-w-[1280px] mx-auto flex items-center gap-1.5 px-4 lg:px-10">
        <div className="lg:hidden flex items-center gap-2.5 min-w-0 flex-1">
          <Link to="/about" aria-label="About STUDORA and the founder" className="shrink-0 rounded-md"><Logo size={22} /></Link>
          <span className="font-semibold text-[15px] truncate">{current?.label ?? 'STUDORA'}</span>
        </div>
        <button
          onClick={() => setPalette(true)}
          className="hidden lg:flex items-center gap-2 h-8 w-64 px-2.5 rounded-md border border-line bg-surface text-muted text-[13px] hover:border-muted/35 hover:text-ink transition-colors"
        >
          <Search size={14} /><span className="flex-1 text-left">Search or jump to…</span><kbd className="text-2xs font-sans text-muted/80">⌘K</kbd>
        </button>
        <div className="flex-1 hidden lg:block" />
        {(saveError || loadError) && (
          <button type="button" role="status" onClick={() => toast(saveError || loadError || '', { tone: 'error' })}
            className="inline-flex items-center gap-1.5 h-8 px-1.5 rounded-md text-xs text-warn mr-1 hover:bg-hover-surface" title={saveError || loadError || ''}
            aria-label={loadError ? `Storage unavailable: ${loadError}` : `Not saved: ${saveError}`}>
            <AlertTriangle size={14} /><span className="hidden sm:inline">{loadError ? 'Storage unavailable — changes won’t persist' : saveError?.startsWith('Storage is full') ? 'Storage full — not saved yet' : 'Couldn’t save — retrying'}</span>
          </button>
        )}
        <TimerPill />
        <Button variant="ghost" size="icon" icon={Search} className="lg:hidden" aria-label="Search" onClick={() => setPalette(true)} />
        <Button variant="ghost" size="icon" icon={isDark ? Sun : Moon} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} data-tip={isDark ? 'Light mode' : 'Dark mode'}
          onClick={() => setPrefs({ theme: isDark ? 'light' : 'dark' })} />
        <Button variant="primary" size="sm" icon={Plus} onClick={() => openQuickAdd()} className="hidden sm:inline-flex ml-1">New task</Button>
        <Button variant="primary" size="icon" icon={Plus} onClick={() => openQuickAdd()} className="sm:hidden" aria-label="New task" />
      </div>
    </header>
  );
}
