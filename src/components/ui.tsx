import React, {
  forwardRef, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { X, Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUI } from '@/store/ui';
import { usePresence, useSettle } from '@/lib/motion';

/* Button ------------------------------------------------------------ */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type Size = 'sm' | 'md' | 'icon' | 'icon-sm';
const variants: Record<Variant, string> = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover shadow-btn',
  secondary: 'bg-surface text-ink border border-line hover:bg-hover-surface hover:border-muted/30 shadow-btn',
  ghost: 'text-muted hover:text-ink hover:bg-hover-surface',
  danger: 'bg-danger text-white hover:bg-danger/90',
  soft: 'bg-soft text-primary hover:bg-soft/70',
};
const sizes: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-[13px] gap-1.5',
  md: 'h-9 px-3.5 text-[13.5px] gap-2',
  icon: 'h-9 w-9 justify-center',
  'icon-sm': 'h-7 w-7 justify-center',
};
/** Button styling for links and other non-button elements. */
export const buttonClass = (variant: Variant = 'secondary', size: Size = 'md', className?: string) => cn(
  'inline-flex items-center rounded-md font-medium whitespace-nowrap select-none transition-[background-color,border-color,color,box-shadow,transform] duration-btn ease-out active:translate-y-px',
  variants[variant], sizes[size], className,
);
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; icon?: LucideIcon; loading?: boolean }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, className, children, type = 'button', loading, disabled, ...rest }, ref,
) {
  const iconSize = size === 'icon-sm' || size === 'sm' ? 15 : 16;
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center rounded-md font-medium whitespace-nowrap select-none',
        'transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-btn ease-out',
        'active:translate-y-px active:duration-micro disabled:opacity-50 disabled:pointer-events-none',
        loading && '!opacity-80 cursor-progress',
        variants[variant], sizes[size], className,
      )}
      {...rest}
    >
      {loading ? <span className="btn-spinner shrink-0" aria-hidden="true" /> : Icon && <Icon size={iconSize} strokeWidth={1.8} className="shrink-0" />}
      {children}
    </button>
  );
});

/* Form fields -------------------------------------------------------- */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn('input', className)} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn('input', className)} {...p} />;
});
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('input', className)} {...p}>{children}</select>;
}
export function Field({ label, children, hint, error, className }: { label: string; children: (id: string) => ReactNode; hint?: string; error?: string; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children(id)}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, className, size = 18, color }: { checked: boolean; onChange: () => void; label: string; className?: string; size?: number; color?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      className={cn(
        'shrink-0 inline-flex items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-micro ease-out active:scale-90',
        checked ? 'bg-accent border-accent text-white' : 'border-muted/50 hover:border-accent hover:bg-soft/60 bg-surface',
        className,
      )}
      style={{ width: size, height: size, ...(checked && color ? { background: color, borderColor: color } : {}) }}
    >
      {checked && <Check size={size - 6} strokeWidth={3} className="animate-check" />}
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-5 w-9 rounded-full transition-colors duration-btn ease-out shrink-0', checked ? 'bg-accent' : 'bg-line')}
    >
      <span className={cn('absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-btn ease-out', checked && 'translate-x-4')} />
    </button>
  );
}

/* Segmented control ------------------------------------------------- */
export function Segmented<T extends string>({ value, onChange, options, className, size = 'md' }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[]; className?: string; size?: 'sm' | 'md';
}) {
  return (
    <div role="tablist" className={cn('inline-flex p-0.5 rounded-md bg-sunken border border-line', className)}>
      {options.map((o) => (
        <button
          key={o.value} role="tab" aria-selected={value === o.value} type="button" aria-label={o.icon ? o.label : undefined}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[5px] font-medium transition-[background-color,color,box-shadow] duration-micro ease-out',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
            value === o.value ? 'bg-surface text-ink shadow-btn ring-1 ring-line/70' : 'text-muted hover:text-ink',
          )}
        >
          {o.icon && <o.icon size={14} />}<span className={o.icon ? 'hidden sm:inline' : ''}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/* Card -------------------------------------------------------------- */
export function Card({ title, action, children, className, bodyClass }: {
  title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string;
  /** @deprecated Card titles are text-only by design. */
  icon?: LucideIcon;
}) {
  return (
    <section className={cn('card flex flex-col min-w-0', className)}>
      {(title || action) && <SectionHeader title={title} action={action} />}
      <div className={cn('px-4 pb-4 flex-1 min-h-0', !title && !action && 'pt-4', bodyClass)}>{children}</div>
    </section>
  );
}

export function SectionHeader({ title, action, className }: { title?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <header className={cn('flex items-center justify-between gap-2 px-4 h-11 shrink-0', className)}>
      <h2 className="section-title min-w-0 truncate">{title}</h2>
      {action}
    </header>
  );
}

/** Quiet text link used in section headers ("View all"). */
export function HeaderLink({ children, ...p }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...p} className={cn('text-xs text-muted hover:text-ink transition-colors', p.className)}>{children}</a>;
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'green' | 'red' | 'amber' | 'blue' | 'violet'; className?: string }) {
  const tones = {
    neutral: 'bg-sunken text-muted',
    green: 'bg-soft text-primary',
    red: 'bg-danger/10 text-danger',
    amber: 'bg-warn/10 text-warn',
    blue: 'bg-info/10 text-info',
    violet: 'bg-chart-5/10 text-chart-5',
  };
  return <span className={cn('inline-flex items-center gap-1 h-5 px-1.5 rounded text-2xs font-medium whitespace-nowrap', tones[tone], className)}>{children}</span>;
}

export function Progress({ value, className, color, size = 'md' }: { value: number; className?: string; color?: string; size?: 'sm' | 'md' }) {
  const v = Math.max(0, Math.min(100, value));
  const shown = useSettle(v);
  return (
    <div className={cn('w-full rounded-full bg-sunken overflow-hidden', size === 'sm' ? 'h-1' : 'h-1.5', className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      {/* scaleX instead of width: composited, no layout per frame */}
      <div className="h-full w-full rounded-full bg-accent origin-left transition-transform duration-[700ms] ease-out" style={{ transform: `scaleX(${shown / 100})`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

export function Ring({ value, size = 56, stroke = 5, children, color, raised }: { value: number; size?: number; stroke?: number; children?: ReactNode; color?: string; raised?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = useSettle(Math.max(0, Math.min(100, value)));
  return (
    <div className={cn('relative inline-flex items-center justify-center shrink-0 rounded-full', raised && 'bg-surface shadow-[0_8px_18px_-10px_rgb(var(--shadow)/.4),inset_0_0_0_1px_rgb(var(--line))] dark:shadow-[0_8px_18px_-8px_rgb(0_0_0/.6),inset_0_0_0_1px_rgb(var(--line))]')} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--sunken))" strokeWidth={stroke} />
        <circle opacity={v > 0 ? 1 : 0} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? 'rgb(var(--accent))'} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} className="transition-[stroke-dashoffset,stroke,opacity] duration-[800ms] ease-out" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/* Empty state ------------------------------------------------------- */
export function Empty({ icon: Icon, title, body, action, compact }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center animate-fade-in', compact ? 'py-7 px-4' : 'py-16 px-6')}>
      <div className={cn('rounded-[10px] border border-line bg-bg text-muted flex items-center justify-center mb-3.5 animate-pop-in', compact ? 'h-9 w-9' : 'h-11 w-11')}>
        <Icon size={compact ? 16 : 19} strokeWidth={1.6} />
      </div>
      <p className="text-[13.5px] font-medium text-ink">{title}</p>
      {body && <p className="text-[13px] text-muted mt-1 max-w-[300px] leading-relaxed">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* Page header ------------------------------------------------------- */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div className="min-w-0">
        <h1 className="text-[20px] leading-7 font-semibold text-ink">{title}</h1>
        {subtitle && <p className="text-[13px] text-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, icon: Icon }: { label: string; value: ReactNode; sub?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-xs text-muted">{Icon && <Icon size={13} />}{label}</div>
      <div className="text-xl font-semibold num mt-1 text-ink">{value}</div>
      {sub && <div className="text-xs text-muted mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

/* Modal ------------------------------------------------------------- */
export function Modal({ open, onClose, title, children, footer, size = 'md', description }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg'; description?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey, true);
    const t = setTimeout(() => {
      const el = ref.current?.querySelector<HTMLElement>('[data-autofocus], input, textarea, select');
      (el ?? ref.current)?.focus();
    }, 20);
    document.body.style.overflow = 'hidden';
    useUI.setState((s) => ({ modals: s.modals + 1 }));
    return () => {
      document.removeEventListener('keydown', onKey, true); clearTimeout(t);
      const left = Math.max(0, useUI.getState().modals - 1);
      useUI.setState({ modals: left });
      // Only restore page scroll when the last open dialog closes (dialogs can stack, e.g. a picker over an editor).
      if (left === 0) document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  const { mounted, state } = usePresence(open);
  if (!mounted) return null;
  const w = size === 'sm' ? 'sm:max-w-sm' : size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg';
  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4', state === 'closed' && 'pointer-events-none')}>
      <div className="overlay-backdrop absolute inset-0 bg-black/30 dark:bg-black/60" data-state={state} onClick={onClose} />
      <div
        ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} data-state={state}
        className={cn('overlay-panel sheet relative w-full bg-modal border border-line shadow-pop flex flex-col max-h-[92dvh] rounded-t-2xl sm:rounded-xl focus:outline-none', w)}
      >
        <div className="sm:hidden mx-auto mt-2 h-1 w-9 rounded-full bg-line" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-1">
          <div>
            <h2 id={titleId} className="text-[15px] font-semibold">{title}</h2>
            {description && <p className="text-[13px] text-muted mt-0.5">{description}</p>}
          </div>
          <Button variant="ghost" size="icon-sm" icon={X} onClick={onClose} aria-label="Close" className="-mr-1.5 -mt-0.5" />
        </div>
        <div className="px-5 pt-3 pb-5 overflow-y-auto scroll-thin flex-1">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-line bg-bg/60 rounded-b-xl pb-safe">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* Dropdown menu ----------------------------------------------------- */
export function Menu({ trigger, items, align = 'right' }: {
  trigger: (props: { onClick: () => void; 'aria-expanded': boolean }) => ReactNode;
  items: ({ label: string; icon?: LucideIcon; onClick: () => void; danger?: boolean } | 'sep')[];
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const { mounted, state } = usePresence(open, 120);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  return (
    <div className="relative" ref={ref} onClick={(e) => e.stopPropagation()}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open })}
      {mounted && (
        <div role="menu" data-state={state} style={{ ['--origin' as string]: align === 'right' ? 'top right' : 'top left' }}
          className={cn('menu-panel absolute z-40 mt-1 min-w-[180px] p-1 rounded-lg border border-line bg-elevated shadow-pop', align === 'right' ? 'right-0' : 'left-0', state === 'closed' && 'pointer-events-none')}>
          {items.map((it, i) =>
            it === 'sep' ? <div key={i} className="my-1 -mx-1 h-px bg-line" /> : (
              <button
                key={i} role="menuitem" type="button"
                onClick={() => { setOpen(false); it.onClick(); }}
                className={cn('w-full flex items-center gap-2 px-2.5 h-8 rounded-md text-[13px] text-left transition-colors', it.danger ? 'text-danger hover:bg-danger/10' : 'text-ink hover:bg-hover-surface')}
              >
                {it.icon && <it.icon size={14} className={it.danger ? '' : 'text-muted'} />}{it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export function ColorPicker({ value, onChange, colors }: { value: string; onChange: (c: string) => void; colors: string[] }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
      {colors.map((c) => (
        <button
          key={c} type="button" role="radio" aria-checked={value === c} aria-label={c}
          onClick={() => onChange(c)}
          className={cn('h-6 w-6 rounded-full transition-transform hover:scale-110', value === c && 'ring-2 ring-offset-2 ring-offset-surface')}
          style={{ background: c, ...(value === c ? { ['--tw-ring-color' as string]: c } : {}) }}
        />
      ))}
    </div>
  );
}
