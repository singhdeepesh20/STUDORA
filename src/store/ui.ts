import { create } from 'zustand';
import type { Task } from '@/lib/types';

export interface Toast { id: number; message: string; tone?: 'default' | 'success' | 'error'; action?: { label: string; run: () => void }; leaving?: boolean }
interface ConfirmReq { title: string; body?: string; confirmLabel?: string; danger?: boolean; resolve: (ok: boolean) => void }

interface UIState {
  toasts: Toast[];
  confirmReq: ConfirmReq | null;
  quickAdd: { open: boolean; defaults?: Partial<Task> };
  taskEditor: { open: boolean; id: string | null; defaults?: Partial<Task> };
  palette: boolean;
  shortcuts: boolean;
  /** Daily Reset ritual: morning plan / evening review */
  reset: { open: boolean; mode: 'morning' | 'evening' };
  openReset: (mode: 'morning' | 'evening') => void;
  closeReset: () => void;
  mobileNav: boolean;
  /** Number of open modal dialogs (toasts move out of their way). */
  modals: number;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
  openQuickAdd: (defaults?: Partial<Task>) => void;
  closeQuickAdd: () => void;
  openTask: (id: string | null, defaults?: Partial<Task>) => void;
  closeTask: () => void;
  setPalette: (v: boolean) => void;
  setShortcuts: (v: boolean) => void;
  setMobileNav: (v: boolean) => void;
}

let n = 0;
export const useUI = create<UIState>()((set, get) => ({
  toasts: [],
  confirmReq: null,
  quickAdd: { open: false },
  taskEditor: { open: false, id: null },
  palette: false,
  shortcuts: false,
  reset: { open: false, mode: 'morning' },
  openReset: (mode) => set({ reset: { open: true, mode } }),
  closeReset: () => set((s) => ({ reset: { ...s.reset, open: false } })),
  mobileNav: false,
  modals: 0,
  toast: (t) => {
    const id = ++n;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => get().dismiss(id), t.action ? 6000 : 3200);
  },
  dismiss: (id) => {
    // Mark as leaving so it can animate out, then remove.
    set((s) => ({ toasts: s.toasts.map((x) => (x.id === id ? { ...x, leaving: true } : x)) }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 170);
  },
  openQuickAdd: (defaults) => set({ quickAdd: { open: true, defaults } }),
  closeQuickAdd: () => set({ quickAdd: { open: false } }),
  openTask: (id, defaults) => set({ taskEditor: { open: true, id, defaults } }),
  closeTask: () => set({ taskEditor: { open: false, id: null } }),
  setPalette: (v) => set({ palette: v }),
  setShortcuts: (v) => set({ shortcuts: v }),
  setMobileNav: (v) => set({ mobileNav: v }),
}));

export const toast = (message: string, extra: Partial<Omit<Toast, 'id' | 'message'>> = {}) =>
  useUI.getState().toast({ message, ...extra });

export function confirm(opts: Omit<ConfirmReq, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => useUI.setState({ confirmReq: { ...opts, resolve } }));
}
