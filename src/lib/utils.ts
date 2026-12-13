import { format, parseISO, isValid, differenceInCalendarDays, startOfDay } from 'date-fns';
import type { DateStr } from './types';

export const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const toDateStr = (d: Date): DateStr => format(d, 'yyyy-MM-dd');
export const todayStr = (): DateStr => toDateStr(new Date());
/** Parse a yyyy-MM-dd as a *local* date (never UTC). */
export const fromDateStr = (s: DateStr): Date => {
  const d = parseISO(s);
  return isValid(d) ? startOfDay(d) : startOfDay(new Date());
};
export const daysUntil = (s: DateStr) => differenceInCalendarDays(fromDateStr(s), new Date());

export function fmtTime(t: string | null | undefined, h24: boolean): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  if (h24) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const ap = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 || 12;
  return m ? `${hh}:${String(m).padStart(2, '0')} ${ap}` : `${hh} ${ap}`;
}

export function relDay(s: DateStr): string {
  const n = daysUntil(s);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return format(fromDateStr(s), 'EEEE');
  if (n < 0) return `${-n}d ago`;
  return format(fromDateStr(s), n > 300 ? 'd MMM yyyy' : 'd MMM');
}

export function countdown(s: DateStr): string {
  const n = daysUntil(s);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n < 0) return `${-n} days ago`;
  return `in ${n} days`;
}

export const minutesOf = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export function fmtMinutes(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}
export const hours1 = (min: number) => Math.round((min / 60) * 10) / 10;

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** Avoid floating point drift for currency: work in cents. */
export const toCents = (n: number) => Math.round(n * 100);
export const sumMoney = (xs: number[]) => xs.reduce((a, x) => a + toCents(x), 0) / 100;

export function fmtMoney(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

export function download(filename: string, text: string, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PALETTE = ['#174D35', '#20B879', '#2F6FB3', '#6D5BD0', '#C2477A', '#D9822B', '#B8A12A', '#3C8D93', '#6B7280'];

export const safeUrl = (u: string) => {
  const t = u.trim();
  if (!t) return '';
  if (/^(https?:|mailto:)/i.test(t)) return t;
  if (/^[a-z]+:/i.test(t)) return ''; // reject javascript:, data:, etc.
  return `https://${t}`;
};
