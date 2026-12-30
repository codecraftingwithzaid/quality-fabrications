import * as React from 'react'
import { cn, formatINRCompact } from '@/lib/utils'

export const CHART = {
  c1: 'var(--chart-1)',
  c2: 'var(--chart-2)',
  c3: 'var(--chart-3)',
  c4: 'var(--chart-4)',
  c5: 'var(--chart-5)',
  c6: 'var(--chart-6)',
  grid: 'var(--chart-grid)',
  axis: 'var(--chart-axis)',
}
export const palette = [CHART.c1, CHART.c2, CHART.c3, CHART.c4, CHART.c5, CHART.c6]

export const axisProps = {
  tick: { fill: CHART.axis, fontSize: 11, fontFamily: 'Manrope Variable, sans-serif' },
  tickLine: false,
  axisLine: false,
} as const

interface TooltipEntry {
  name?: string | number
  value?: number | string
  color?: string
  dataKey?: string | number
  payload?: Record<string, unknown>
}

/** Recharts tooltip styled with the admin tokens. */
export function ChartTooltip({ active, payload, label, money, labelFormatter }: { active?: boolean; payload?: TooltipEntry[]; label?: string | number; money?: boolean; labelFormatter?: (l: string) => string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-40 rounded-lg border border-border bg-popover px-3 py-2.5 text-xs shadow-overlay">
      {label !== undefined && <p className="mb-1.5 font-semibold text-foreground">{labelFormatter ? labelFormatter(String(label)) : label}</p>}
      <ul className="grid gap-1">
        {payload.map((p) => (
          <li key={String(p.dataKey ?? p.name)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-[2px]" style={{ background: p.color }} aria-hidden />
              {p.name}
            </span>
            <span className="font-semibold text-foreground tabular-nums">{money ? formatINRCompact(Number(p.value)) : Number(p.value).toLocaleString('en-IN')}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LegendDots({ items, className }: { items: { label: string; color: string; value?: React.ReactNode }[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1.5 text-xs', className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2 rounded-[2px]" style={{ background: i.color }} aria-hidden />
          {i.label}
          {i.value !== undefined && <span className="font-semibold text-foreground tabular-nums">{i.value}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Horizontal bar list — clearer than a pie for ranked categories. */
export function BarList({ items, format = (n) => n.toLocaleString('en-IN'), color = CHART.c1 }: { items: { label: string; value: number; sub?: string }[]; format?: (n: number) => string; color?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <ul className="grid gap-2.5">
      {items.map((i) => (
        <li key={i.label} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate font-medium">{i.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold">{format(i.value)}</span>
              {i.sub && <span className="ml-1.5 text-xs text-muted-foreground">{i.sub}</span>}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full transition-[width] duration-700 ease-[var(--ease-brand)]" style={{ width: `${(i.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

