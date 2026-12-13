import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { afterPaint } from '@/lib/motion';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useUI } from '@/store/ui';
import { Button, Modal } from '../ui';
import { cn } from '@/lib/utils';

function ToastItem({ leaving, children }: { leaving: boolean; children: React.ReactNode }) {
  const [entered, setEntered] = useState(false);
  useEffect(() => afterPaint(() => setEntered(true)), []);
  return (
    <div role="status" data-state={leaving ? 'closed' : entered ? 'open' : 'enter'}
      className="toast flex items-center gap-3 pl-3.5 pr-2 py-2.5 rounded-lg bg-tip text-tip-fg shadow-pop text-[13px]">{children}</div>
  );
}

export function Toaster() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  // While a dialog is open its action buttons sit at the bottom (a bottom sheet on phones),
  // so toasts move to the top where they can't cover them.
  const modalOpen = useUI((s) => s.modals > 0);
  return createPortal(
    <div className={cn('fixed z-[60] left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[calc(100%-32px)] max-w-sm',
      modalOpen ? 'top-[max(1rem,env(safe-area-inset-top))]' : 'bottom-20 lg:bottom-5 lg:left-auto lg:right-5 lg:translate-x-0')} aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} leaving={!!t.leaving}>
          {t.tone === 'success' && <CheckCircle2 size={16} className="text-accent shrink-0" />}
          {t.tone === 'error' && <AlertCircle size={16} className="text-danger shrink-0" />}
          <span className="flex-1 min-w-0">{t.message}</span>
          {t.action && (
            <button className="font-semibold text-accent px-2 h-7 rounded hover:bg-white/10" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>
          )}
          <button aria-label="Dismiss" className="p-1 rounded opacity-60 hover:opacity-100 transition-opacity" onClick={() => dismiss(t.id)}><X size={14} /></button>
        </ToastItem>
      ))}
    </div>,
    document.body,
  );
}

export function ConfirmHost() {
  const req = useUI((s) => s.confirmReq);
  const done = (ok: boolean) => { req?.resolve(ok); useUI.setState({ confirmReq: null }); };
  return (
    <Modal
      open={!!req} onClose={() => done(false)} title={req?.title ?? ''} size="sm"
      footer={<>
        <Button onClick={() => done(false)}>Cancel</Button>
        <Button data-autofocus variant={req?.danger ? 'danger' : 'primary'} onClick={() => done(true)}>{req?.confirmLabel ?? 'Confirm'}</Button>
      </>}
    >
      <p className="text-[13.5px] text-muted leading-relaxed">{req?.body}</p>
    </Modal>
  );
}

const SHORTCUTS: [string, string][] = [
  ['N', 'New task (quick add)'],
  ['⌘/Ctrl + K', 'Search and command palette'],
  ['/', 'Search'],
  ['G then 1–9', 'Jump to a section (Overview … Notes)'],
  ['F', 'Go to Focus Room'],
  ['?', 'Show keyboard shortcuts'],
  ['Esc', 'Close dialogs'],
];

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcuts);
  const set = useUI((s) => s.setShortcuts);
  return (
    <Modal open={open} onClose={() => set(false)} title="Keyboard shortcuts" size="sm">
      <dl className="divide-y divide-line">
        {SHORTCUTS.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-2.5 text-[13px]">
            <dt className="text-muted">{v}</dt>
            <dd><kbd className={cn('font-sans text-xs border border-line rounded px-1.5 py-0.5 bg-sunken')}>{k}</kbd></dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
