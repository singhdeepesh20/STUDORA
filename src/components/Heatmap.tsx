import { addDays, format, startOfWeek, subWeeks } from 'date-fns';
import { toDateStr, todayStr } from '@/lib/utils';

/** GitHub-style contribution heatmap. `value(date)` returns 0..1 intensity, or null for "not applicable". */
export function Heatmap({ weeks = 26, value, color = 'rgb(var(--accent))', weekStartsOn, label }: {
  weeks?: number; value: (date: string) => number | null; color?: string; weekStartsOn: 0 | 1; label: (date: string) => string;
}) {
  const start = startOfWeek(subWeeks(new Date(), weeks - 1), { weekStartsOn });
  const today = todayStr();
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => toDateStr(addDays(start, w * 7 + d))));
  const months: { col: number; label: string }[] = [];
  cols.forEach((c, i) => { const m = format(new Date(c[0] + 'T00:00'), 'MMM'); if (!months.length || months[months.length - 1].label !== m) months.push({ col: i, label: m }); });
  return (
    <div className="overflow-x-auto scroll-thin pb-1">
      <div className="inline-block">
        <div className="flex gap-[3px] ml-7 mb-1 h-3 relative" style={{ width: weeks * 14 }}>
          {months.map((m, i) => (i > 0 || m.col < 2) && <span key={m.label + m.col} className="absolute text-[10px] text-muted" style={{ left: m.col * 14 }}>{m.label}</span>)}
        </div>
        <div className="flex gap-[3px]">
          <div className="flex flex-col gap-[3px] w-6 text-[10px] text-muted">
            {Array.from({ length: 7 }, (_, d) => <span key={d} className="h-[11px] leading-[11px]">{d % 2 === 1 ? format(addDays(start, d), 'EEE').slice(0, 3) : ''}</span>)}
          </div>
          {cols.map((c, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {c.map((d) => {
                if (d > today) return <span key={d} className="h-[11px] w-[11px]" />;
                const v = value(d);
                return (
                  <span key={d} title={label(d)} className="h-[11px] w-[11px] rounded-[2px]"
                    style={{ background: v === null ? 'transparent' : v === 0 ? 'rgb(var(--sunken))' : color, opacity: v === null || v === 0 ? 1 : 0.3 + v * 0.7, outline: v === null ? '1px dashed rgb(var(--line))' : undefined, outlineOffset: -1 }} />
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1.5 justify-end mt-2 text-[10px] text-muted">
          Less{[0, 0.25, 0.5, 0.75, 1].map((v) => <span key={v} className="h-[10px] w-[10px] rounded-[2px]" style={{ background: v === 0 ? 'rgb(var(--sunken))' : color, opacity: v === 0 ? 1 : 0.3 + v * 0.7 }} />)}More
        </div>
      </div>
    </div>
  );
}
