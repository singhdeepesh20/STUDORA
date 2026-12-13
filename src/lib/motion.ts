import { createElement, useEffect, useRef, useState, type ReactNode } from 'react';

/** Motion durations in ms — mirror the CSS tokens in index.css. */
export const MOTION = { micro: 140, btn: 170, menu: 200, modal: 240, page: 260, reveal: 420, exit: 150, count: 700 } as const;

const mql = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
/** OS setting or the in-app "Reduce motion" preference (html[data-motion=reduced]). */
export const prefersReducedMotion = () => !!mql?.matches || (typeof document !== 'undefined' && ['reduced', 'off'].includes(document.documentElement.dataset.motion ?? ''));

/** Live reduced-motion preference. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    if (!mql) return;
    const on = () => setReduced(mql.matches);
    mql.addEventListener('change', on);
    return () => mql.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Marks <html> so CSS can safely hide content that will be revealed on scroll. */
export function initMotionClass() {
  const apply = () => document.documentElement.classList.toggle('motion-ok', !prefersReducedMotion() && 'IntersectionObserver' in window);
  apply();
  mql?.addEventListener('change', apply);
}

/**
 * Runs `cb` after the next paint. Falls back to a timer because rAF is paused in hidden tabs —
 * animations must never leave content stuck invisible or showing stale numbers.
 */
export function afterPaint(cb: () => void, fallbackMs = 50) {
  let done = false;
  const run = () => { if (!done) { done = true; cb(); } };
  let raf2 = 0;
  const raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(run); });
  const t = setTimeout(run, fallbackMs);
  return () => { done = true; cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); clearTimeout(t); };
}

export type PresenceState = 'enter' | 'open' | 'closed';
/**
 * Keeps an overlay mounted long enough to play its exit transition.
 * Returns `state` for a `data-state` attribute: enter → open (next frame) → closed → unmounted.
 */
export function usePresence(open: boolean, exitMs: number = MOTION.exit + 20) {
  const [mounted, setMounted] = useState(open);
  const [state, setState] = useState<PresenceState>(open ? 'open' : 'closed');
  useEffect(() => {
    let cancel = () => {};
    if (open) {
      setMounted(true);
      setState('enter');
      // commit the 'enter' styles first, then transition to 'open'
      cancel = afterPaint(() => setState('open'));
    } else {
      setState('closed');
      const t = setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : exitMs);
      cancel = () => clearTimeout(t);
    }
    return () => cancel();
  }, [open, exitMs]);
  return { mounted, state };
}

/**
 * Value that starts at `from` on mount and settles on `value` one frame later,
 * so CSS transitions (progress bars, rings) animate in on first render only.
 */
export function useSettle(value: number, from = 0) {
  const [v, setV] = useState(prefersReducedMotion() ? value : from);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) { setV(value); return; }
    first.current = false;
    return afterPaint(() => setV(value));
  }, [value]);
  return v;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Animated number. Counts up once on mount, and tweens only when the value
 * actually changes — re-renders with the same value never restart it.
 */
const counted = new Set<string>();
/**
 * `id` makes the initial count-up happen once per session (e.g. dashboard stats don't
 * re-count every time you navigate back); later changes to the value still tween.
 */
export function CountUp({ value, format = (n) => String(Math.round(n)), duration = MOTION.count, id }: { value: number; format?: (n: number) => ReactNode; duration?: number; id?: string }) {
  const [shown, setShown] = useState(() => {
    const skip = prefersReducedMotion() || (id !== undefined && counted.has(id));
    if (id) counted.add(id);
    return skip ? value : 0;
  });
  const fromRef = useRef(shown);
  const prevTarget = useRef<number | null>(null);
  useEffect(() => {
    if (prevTarget.current === value) return;
    prevTarget.current = value;
    if (prefersReducedMotion() || document.visibilityState === 'hidden') { setShown(value); fromRef.current = value; return; }
    const from = fromRef.current;
    if (from === value) return;
    let raf = 0;
    // Safety net: always land on the exact value even if frames are throttled.
    const settle = setTimeout(() => { cancelAnimationFrame(raf); fromRef.current = value; setShown(value); }, duration + 120);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const n = from + (value - from) * easeOutCubic(t);
      fromRef.current = n;
      setShown(n);
      if (t < 1) raf = requestAnimationFrame(step);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); };
  }, [value, duration]);
  return createElement('span', { className: 'num', 'aria-label': typeof format(value) === 'string' ? (format(value) as string) : undefined }, format(shown));
}

/** Adds `is-visible` once the element scrolls into view (one-shot). */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) { el.classList.add('is-visible'); return; }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    el.querySelectorAll<HTMLElement>('.reveal').forEach((n) => io.observe(n));
    if (el.classList.contains('reveal')) io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}
