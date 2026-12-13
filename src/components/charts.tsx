import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart,
} from 'recharts';
import type { ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

/** Chart entrance: one consistent, short ease-out sweep (off for reduced motion). */
const anim = () => ({ isAnimationActive: !prefersReducedMotion(), animationDuration: 650, animationEasing: 'ease-out' as const });

const tooltipStyle = {
  contentStyle: {
    background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 8, fontSize: 12,
    boxShadow: '0 8px 24px -8px rgb(0 0 0 / .2)', color: 'rgb(var(--ink))', padding: '8px 10px',
  },
  labelStyle: { color: 'rgb(var(--muted))', marginBottom: 4 },
  itemStyle: { padding: 0 },
  animationDuration: 160,
  animationEasing: 'ease-out' as const,
};

/** Theme chart palette (tokens --chart-1…6 differ per theme). */
export const CHART = [1, 2, 3, 4, 5, 6].map((i) => `rgb(var(--chart-${i}))`);
export const C = {
  primary: 'rgb(var(--primary))',
  accent: 'rgb(var(--accent))',
  info: 'rgb(var(--info))',
  warn: 'rgb(var(--warn))',
  muted: 'rgb(var(--muted))',
  soft: 'rgb(var(--soft))',
};

export interface Series { key: string; label: string; color: string; axis?: 'left' | 'right'; fmt?: (v: number) => string }

export function Bars({ data, x, series, height = 220, stacked, yFmt, legend = true }: { data: object[]; x: string; series: Series[]; height?: number; stacked?: boolean; yFmt?: (v: number) => string; legend?: boolean }) {
  const hasRight = series.some((s) => s.axis === 'right');
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart key={data.length} data={data} margin={{ top: 6, right: hasRight ? 0 : 6, left: yFmt ? -6 : -18, bottom: 0 }} barGap={3}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey={x} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis yAxisId="left" tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={yFmt} width={44} />
        {hasRight && <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} width={36} />}
        <Tooltip {...tooltipStyle} formatter={(v: number, _n, item) => {
          const s = series.find((x) => x.key === item.dataKey);
          return [s?.fmt ? s.fmt(v) : v, s?.label ?? ''];
        }} />
        {legend && series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 4 }} formatter={(v) => series.find((s) => s.key === v)?.label ?? v} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} yAxisId={s.axis ?? 'left'} fill={s.color} radius={stacked && i < series.length - 1 ? 0 : [3, 3, 0, 0]} maxBarSize={22} stackId={stacked ? 'a' : undefined} {...anim()} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Lines({ data, x, series, height = 220, area, yFmt, yDomain }: { data: object[]; x: string; series: Series[]; height?: number; area?: boolean; yFmt?: (v: number) => string; yDomain?: [number, number] }) {
  const Chart = area ? AreaChart : LineChart;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Chart data={data} margin={{ top: 6, right: 8, left: yFmt ? -6 : -18, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey={x} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={yFmt} width={44} domain={yDomain} />
        <Tooltip {...tooltipStyle} formatter={(v: number, _n, item) => {
          const s = series.find((x) => x.key === item.dataKey);
          return [s?.fmt ? s.fmt(v) : v, s?.label ?? ''];
        }} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 4 }} formatter={(v) => series.find((s) => s.key === v)?.label ?? v} />}
        {series.map((s) =>
          area ? <Area key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} fill={`url(#g-${s.key})`} dot={false} activeDot={{ r: 4 }} {...anim()} />
            : <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} {...anim()} />,
        )}
      </Chart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, height = 200, fmt, center }: { data: { name: string; value: number; color: string }[]; height?: number; fmt?: (v: number) => string; center?: ReactNode }) {
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" {...anim()}>
            {data.map((d, i) => <Cell key={`${i}-${d.name}`} fill={d.color} />)}
          </Pie>
          <Tooltip {...tooltipStyle} formatter={(v: number, n) => [fmt ? fmt(v) : v, n]} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="absolute inset-0 flex items-center justify-center pointer-events-none">{center}</div>}
    </div>
  );
}
