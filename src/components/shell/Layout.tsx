import { lazy, Suspense, useEffect, useState } from 'react';

// The Daily Reset flow loads on first use, keeping it out of every page's initial bundle.
const DailyReset = lazy(() => import('../DailyReset').then((m) => ({ default: m.DailyReset })));
function LazyReset() {
  const open = useUI((s) => s.reset.open);
  const [ever, setEver] = useState(open);
  useEffect(() => { if (open) setEver(true); }, [open]);
  return ever ? <Suspense fallback={null}><DailyReset /></Suspense> : null;
}
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { usePrefs, useResolvedDark } from '@/store/prefs';
import { themeById } from '@/lib/themes';
import { AtmosphereLayer } from '../Atmosphere';
import { useUI } from '@/store/ui';
import { useTimer } from '@/store/timer';
import { cn, toDateStr } from '@/lib/utils';
import { useData, exitDemo, isScreenshotMode } from '@/store/data';
import { Sidebar } from './Sidebar';
import { MobileNav } from './MobileNav';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { Toaster, ConfirmHost, ShortcutsDialog } from './Overlays';
import { TaskEditor } from '../tasks/TaskEditor';
import { QuickAdd } from '../tasks/QuickAdd';
import { ALL_NAV } from './nav';
import { PageSkeleton } from './PageSkeleton';
import { ErrorBoundary } from '../ErrorBoundary';

function useGlobalShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    let gPressed = 0;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
      const ui = useUI.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ui.setPalette(!ui.palette); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const k = e.key;
      if (k === 'n' || k === 'N') { e.preventDefault(); ui.openQuickAdd(); }
      else if (k === '/') { e.preventDefault(); ui.setPalette(true); }
      else if (k === '?') { ui.setShortcuts(true); }
      else if (k === 'f' || k === 'F') { navigate('/focus'); }
      else if (k === 'g') { gPressed = Date.now(); }
      else if (/^[1-9]$/.test(k) && Date.now() - gPressed < 1200) {
        const item = ALL_NAV.find((n) => n.key === k);
        if (item) navigate(item.to);
        gPressed = 0;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}

/** Drives the focus timer globally so phases complete even off the Focus page or in a background tab. */
function useTimerTicker() {
  useEffect(() => {
    const tick = () => useTimer.getState().tick();
    tick();
    const id = window.setInterval(tick, 500);
    const onVis = () => tick();
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  const status = useTimer((s) => s.status);
  const phase = useTimer((s) => s.phase);
  const endsAt = useTimer((s) => s.endsAt);
  const remaining = useTimer((s) => s.remaining);
  useEffect(() => {
    const base = 'STUDORA';
    if (status === 'idle') { document.title = base; return; }
    const upd = () => {
      const ms = status === 'running' && endsAt ? Math.max(0, endsAt - Date.now()) : remaining;
      const s = Math.ceil(ms / 1000);
      document.title = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')} · ${phase === 'focus' || phase === 'custom' ? 'Focus' : 'Break'} — ${base}`;
    };
    upd();
    const id = setInterval(upd, 1000);
    return () => { clearInterval(id); document.title = base; };
  }, [status, phase, endsAt, remaining]);
}

/** Fire a browser notification at a task's due time (only while the app is open, only with permission). */
function useDueReminders() {
  useEffect(() => {
    const fired = new Set<string>();
    const check = () => {
      if (!usePrefs.getState().notifyDue || !('Notification' in window) || Notification.permission !== 'granted') return;
      const now = new Date();
      const day = toDateStr(now);
      const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      for (const t of useData.getState().tasks) {
        if (t.status === 'done' || t.due !== day || !t.time || t.time > hm) continue;
        // Only notify within 5 minutes of the due time, once per task per session.
        const [h, m] = t.time.split(':').map(Number);
        if (now.getHours() * 60 + now.getMinutes() - (h * 60 + m) > 5 || fired.has(t.id)) continue;
        fired.add(t.id);
        try { new Notification('Task due now', { body: t.title, icon: '/pwa-192.png', tag: `task-${t.id}` }); } catch { /* ignore */ }
      }
    };
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);
}

function DemoBanner() {
  return (
    <div className="border-b border-line bg-bg [background-image:linear-gradient(rgb(var(--soft)/.7),rgb(var(--soft)/.7))]">
      <div className="max-w-[1280px] mx-auto px-4 lg:px-10 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        <span className="text-ink">You’re exploring a live demo with sample data.</span>
        <span className="text-muted hidden sm:inline">Changes here aren’t saved.</span>
        <button onClick={exitDemo} className="ml-auto font-medium text-primary hover:underline underline-offset-2">Create your own workspace →</button>
      </div>
    </div>
  );
}

/** Decorative atmosphere for the active Aesthetic Studio theme (none for classic themes or Minimal intensity). */
function Atmosphere() {
  const p = usePrefs();
  const dark = useResolvedDark((s) => s.dark);
  useEffect(() => {
    const on = () => document.documentElement.classList.toggle('page-hidden', document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  if (p.intensity === 'minimal') return null;
  const kind = themeById(dark ? p.darkTheme : p.lightTheme)?.atmosphere ?? 'none';
  return <AtmosphereLayer kind={kind} />;
}

/**
 * The local date, refreshed when the day rolls over (checked every 30s and when the tab becomes
 * visible again). Pages are keyed on it, so “today” views recompute after midnight without a reload.
 */
function useCurrentDay() {
  const [day, setDay] = useState(() => toDateStr(new Date()));
  useEffect(() => {
    const check = () => setDay((d) => { const now = toDateStr(new Date()); return now === d ? d : now; });
    const id = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); };
  }, []);
  return day;
}

export function Layout() {
  const collapsed = usePrefs((s) => s.sidebarCollapsed);
  const demo = useData((s) => s.demo) && !isScreenshotMode();
  const { pathname } = useLocation();
  useGlobalShortcuts();
  useTimerTicker();
  useDueReminders();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const day = useCurrentDay();

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-surface focus:px-3 focus:py-2 focus:rounded">Skip to content</a>
      <Atmosphere />
      <Sidebar />
      <div className={cn('relative z-[1] transition-[padding] duration-200 ease-out', collapsed ? 'lg:pl-[60px]' : 'lg:pl-[240px]')}>
        <Topbar />
        {demo && <DemoBanner />}
        <main id="main" className="max-w-[1280px] mx-auto px-4 lg:px-10 pt-6 lg:pt-8 pb-28 lg:pb-16">
          <Suspense fallback={<PageSkeleton />}>
            <ErrorBoundary resetKey={pathname}>
              <div key={`${pathname}|${day}`} className="page-enter">
                <Outlet />
              </div>
            </ErrorBoundary>
          </Suspense>
        </main>
      </div>
      <MobileNav />
      <TaskEditor />
      <LazyReset />
      <QuickAdd />
      <CommandPalette />
      <ShortcutsDialog />
      <ConfirmHost />
      <Toaster />
    </div>
  );
}
