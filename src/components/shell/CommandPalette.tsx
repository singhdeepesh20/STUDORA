import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, CheckSquare, StickyNote, FolderKanban, BookOpen, GraduationCap, Target, Plus, Moon, Timer, CornerDownLeft, type LucideIcon, LayoutGrid } from 'lucide-react';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { cn } from '@/lib/utils';
import { usePresence } from '@/lib/motion';
import { ALL_NAV } from './nav';

interface Entry { id: string; label: string; hint?: string; icon: LucideIcon; group: string; run: () => void }

export function CommandPalette() {
  const open = useUI((s) => s.palette);
  const setOpen = useUI((s) => s.setPalette);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listRef = useRef<HTMLDivElement>(null);
  const data = useData();
  const { mounted, state } = usePresence(open);

  useEffect(() => { if (open) { setQ(''); setActive(0); } }, [open]);

  const entries = useMemo<Entry[]>(() => {
    if (!open) return [];
    const go = (path: string) => () => { navigate(path); setOpen(false); };
    const ql = q.trim().toLowerCase();
    const match = (s: string) => s.toLowerCase().includes(ql);
    const actions: Entry[] = [
      { id: 'a-task', label: 'New task', icon: Plus, group: 'Actions', run: () => { setOpen(false); useUI.getState().openQuickAdd(); } },
      { id: 'a-focus', label: 'Start a focus session', icon: Timer, group: 'Actions', run: go('/focus') },
      { id: 'a-note', label: 'New note', icon: StickyNote, group: 'Actions', run: go('/notes?new=1') },
      { id: 'a-theme', label: 'Toggle dark mode', icon: Moon, group: 'Actions', run: () => {
        const dark = document.documentElement.classList.contains('dark');
        usePrefs.getState().set({ theme: dark ? 'light' : 'dark' }); setOpen(false);
      } },
    ];
    const pages: Entry[] = ALL_NAV.map((n) => ({ id: `p-${n.to}`, label: n.label, icon: n.icon, group: 'Go to', run: go(n.to) }));
    if (!ql) return [...actions, ...pages];
    const res: Entry[] = [...actions.filter((a) => match(a.label)), ...pages.filter((p) => match(p.label))];
    const L = 6;
    res.push(...data.tasks.filter((t) => match(t.title) || match(t.description)).slice(0, L).map((t) => ({
      id: t.id, label: t.title, hint: t.status === 'done' ? 'Completed' : t.due ?? '', icon: CheckSquare, group: 'Tasks',
      run: () => { setOpen(false); useUI.getState().openTask(t.id); },
    })));
    res.push(...data.notes.filter((n) => match(n.title) || match(n.body) || n.tags.some(match)).slice(0, L).map((n) => ({
      id: n.id, label: n.title || 'Untitled', hint: n.kind === 'journal' ? 'Journal' : n.tags.join(', '), icon: StickyNote, group: 'Notes', run: go(`/notes?id=${n.id}`),
    })));
    res.push(...data.projects.filter((p) => match(p.name)).slice(0, L).map((p) => ({ id: p.id, label: p.name, icon: FolderKanban, group: 'Projects', run: go(`/projects?id=${p.id}`) })));
    res.push(...data.subjects.filter((s) => match(s.name) || s.chapters.some((c) => match(c.title) || c.topics.some((t) => match(t.title)))).slice(0, L).map((s) => ({ id: s.id, label: s.name, icon: BookOpen, group: 'Subjects', run: go(`/study?subject=${s.id}`) })));
    res.push(...data.exams.filter((e) => match(e.name)).slice(0, L).map((e) => ({ id: e.id, label: e.name, hint: e.date, icon: GraduationCap, group: 'Exams', run: go(`/exams?id=${e.id}`) })));
    res.push(...data.goals.filter((g) => match(g.title) || match(g.motivation)).slice(0, L).map((g) => ({ id: g.id, label: g.title, icon: Target, group: 'Goals', run: go(`/vision/goals/${g.id}`) })));
    res.push(...data.boards.filter((b) => match(b.name) || b.items.some((i) => match(i.text) || match(i.caption))).slice(0, L).map((b) => ({ id: b.id, label: b.name, icon: LayoutGrid, group: 'Vision boards', run: go(`/vision/boards/${b.id}`) })));
    return res;
  }, [open, q, data, navigate, setOpen]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!mounted) return null;
  let lastGroup = '';
  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex items-start justify-center p-3 pt-[12vh]', state === 'closed' && 'pointer-events-none')}>
      <div className="overlay-backdrop absolute inset-0 bg-black/30 dark:bg-black/60" data-state={state} onClick={() => setOpen(false)} />
      <div role="dialog" aria-modal="true" aria-label="Search" data-state={state} className="overlay-panel relative w-full max-w-xl bg-elevated border border-line rounded-xl shadow-pop overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 border-b border-line">
          <Search size={17} className="text-muted" />
          <input
            autoFocus value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search tasks, notes, subjects, or jump to a page…"
            aria-label="Search" role="combobox" aria-expanded="true" aria-controls="palette-list"
            className="flex-1 h-12 bg-transparent text-[15px] focus:outline-none placeholder:text-muted/70"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(entries.length - 1, a + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
              else if (e.key === 'Enter') { e.preventDefault(); entries[active]?.run(); }
            }}
          />
          <kbd className="text-2xs text-muted border border-line rounded px-1.5 py-0.5">Esc</kbd>
        </div>
        <div ref={listRef} id="palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto scroll-thin p-2">
          {entries.length === 0 && <p className="text-center text-[13px] text-muted py-10">No results for “{q}”</p>}
          {entries.map((e, i) => {
            const header = e.group !== lastGroup ? (lastGroup = e.group) : null;
            return (
              <div key={e.group + e.id}>
                {header && <p className="px-2 pt-2 pb-1 text-2xs font-medium uppercase tracking-wider text-muted">{header}</p>}
                <button
                  data-idx={i} role="option" aria-selected={i === active}
                  onMouseMove={() => setActive(i)} onClick={e.run}
                  className={cn('w-full flex items-center gap-3 px-2 h-9 rounded-md text-left text-[13.5px]', i === active ? 'bg-sunken' : '')}
                >
                  <e.icon size={15} className="text-muted shrink-0" />
                  <span className="flex-1 truncate">{e.label}</span>
                  {e.hint && <span className="text-xs text-muted truncate max-w-[40%]">{e.hint}</span>}
                  {i === active && <CornerDownLeft size={13} className="text-muted" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
