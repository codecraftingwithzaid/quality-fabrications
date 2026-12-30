import * as React from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { parseLength } from '../model/units'
import type { DisplayUnit } from '../model/types'

type Unit = DisplayUnit | '°' | '' | '%' | 'kg/m³' | '₹'

/** Display value for an internal millimetre value. */
function show(mm: number, unit: Unit, decimals?: number) {
  if (!Number.isFinite(mm)) return ''
  const v = unit === 'm' ? mm / 1000 : unit === 'ft-in' ? mm / 304.8 : mm
  const d = decimals ?? (unit === 'm' ? 3 : unit === 'ft-in' ? 3 : unit === '°' ? 2 : 2)
  return String(Math.round(v * 10 ** d) / 10 ** d)
}

/**
 * Numeric input bound to a millimetre (or plain) value. Typing is free; the value is parsed and
 * range-checked on Enter or blur. Invalid input is rejected with a message and the last valid
 * value is restored.
 */
export function NumberInput({
  value,
  onCommit,
  unit = 'mm',
  min,
  max,
  step,
  decimals,
  integer,
  disabled,
  className,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
  size = 'md',
}: {
  value: number
  onCommit: (v: number) => void
  unit?: Unit
  min?: number
  max?: number
  step?: number
  decimals?: number
  integer?: boolean
  disabled?: boolean
  className?: string
  id?: string
  'aria-label'?: string
  'aria-describedby'?: string
  size?: 'sm' | 'md'
}) {
  const [text, setText] = React.useState(() => show(value, unit, decimals))
  const [error, setError] = React.useState<string | null>(null)
  const focused = React.useRef(false)
  React.useEffect(() => {
    if (!focused.current) setText(show(value, unit, decimals))
  }, [value, unit, decimals])
  const isLength = unit === 'mm' || unit === 'm' || unit === 'ft-in'
  const commit = () => {
    const raw = text.trim()
    let v: number | null = isLength ? parseLength(raw, unit as DisplayUnit) : raw === '' ? null : Number(raw.replace(/,/g, ''))
    if (v !== null && !Number.isFinite(v)) v = null
    if (v === null) {
      setError(isLength ? 'Enter a length, for example 6000, 6 m or 19\'8"' : 'Enter a number')
      setText(show(value, unit, decimals))
      return
    }
    if (integer) v = Math.round(v)
    const minMm = min
    const maxMm = max
    if (minMm !== undefined && v < minMm) {
      setError(`Minimum is ${show(minMm, unit, decimals)}${unit && unit !== 'ft-in' ? ` ${unit}` : ''}`)
      setText(show(value, unit, decimals))
      return
    }
    if (maxMm !== undefined && v > maxMm) {
      setError(`Maximum is ${show(maxMm, unit, decimals)}${unit && unit !== 'ft-in' ? ` ${unit}` : ''}`)
      setText(show(value, unit, decimals))
      return
    }
    setError(null)
    if (v !== value) onCommit(v)
    setText(show(v, unit, decimals))
  }
  const suffix = unit === 'ft-in' ? 'ft' : unit
  const errId = id ? `${id}-err` : undefined
  return (
    <div className={cn('grid gap-1', className)}>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          value={text}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={[describedBy, error ? errId : undefined].filter(Boolean).join(' ') || undefined}
          onFocus={(e) => {
            focused.current = true
            e.currentTarget.select()
          }}
          onBlur={() => {
            focused.current = false
            commit()
          }}
          onChange={(e) => {
            setText(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              setText(show(value, unit, decimals))
              setError(null)
              e.currentTarget.blur()
            } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && step) {
              e.preventDefault()
              const next = value + (e.key === 'ArrowUp' ? step : -step) * (e.shiftKey ? 10 : 1)
              const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next))
              onCommit(integer ? Math.round(clamped) : clamped)
            }
          }}
          className={cn('pr-11 tabular-nums', size === 'sm' && 'h-8 text-[13px]')}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{suffix}</span>}
      </div>
      {error && (
        <p id={errId} role="alert" className="text-[11.5px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** Compact label + number input row for side panels. */
export function ParamRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const id = React.useId()
  const control = React.isValidElement<{ id?: string }>(children) ? React.cloneElement(children, { id }) : children
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] items-start gap-2">
      <label htmlFor={id} className="pt-2 text-[12.5px] leading-tight font-medium text-muted-foreground" title={hint}>
        {label}
      </label>
      {control}
    </div>
  )
}
