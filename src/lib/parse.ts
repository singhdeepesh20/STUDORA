import { addDays, addWeeks, nextDay, startOfWeek, type Day } from 'date-fns';
import type { Priority, Subject, Task } from './types';
import { toDateStr } from './utils';

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export type Parsed = Partial<Task> & { title: string };

/**
 * Rule-based natural-language parsing that runs entirely on the device (no AI, no network).
 * "Complete DBMS assignment tomorrow at 5 PM, high priority, 90 minutes"
 *   → title "Complete DBMS assignment", due tomorrow, time 17:00, priority high, estimate 90.
 */
export function parseTask(input: string, opts: { subjects?: Subject[]; now?: Date } = {}): Parsed {
  const now = opts.now ?? new Date();
  let title = ` ${input} `;
  const out: Partial<Task> = {};
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const m = title.match(re);
    if (m) { fn(m); title = title.replace(m[0], ' '); }
  };

  // Priority: "!high", "p1", "high priority", "urgent"
  take(/[\s,]!(urgent|high|medium|low|p[1-4])\b/i, (m) => { out.priority = toPriority(m[1]); });
  take(/[\s,](urgent|high|medium|low)[\s-]+priority\b/i, (m) => { out.priority = toPriority(m[1]); });
  take(/[\s,]priority[\s:]+(urgent|high|medium|low)\b/i, (m) => { out.priority = toPriority(m[1]); });
  take(/[\s,](urgent|asap)\b/i, () => { out.priority = 'urgent'; });

  // Duration: "90 minutes", "90 min", "45m", "1.5h", "2 hours", "1h 30m", "for 2h"
  take(/[\s,](?:for\s+)?(\d{1,2})\s*h(?:ours?|rs?)?\s*(\d{1,2})\s*m(?:in(?:utes?|s)?)?\b/i, (m) => { out.estimateMin = Number(m[1]) * 60 + Number(m[2]); });
  take(/[\s,](?:for\s+)?(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i, (m) => { out.estimateMin = Math.round(Number(m[1]) * 60); });
  take(/[\s,](?:for\s+)?(\d{1,3})\s*(?:m|min|mins|minute|minutes)\b/i, (m) => { out.estimateMin = Number(m[1]); });

  // Time: "at 5 PM", "5pm", "at 17:00", "at 9"
  take(/[\s,](?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, (m) => {
    let h = Number(m[1]) % 12; if (m[3].toLowerCase() === 'pm') h += 12;
    out.time = hhmm(h, Number(m[2] ?? 0));
  });
  take(/[\s,]at\s+(\d{1,2}):(\d{2})\b/i, (m) => { out.time = hhmm(Number(m[1]), Number(m[2])); });
  take(/[\s,]at\s+(\d{1,2})\b(?!\s*(?:h|m|min|hours?|minutes?|\/|-))/i, (m) => { const h = Number(m[1]); if (h <= 23) out.time = hhmm(h < 7 ? h + 12 : h, 0); });
  take(/[\s,](tonight)\b/i, () => { out.due = out.due ?? toDateStr(now); out.time = out.time ?? '20:00'; });

  // Dates
  take(/[\s,](today|tod)\b/i, () => { out.due = toDateStr(now); });
  take(/[\s,](tomorrow|tmr|tmrw)\b/i, () => { out.due = toDateStr(addDays(now, 1)); });
  take(/[\s,]next\s+week\b/i, () => { out.due = toDateStr(startOfWeek(addWeeks(now, 1), { weekStartsOn: 1 })); });
  take(/[\s,]in\s+(\d{1,3})\s*(days?|d|weeks?|w)\b/i, (m) => { const n = Number(m[1]); out.due = toDateStr(addDays(now, /^w/i.test(m[2]) ? n * 7 : n)); });
  take(/[\s,](?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i, (m) => { out.due = monthDay(now, MONTHS.indexOf(m[2].toLowerCase().slice(0, 3)), Number(m[1])); });
  take(/[\s,](?:on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/i, (m) => { out.due = monthDay(now, MONTHS.indexOf(m[1].toLowerCase().slice(0, 3)), Number(m[2])); });
  take(/[\s,](?:on\s+|next\s+|this\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i, (m) => {
    const idx = DAYS.indexOf(m[1].toLowerCase().slice(0, 3));
    if (idx >= 0) out.due = toDateStr(idx === now.getDay() && !/next/i.test(m[0]) ? now : nextDay(now, idx as Day));
  });

  // Category / tag
  take(/[\s,]#([\w-]{1,30})/, (m) => { out.category = m[1]; });

  // A time without a date means today
  if (out.time && !out.due) out.due = toDateStr(now);

  // Subject: match a subject name (or its initials, e.g. "DBMS") mentioned in the title — kept in the title.
  if (opts.subjects?.length) {
    const lower = title.toLowerCase();
    const hit = opts.subjects.find((s) => {
      const name = s.name.toLowerCase();
      const initials = s.name.split(/\s+/).map((w) => w[0]).join('').toLowerCase();
      return new RegExp(`\\b${escape(name)}\\b`).test(lower) || (initials.length >= 2 && new RegExp(`\\b${escape(initials)}\\b`).test(lower));
    });
    if (hit) out.subjectId = hit.id;
  }

  const clean = title.replace(/\s*,\s*(,\s*)*/g, ', ').replace(/(^[\s,]+|[\s,]+$)/g, '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
  return { ...out, title: clean };
}

const toPriority = (v: string): Priority => ({ p1: 'urgent', p2: 'high', p3: 'medium', p4: 'low' } as Record<string, Priority>)[v.toLowerCase()] ?? (v.toLowerCase() as Priority);
const hhmm = (h: number, m: number) => `${String(Math.min(23, h)).padStart(2, '0')}:${String(Math.min(59, m)).padStart(2, '0')}`;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function monthDay(now: Date, month: number, day: number) {
  let d = new Date(now.getFullYear(), month, day);
  if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d = new Date(now.getFullYear() + 1, month, day);
  return toDateStr(d);
}
