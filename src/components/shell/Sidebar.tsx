import { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react';
import { usePrefs } from '@/store/prefs';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { cn } from '@/lib/utils';
import { NAV, SETTINGS_NAV, type NavItem } from './nav';
import { Logo, Wordmark } from './Logo';

const rowBase = 'relative flex items-center gap-2.5 h-8 rounded-md text-[13px] transition-colors duration-150';

function Item({ item, collapsed, onNavigate, badge, indicator }: { item: NavItem; collapsed: boolean; onNavigate?: () => void; badge?: number; indicator?: boolean }) {
  return (
    <NavLink
      to={item.to} end={item.end ?? item.to === '/'} onClick={onNavigate}
      data-tip={collapsed ? item.label : undefined} data-tip-side="right"
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) => cn(
        rowBase, collapsed ? 'justify-center w-9 mx-auto' : 'px-2.5',
        isActive ? cn('text-ink font-medium', !indicator && 'bg-nav') : 'text-muted hover:text-ink hover:bg-hover-surface',
      )}
    >
      {({ isActive }) => (
        <>
          <item.icon size={16} strokeWidth={isActive ? 2 : 1.75} className={cn('shrink-0', isActive && 'text-primary')} />
          {!collapsed && <span className="truncate flex-1">{item.label}</span>}
          {!collapsed && !!badge && <span className="text-2xs num text-muted font-normal">{badge}</span>}
        </>
      )}
    </NavLink>
  );
}

/** A single highlight that glides to the active item instead of each item toggling its own background. */
function useNavIndicator(deps: unknown[]) {
  const navRef = useRef<HTMLElement>(null);
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number; visible: boolean; ready: boolean }>({ top: 0, left: 0, width: 0, height: 0, visible: false, ready: false });
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const place = () => {
      const a = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!a) { setBox((b) => ({ ...b, visible: false })); return; }
      const n = nav.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      setBox((b) => ({ top: r.top - n.top + nav.scrollTop, left: r.left - n.left, width: r.width, height: r.height, visible: true, ready: b.ready || b.visible }));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { navRef, box };
}

export function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { navRef, box } = useNavIndicator([pathname, collapsed]);
  const profile = useData((s) => s.profile);
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const setPalette = useUI((s) => s.setPalette);
  const setPrefs = usePrefs((s) => s.set);
  const openCount = useData((s) => s.tasks.filter((t) => t.status !== 'done').length);
  const isDrawer = onNavigate !== undefined;

  return (
    <div className="flex flex-col h-full">
      <div className={cn('group/head flex items-center h-14 shrink-0', collapsed ? 'justify-center' : 'px-4 gap-2')}>
        <Link to="/about" onClick={onNavigate} aria-label="About STUDORA and the founder" data-tip={collapsed ? 'About STUDORA' : undefined} data-tip-side="right"
          className={cn('flex items-center gap-2.5 rounded-md -m-1 p-1 hover:bg-sunken/70 transition-colors', !collapsed && 'flex-1 min-w-0')}>
          <Logo size={22} className="transition-transform group-hover/head:scale-[1.04]" />
          {!collapsed && <Wordmark />}
        </Link>
        {!collapsed && !isDrawer && (
          <button onClick={() => setPrefs({ sidebarCollapsed: true })} data-tip="Collapse sidebar"
            className="p-1 rounded-md text-muted hover:text-ink hover:bg-sunken opacity-0 group-hover/head:opacity-100 focus-visible:opacity-100 transition-opacity" aria-label="Collapse sidebar">
            <PanelLeftClose size={15} />
          </button>
        )}
      </div>

      <div className={cn('space-y-0.5 pb-1', collapsed ? 'px-2' : 'px-3')}>
        <button
          onClick={() => { onNavigate?.(); setPalette(true); }}
          data-tip={collapsed ? 'Search  ⌘K' : undefined} data-tip-side="right"
          className={cn(rowBase, 'w-full text-muted hover:text-ink hover:bg-hover-surface', collapsed ? 'justify-center w-9 mx-auto' : 'px-2.5')}
          aria-label="Search"
        >
          <Search size={16} strokeWidth={1.75} />{!collapsed && <><span className="flex-1 text-left">Search</span><kbd className="text-2xs font-sans text-muted/80">⌘K</kbd></>}
        </button>
        <button
          onClick={() => { onNavigate?.(); openQuickAdd(); }}
          data-tip={collapsed ? 'New task  N' : undefined} data-tip-side="right"
          className={cn(rowBase, 'w-full text-muted hover:text-ink hover:bg-hover-surface', collapsed ? 'justify-center w-9 mx-auto' : 'px-2.5')}
          aria-label="New task"
        >
          <Plus size={16} strokeWidth={1.75} />{!collapsed && <><span className="flex-1 text-left">New task</span><kbd className="text-2xs font-sans text-muted/80">N</kbd></>}
        </button>
      </div>

      <nav ref={navRef} className={cn('relative flex-1 overflow-y-auto scroll-thin pb-3', collapsed ? 'px-2' : 'px-3')} aria-label="Main">
        <span aria-hidden="true" className={cn('absolute top-0 left-0 rounded-md bg-nav pointer-events-none', box.ready && 'nav-indicator')}
          style={{ transform: `translate(${box.left}px, ${box.top}px)`, width: box.width, height: box.height, opacity: box.visible ? 1 : 0 }} />
        {NAV.map((g) => (
          <div key={g.group} className="mt-4">
            {!collapsed ? <p className="eyebrow px-2.5 mb-1">{g.group}</p> : <div className="h-px bg-line mx-1.5 mb-2" />}
            <div className="space-y-0.5">
              {g.items.map((it) => <Item key={it.to} item={it} collapsed={collapsed} onNavigate={onNavigate} indicator badge={it.to === '/tasks' ? openCount : undefined} />)}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('border-t border-line py-2 shrink-0 space-y-0.5', collapsed ? 'px-2' : 'px-3')}>
        <Item item={SETTINGS_NAV} collapsed={collapsed} onNavigate={onNavigate} />
        {!collapsed && (
          <div className="flex items-center gap-2.5 px-2.5 pt-2 pb-1">
            <div className="h-6 w-6 rounded-full bg-soft text-primary flex items-center justify-center text-[11px] font-semibold shrink-0">
              {(profile.name || 'S').slice(0, 1).toUpperCase()}
            </div>
            <p className="text-[13px] font-medium truncate flex-1">{profile.name || 'Student'}</p>
            <span className="text-2xs text-muted" title="Your data is stored only on this device">Local</span>
          </div>
        )}
        {collapsed && !isDrawer && (
          <button onClick={() => setPrefs({ sidebarCollapsed: false })} data-tip="Expand sidebar" data-tip-side="right"
            className="flex items-center justify-center w-9 h-8 mx-auto text-muted hover:text-ink rounded-md hover:bg-hover-surface" aria-label="Expand sidebar">
            <PanelLeftOpen size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function Sidebar() {
  const collapsed = usePrefs((s) => s.sidebarCollapsed);
  return (
    <aside className={cn('hidden lg:block fixed inset-y-0 left-0 z-30 border-r border-line bg-sidebar transition-[width] duration-200 ease-out', collapsed ? 'w-[60px]' : 'w-[240px]')}>
      <SidebarContent collapsed={collapsed} />
    </aside>
  );
}
