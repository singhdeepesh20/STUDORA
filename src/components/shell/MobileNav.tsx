import { NavLink, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { LayoutDashboard, CalendarClock, CheckSquare, Timer, Menu as MenuIcon } from 'lucide-react';
import { useUI } from '@/store/ui';
import { cn } from '@/lib/utils';
import { SidebarContent } from './Sidebar';
import { useEffect } from 'react';
import { usePresence } from '@/lib/motion';

const TABS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/plan', label: 'Plan', icon: CalendarClock },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/focus', label: 'Focus', icon: Timer },
];

export function MobileNav() {
  const open = useUI((s) => s.mobileNav);
  const setOpen = useUI((s) => s.setMobileNav);
  const { mounted, state } = usePresence(open, 220);
  const { pathname } = useLocation();
  const active = TABS.findIndex((t) => (t.to === '/' ? pathname === '/' : pathname.startsWith(t.to)));
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open, setOpen]);
  return (
    <>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line pb-safe" aria-label="Primary">
        <div className="relative grid grid-cols-5 h-14">
          <span aria-hidden="true" className="nav-indicator absolute top-0 left-0 h-0.5 w-1/5 flex justify-center pointer-events-none"
            style={{ transform: `translateX(${Math.max(0, active) * 100}%)`, opacity: active < 0 ? 0 : 1 }}>
            <span className="h-full w-8 rounded-full bg-primary" />
          </span>
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'}
              className={({ isActive }) => cn('flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-[color,transform] duration-micro ease-out active:scale-[.96]', isActive ? 'text-primary' : 'text-muted')}>
              <t.icon size={20} strokeWidth={1.9} />{t.label}
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-muted" aria-label="Open menu">
            <MenuIcon size={20} strokeWidth={1.9} />More
          </button>
        </div>
      </nav>
      {mounted && createPortal(
        <div className={cn('lg:hidden fixed inset-0 z-50', state === 'closed' && 'pointer-events-none')}>
          <div className="overlay-backdrop absolute inset-0 bg-black/30" data-state={state} onClick={() => setOpen(false)} />
          <aside className="drawer-panel absolute inset-y-0 left-0 w-[272px] max-w-[85vw] bg-surface border-r border-line shadow-pop" data-state={state} aria-label="Navigation">
            <SidebarContent collapsed={false} onNavigate={() => setOpen(false)} />
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}
