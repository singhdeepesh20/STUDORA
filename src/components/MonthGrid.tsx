import type { ReactNode } from 'react';
import { addDays, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { cn, toDateStr, todayStr } from '@/lib/utils';

export function MonthGrid({ month, weekStartsOn, render, onDayClick, selected, minCellClass = 'min-h-[92px] sm:min-h-[112px]' }: {
  month: Date; weekStartsOn: 0 | 1; render: (date: string) => ReactNode; onDayClick?: (date: string) => void; selected?: string; minCellClass?: string;
}) {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn });
  const days = eachDayOfInterval({ start, end });
  const today = todayStr();
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-line bg-sunken/50">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="py-2 text-center text-2xs font-medium uppercase tracking-wider text-muted">
            <span className="sm:hidden">{format(addDays(start, i), 'EEEEE')}</span>
            <span className="hidden sm:inline">{format(addDays(start, i), 'EEE')}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const ds = toDateStr(d);
          const inMonth = isSameMonth(d, month);
          return (
            <div
              key={ds}
              role={onDayClick ? 'button' : undefined}
              tabIndex={onDayClick ? 0 : undefined}
              onClick={() => onDayClick?.(ds)}
              onKeyDown={(e) => { if (e.key === 'Enter') onDayClick?.(ds); }}
              aria-label={format(d, 'EEEE d MMMM')}
              className={cn(
                'relative p-1 sm:p-1.5 border-line text-left min-w-0 transition-colors', minCellClass,
                i % 7 !== 6 && 'border-r', i < days.length - 7 && 'border-b',
                !inMonth && 'bg-sunken/40', onDayClick && 'cursor-pointer hover:bg-sunken/60',
                selected === ds && 'bg-soft/60',
              )}
            >
              <span className={cn(
                'inline-flex h-6 min-w-6 px-1 items-center justify-center rounded-full text-xs num',
                ds === today ? 'bg-primary text-primary-fg font-semibold' : inMonth ? 'text-ink' : 'text-muted/60',
              )}>{format(d, 'd')}</span>
              <div className="mt-0.5 space-y-0.5">{render(ds)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
