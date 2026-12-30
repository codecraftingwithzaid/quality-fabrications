import * as React from 'react'
import { CalendarRange, Search, X } from 'lucide-react'
import type { DateRange as DayRange } from 'react-day-picker'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Segmented } from '@/components/ui/controls'
import { Input, InputGroup } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { formatDate, rangePresets, resolveRange, type DateRange, type RangePreset } from '@/lib/dates'
import { cn } from '@/lib/utils'

export function SearchField({ value, onChange, placeholder = 'Search…', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <InputGroup
      className={cn('w-full sm:w-72', className)}
      prefix={<Search />}
      suffix={
        value ? (
          <button type="button" onClick={() => onChange('')} className="grid size-6 place-items-center rounded text-muted-foreground hover:text-foreground" aria-label="Clear search">
            <X className="size-3.5" />
          </button>
        ) : undefined
      }
    >
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="[&::-webkit-search-cancel-button]:hidden" />
    </InputGroup>
  )
}

export function FilterSelect({ value, onChange, options, label, allLabel = 'All', className }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string; allLabel?: string; className?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={cn('w-full sm:w-auto sm:min-w-40', value !== 'all' && 'border-primary/50 bg-primary-soft/40', className)} aria-label={label}>
        <span className="mr-1 text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:flex-wrap sm:items-center sm:p-4', className)}>{children}</div>
}

/** Underlined tabs with counts — used for status views of lists. */
export function StatusTabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" aria-label="Filter by status" className="no-scrollbar -mb-px flex gap-1 overflow-x-auto px-3 sm:px-4">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn('inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors', value === t.value ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
        >
          {t.label}
          {t.count !== undefined && <span className={cn('rounded-full px-1.5 text-[11px] leading-5 tabular-nums', value === t.value ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-muted text-muted-foreground')}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export interface RangeState {
  preset: RangePreset
  custom?: DateRange
}

export function useRangeState(initial: RangePreset = '30d') {
  const [state, setState] = React.useState<RangeState>({ preset: initial })
  const range = React.useMemo(() => resolveRange(state.preset, state.custom), [state])
  return { state, setState, range }
}

function toKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function fromKey(k: string) {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

/** Today / 7D / 30D / 90D presets plus a custom range calendar. */
export function DateRangeFilter({ value, onChange }: { value: RangeState; onChange: (v: RangeState) => void }) {
  const [open, setOpen] = React.useState(false)
  const current = resolveRange(value.preset, value.custom)
  const [draft, setDraft] = React.useState<DayRange | undefined>({ from: fromKey(current.from), to: fromKey(current.to) })
  const [months, setMonths] = React.useState(2)
  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)')
    const on = () => setMonths(mq.matches ? 2 : 1)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        ariaLabel="Date range"
        value={value.preset === 'custom' ? ('custom' as RangePreset) : value.preset}
        onValueChange={(v) => v !== 'custom' && onChange({ preset: v })}
        options={rangePresets.map((p) => ({ value: p.value as RangePreset, label: <span aria-label={p.label}><span className="sm:hidden">{p.short}</span><span className="hidden sm:inline lg:hidden">{p.label.replace('Last ', '')}</span><span className="hidden lg:inline">{p.label}</span></span>, title: p.label }))}
      />
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (o) setDraft({ from: fromKey(current.from), to: fromKey(current.to) })
        }}
      >
        <PopoverTrigger asChild>
          <Button variant={value.preset === 'custom' ? 'secondary' : 'outline'} size="sm" className={cn('h-9', value.preset === 'custom' && 'ring-1 ring-primary/40')}>
            <CalendarRange />
            {value.preset === 'custom' ? `${formatDate(current.from, 'short')} – ${formatDate(current.to, 'short')}` : 'Custom range'}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-3">
          <Calendar mode="range" numberOfMonths={months} selected={draft} onSelect={setDraft} disabled={{ after: new Date() }} defaultMonth={draft?.from} />
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground tabular-nums">{draft?.from ? `${formatDate(toKey(draft.from))} – ${draft.to ? formatDate(toKey(draft.to)) : '…'}` : 'Pick a start date'}</p>
            <Button
              size="sm"
              disabled={!draft?.from}
              onClick={() => {
                if (!draft?.from) return
                onChange({ preset: 'custom', custom: { from: toKey(draft.from), to: toKey(draft.to ?? draft.from) } })
                setOpen(false)
              }}
            >
              Apply
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export function rangeLabel(state: RangeState) {
  if (state.preset !== 'custom') return rangePresets.find((p) => p.value === state.preset)?.label ?? ''
  const r = resolveRange('custom', state.custom)
  return `${formatDate(r.from)} – ${formatDate(r.to)}`
}

/** Download rows as CSV — a real client-side export. */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
